// Keeps the history of one area from a slice of an OpenStreetMap history file. `osmium extract` cannot do
// this without a complete file, and the complete file is about 170 GB.
//
//   cut node     W S E N        OUT < slice    nodes that were ever inside the box
//   cut way      IDS -          OUT < slice    ways that ever used one of the node ids in IDS
//   cut relation IDS WAY_IDS    OUT < slice    relations that ever had one of those members
//
// OUT gets the objects, and OUT.ids gets their ids as 8 byte integers.
#include <algorithm>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>

#include <osmium/io/pbf_input.hpp>
#include <osmium/io/pbf_output.hpp>
#include <osmium/osm.hpp>

using Ids = std::vector<std::int64_t>;

Ids load(const std::string& path) {
    std::ifstream in{path, std::ios::binary | std::ios::ate};
    Ids ids(static_cast<std::size_t>(in.tellg()) / sizeof(std::int64_t));
    in.seekg(0);
    in.read(reinterpret_cast<char*>(ids.data()), static_cast<std::streamsize>(ids.size() * sizeof(std::int64_t)));
    return ids;  // already in order
}

bool has(const Ids& ids, std::int64_t id) { return std::binary_search(ids.begin(), ids.end(), id); }

int main(int argc, char* argv[]) try {
    const std::string kind = argc > 1 ? argv[1] : "";
    if ((kind == "node" && argc != 7) || (kind != "node" && argc != 5)) {
        std::cerr << "wrong arguments\n";
        return 2;
    }
    const std::string out = argv[argc - 1];
    const auto wanted = kind == "node" ? osmium::item_type::node : kind == "way" ? osmium::item_type::way : osmium::item_type::relation;
    osmium::Box box;
    Ids nodes, ways;
    if (kind == "node") {
        box = osmium::Box{std::atof(argv[2]), std::atof(argv[3]), std::atof(argv[4]), std::atof(argv[5])};
    } else {
        nodes = load(argv[2]);
        if (kind == "relation") ways = load(argv[3]);
    }

    const auto keep = [&](const osmium::OSMObject& object) {
        if (kind == "node") {
            const auto place = static_cast<const osmium::Node&>(object).location();
            return place.valid() && box.contains(place);
        }
        if (kind == "way") {
            const auto& points = static_cast<const osmium::Way&>(object).nodes();
            return std::any_of(points.begin(), points.end(), [&](const osmium::NodeRef& point) { return has(nodes, point.ref()); });
        }
        const auto& members = static_cast<const osmium::Relation&>(object).members();
        return std::any_of(members.begin(), members.end(), [&](const osmium::RelationMember& member) {
            return (member.type() == osmium::item_type::node && has(nodes, member.ref())) ||
                   (member.type() == osmium::item_type::way && has(ways, member.ref()));
        });
    };

    osmium::io::Reader reader{osmium::io::File{"-", "pbf"}, osmium::osm_entity_bits::from_item_type(wanted)};
    osmium::io::Header header;
    header.set_has_multiple_object_versions(true);
    osmium::io::Writer writer{osmium::io::File{out, "osm.pbf"}, header, osmium::io::overwrite::allow};
    Ids kept;

    // Every version of an object is kept if any version in this slice matches, so moves in and out are not lost.
    osmium::memory::Buffer group{1024 * 1024, osmium::memory::Buffer::auto_grow::yes};
    std::int64_t current = 0;
    bool match = false;
    const auto finish = [&] {
        if (match) {
            for (const auto& object : group.select<osmium::OSMObject>()) writer(object);
            kept.push_back(current);
        }
        group.clear();
        match = false;
    };
    while (osmium::memory::Buffer buffer = reader.read()) {
        for (const auto& object : buffer.select<osmium::OSMObject>()) {
            if (object.id() != current) {
                finish();
                current = object.id();
            }
            match = keep(object) || match;
            group.add_item(object);
            group.commit();
        }
    }
    finish();
    writer.close();
    reader.close();
    std::ofstream ids{out + ".ids", std::ios::binary};
    ids.write(reinterpret_cast<const char*>(kept.data()), static_cast<std::streamsize>(kept.size() * sizeof(std::int64_t)));
    return ids ? 0 : 1;
} catch (const std::exception& problem) {
    std::cerr << problem.what() << '\n';
    return 1;
}
