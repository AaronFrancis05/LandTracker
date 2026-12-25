"""The areas people see: 2 km by 2 km, made of sixteen squares. Never smaller, so an area is never a plot."""
from functools import lru_cache

import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy.spatial import cKDTree

from . import features, osm
from .grid import CELL_M, COLUMNS, CRS, EAST, NORTH, ROWS, SOUTH, WEST
from .land import land

SIDE = 4  # squares
AREA_M = SIDE * CELL_M
FINE = 50  # metres, for measuring how much of an area is wetland or forest
AREA_OF = (features.ROW // SIDE) * (COLUMNS // SIDE) + features.COLUMN // SIDE
to_degrees = Transformer.from_crs(CRS, 4326, always_xy=True)

# What OpenStreetMap calls land that should not be built on.
KEPT = {
    "wetland": lambda tags: tags.get("natural") == "wetland",
    "forest": lambda tags: tags.get("boundary") == "forest_reserve" or "forest reserve" in tags.get("name", "").lower(),
    "protected": lambda tags: tags.get("boundary") in ("protected_area", "national_park") or tags.get("leisure") == "nature_reserve",
}


@lru_cache
def kept_land():
    """Share of each square that is wetland, forest reserve or protected, on the newest map."""
    import osmium
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    from shapely import transform, wkb

    maker, shapes = osmium.geom.WKBFactory(), {kind: [] for kind in KEPT}
    keys = osmium.filter.KeyFilter("natural", "boundary", "landuse", "leisure")
    for thing in osmium.FileProcessor(str(osm.at("now"))).with_areas(keys).with_filter(keys):
        if not thing.is_area():
            continue
        for kind, test in KEPT.items():
            if test(thing.tags) and "place" not in thing.tags:
                shape = wkb.loads(maker.create_multipolygon(thing), hex=True)
                shapes[kind].append(transform(shape, lambda points: np.column_stack(features.to_metres.transform(*points.T))))
                break
    side, size = CELL_M // FINE, ((NORTH - SOUTH) // FINE, (EAST - WEST) // FINE)
    found = {}
    for kind, some in shapes.items():
        print(f"{kind}: {len(some)} shapes, {sum(shape.area for shape in some) / 1e6:.0f} km2")
        fine = rasterize(some, size, transform=from_origin(WEST, NORTH, FINE, FINE)) if some else np.zeros(size, "uint8")
        found[kind] = fine[::-1].reshape(ROWS, side, COLUMNS, side).mean((1, 3)).ravel()
    return found


@lru_cache
def places():
    """Names of towns and villages, the bigger ones first."""
    import osmium

    size = {"city": 0, "town": 1, "suburb": 2, "neighbourhood": 3, "village": 4}
    found = []
    for node in osmium.FileProcessor(str(osm.at("now")), osmium.osm.NODE).with_filter(osmium.filter.KeyFilter("place")):
        if node.tags["place"] in size and node.tags.get("name"):
            x, y = features.to_metres.transform(node.location.lon, node.location.lat)
            found.append((size[node.tags["place"]], node.tags["name"], x, y))
    return pd.DataFrame(found, columns=["size", "name", "x", "y"])


def table(rows, district):
    """One line for each area that is mostly land in our districts. `rows` are the squares in them."""
    squares = pd.DataFrame({"area": AREA_OF[rows], "district": district, **{kind: share[rows] for kind, share in kept_land().items()}, "slope": land()["slope"].ravel()[rows]})
    grouped = squares.groupby("area")
    areas = grouped[[*KEPT, "slope"]].mean()
    areas["district"] = grouped["district"].agg(lambda names: names.mode()[0])
    areas = areas[grouped.size() >= SIDE * SIDE / 2].copy()
    across = COLUMNS // SIDE
    areas["west"], areas["south"] = WEST + (areas.index % across) * AREA_M, SOUTH + (areas.index // across) * AREA_M

    names = places()
    nearest = cKDTree(names[["x", "y"]].to_numpy())
    chosen = []
    for west, south in zip(areas["west"], areas["south"]):
        inside = names[names["x"].between(west, west + AREA_M) & names["y"].between(south, south + AREA_M)]
        middle = (west + AREA_M / 2, south + AREA_M / 2)
        if len(inside):
            far = np.hypot(inside["x"] - middle[0], inside["y"] - middle[1])
            chosen.append(inside.assign(far=far).sort_values(["size", "far"]).iloc[0]["name"])
        else:
            chosen.append("Near " + names["name"].iloc[nearest.query(middle)[1]])
    areas["name"] = chosen
    return areas


def mean_by_area(values, rows, areas):
    return pd.Series(values).groupby(AREA_OF[rows]).mean().reindex(areas.index).to_numpy()


def corners(west, south):
    """Longitude and latitude of the four corners, anticlockwise from the south west."""
    points = [(west, south), (west + AREA_M, south), (west + AREA_M, south + AREA_M), (west, south + AREA_M)]
    return [to_degrees.transform(*point) for point in points]
