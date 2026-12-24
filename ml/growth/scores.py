"""G2: two scores with weights anyone can read. They are scores, not predictions.

    python -m growth.scores        writes SCORES.md and out/scores.csv, for people to review

Business gap: for each kind of business, people nearby compared with the services nearby.
Industry: how well an area fits, from roads, open land, power, slope, workers and water.
"""
import numpy as np
import pandas as pd
from scipy.spatial import cKDTree

from . import areas as area_tools
from . import features, osm
from .grid import CELL_M, COLUMNS, CRS, DATA, NORTH, ROWS, SOUTH, WEST
from .test_model import squares

NEAR = 2_000  # metres
FEW_PEOPLE = 2_000  # below this, a gap means nothing
THIN = 0.25  # an area with less than this share of the usual services is probably not mapped yet
KINDS = {
    "clinic": {"amenity": {"clinic", "hospital", "doctors"}}, "pharmacy": {"amenity": {"pharmacy"}, "shop": {"chemist"}}, "school": {"amenity": {"school"}},
    "fuel": {"amenity": {"fuel"}}, "shop": {"shop": {"supermarket", "convenience", "general"}}, "bank": {"amenity": {"bank", "atm", "mobile_money_agent"}},
}
LABELS = {"bank": "bank, cash machine or mobile money", "clinic": "clinic, hospital or doctor", "shop": "general shop or supermarket"}
# What makes a place fit for industry. The weights add up to 100. They are a first proposal, for a planner to correct.
INDUSTRY = {
    "main road close": (25, lambda a: fall(a["long_road_m"], 500, 5_000)),
    "open land": (25, lambda a: fall(a["built"], 0.05, 0.20)),
    "power line close": (20, lambda a: fall(a["power_m"], 500, 5_000)),
    "flat": (15, lambda a: fall(a["slope"], 3, 10)),
    "workers close": (10, lambda a: np.clip(a["people"] / 20_000, 0, 1)),
    "open water or river close": (5, lambda a: fall(a["water_m"], 1_000, 5_000)),
}
NOT_SUITABLE = 0.2  # with more wetland, forest reserve or protected land than this, there is no score


def fall(values, best, worst):
    """1 up to `best`, then down to 0 at `worst`."""
    return np.clip((worst - values) / (worst - best), 0, 1)


def people():
    """People in each square. Meta and CIESIN, High Resolution Settlement Layer."""
    target = DATA / "people.npy"
    if not target.exists():
        import rasterio
        from pyproj import Transformer
        from rasterio.windows import from_bounds

        with rasterio.open("/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/hrsl-cogs/hrsl_general/hrsl_general-latest.vrt") as source:
            window = from_bounds(31.98, -0.41, 33.12, 0.96, source.transform).round_offsets().round_lengths()
            counts, place = np.nan_to_num(source.read(1, window=window)), source.window_transform(window)
        row, column = np.nonzero(counts)
        x, y = Transformer.from_crs(4326, CRS, always_xy=True).transform(place.c + (column + 0.5) * place.a, place.f + (row + 0.5) * place.e)
        column_, row_ = ((x - WEST) // CELL_M).astype(int), ((y - SOUTH) // CELL_M).astype(int)
        keep = (column_ >= 0) & (column_ < COLUMNS) & (row_ >= 0) & (row_ < ROWS)
        np.save(target, np.bincount((row_ * COLUMNS + column_)[keep], counts[row, column][keep], ROWS * COLUMNS))
    return np.load(target)


def mapped():
    """Services, power lines and water on the newest map."""
    import osmium

    found = {kind: [] for kind in (*KINDS, "power", "water")}
    for thing in osmium.FileProcessor(str(osm.at("now"))).with_locations().with_filter(osmium.filter.KeyFilter("amenity", "shop", "power", "waterway", "natural")):
        if thing.is_relation():
            continue
        points = [thing.location] if thing.is_node() else [node.location for node in thing.nodes if node.location.valid()]
        if not points:
            continue
        for kind, wanted in KINDS.items():
            if any(thing.tags.get(key) in values for key, values in wanted.items()):
                found[kind].append((np.mean([p.lon for p in points]), np.mean([p.lat for p in points])))
        if thing.is_way():
            if thing.tags.get("power") in ("line", "minor_line"):
                found["power"] += dense(points)
            if thing.tags.get("waterway") in ("river", "stream") or thing.tags.get("natural") == "water":
                found["water"] += dense(points)
    return {kind: np.column_stack(features.to_metres.transform(*np.array(points).T)) for kind, points in found.items()}


def dense(points):
    """Points at most about 200 m apart along a line."""
    line = np.array([(point.lon, point.lat) for point in points])
    out = [tuple(line[0])]
    for start, end in zip(line, line[1:]):
        steps = max(1, int(np.hypot(*(end - start)) / 0.0018))
        out += [tuple(start + (end - start) * step / steps) for step in range(1, steps + 1)]
    return out


def main():
    rows, group = squares()
    areas = area_tools.table(rows, np.array([name.split(" / ")[0] for name in group]))
    middle = areas[["west", "south"]].to_numpy() + area_tools.AREA_M / 2
    count, found = people(), mapped()
    print({kind: len(points) for kind, points in found.items()})

    def within(points, weights=None):
        near = cKDTree(points).query_ball_point(middle, NEAR)
        return np.array([len(some) if weights is None else weights[some].sum() for some in near], float)

    areas["people"] = within(features.CENTRES, count)
    in_districts = np.zeros(ROWS * COLUMNS, bool)
    in_districts[rows] = True

    def is_ours(points):
        column, row = ((points[:, 0] - WEST) // CELL_M).astype(int), ((points[:, 1] - SOUTH) // CELL_M).astype(int)
        fits = (column >= 0) & (column < COLUMNS) & (row >= 0) & (row < ROWS)
        fits[fits] = in_districts[(row * COLUMNS + column)[fits]]
        return fits

    usual = {kind: count[rows].sum() / is_ours(found[kind]).sum() for kind in KINDS}
    expected, seen = 0, 0
    for kind in KINDS:
        areas[f"{kind}_found"] = within(found[kind])
        need = areas["people"] / usual[kind]
        areas[f"{kind}_gap"] = np.where(need >= 1, 100 * np.clip(1 - areas[f"{kind}_found"] / need.clip(lower=1e-9), 0, 1), 0)
        expected, seen = expected + 1, seen + np.minimum(areas[f"{kind}_found"] / need.clip(lower=1e-9), 1)
    thin = (seen / expected < THIN) & (areas["people"] >= FEW_PEOPLE)
    kept = areas[list(area_tools.KEPT)].max(axis=1) > NOT_SUITABLE
    for kind in KINDS:
        areas.loc[(areas["people"] < FEW_PEOPLE) | thin | kept, f"{kind}_gap"] = np.nan

    areas["long_road_m"] = cKDTree(features.map_at("now")["long_road"]).query(middle)[0]
    areas["power_m"], areas["water_m"] = (cKDTree(found[kind]).query(middle)[0] for kind in ("power", "water"))
    areas["built"] = area_tools.mean_by_area(features.built(features.YEARS[-1])[rows], rows, areas)
    areas["industry"] = sum(weight * part(areas) for weight, part in INDUSTRY.values())
    areas.loc[kept, "industry"] = np.nan

    out = DATA.parent / "out"
    out.mkdir(exist_ok=True)
    areas.drop(columns=["west", "south"]).round(3).to_csv(out / "scores.csv")
    write(areas, usual, thin, kept)


def write(areas, usual, thin, kept):
    say = [
        "# Business and industry scores, for review", "",
        "Made by `python -m growth.scores`. These are **scores, not predictions**, and they are **not in the app**. A physical planner and five",
        "business owners should check the places they know first (HANDOVER.md, step G2). Every area is 2 km by 2 km. All areas are in `out/scores.csv`.",
        "", "## Business gap", "",
        f"For each area we count the people and the services within {NEAR // 1000} km of its middle. The gap is the share of the usual number of services that is missing:",
        "0 means as many as usual, 100 means none.", "", "| Service | Usual number of people for each one on the map |", "|---|---|",
        *(f"| {LABELS.get(kind, kind)} | {people_each:,.0f} |" for kind, people_each in usual.items()), "",
        f"No score is given when fewer than {FEW_PEOPLE:,} people live nearby, when less than {THIN:.0%} of the usual services are on the map ({int(thin.sum())} areas: they are probably not",
        f"mapped yet), or when more than {NOT_SUITABLE:.0%} of the area is wetland, forest reserve or protected ({int(kept.sum())} areas: not suitable).",
        "", "**A gap may only mean that nobody has put the service on OpenStreetMap yet.** Go and look before you trust it.", "",
    ]
    for kind in KINDS:
        best = areas.dropna(subset=[f"{kind}_gap"]).sort_values([f"{kind}_gap", "people"], ascending=False).head(5)
        say += [f"### Largest gaps: {LABELS.get(kind, kind)}", "", "| Area | District | People nearby | On the map | Gap | Right? |", "|---|---|---|---|---|---|"]
        say += [f"| {area.name} | {area.district} | {area.people:,.0f} | {getattr(area, f'{kind}_found'):.0f} | {getattr(area, f'{kind}_gap'):.0f} | |" for area in best.itertuples()] + [""]
    say += ["## Industry", "", "| What counts | Weight |", "|---|---|", *(f"| {name} | {weight} |" for name, (weight, _) in INDUSTRY.items()), "",
            "The weights are a first proposal, for a planner to correct. **Zoning and physical plans are not included**: no open map of them was found.",
            f"Areas with more than {NOT_SUITABLE:.0%} wetland, forest reserve or protected land are not suitable, whatever the score.", "",
            "| Area | District | Main road (km) | Covered by buildings | Power line (km) | Slope (degrees) | People nearby | Score | Right? |", "|---|---|---|---|---|---|---|---|---|"]
    best = areas.dropna(subset=["industry"]).sort_values("industry", ascending=False).head(15)
    say += [f"| {area.name} | {area.district} | {area.long_road_m / 1000:.1f} | {area.built:.0%} | {area.power_m / 1000:.1f} | {area.slope:.0f} | {area.people:,.0f} | {area.industry:.0f} | |" for area in best.itertuples()]
    (DATA.parent / "SCORES.md").write_text("\n".join(say) + "\n")


if __name__ == "__main__":
    main()
