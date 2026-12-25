"""What was known about each square on 30 June of a year. Nothing here may look past that date."""
from functools import lru_cache

import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy.ndimage import uniform_filter
from scipy.spatial import cKDTree

from . import osm
from .grid import CELL_M, CRS, COLUMNS, DATA, ROWS, SOUTH, WEST, YEARS
from .land import land

LONG_ROADS = {"motorway", "trunk", "primary"}
MAIN_ROADS = LONG_ROADS | {"secondary", "tertiary"}
PLACES = {
    "school": {"school"},
    "health": {"hospital", "clinic", "doctors", "pharmacy"},
    "fuel": {"fuel"},
    "market": {"marketplace"},
    "bank": {"bank"},
}
KAMPALA = (32.5811, 0.3136)
OVERTURE = "2026-12-16.0"
FAR = 30_000  # a distance is never reported as more than this, so an empty map does not become a signal
to_metres = Transformer.from_crs(4326, CRS, always_xy=True)

ROW, COLUMN = (part.ravel() for part in np.indices((ROWS, COLUMNS)))
CENTRES = np.column_stack([WEST + (COLUMN + 0.5) * CELL_M, SOUTH + (ROW + 0.5) * CELL_M])


@lru_cache
def map_at(date):
    """Points along main roads, and places by kind, on a date."""
    import osmium

    lines, points = [], {kind: [] for kind in PLACES}
    keys = osmium.filter.KeyFilter("highway", "amenity")
    for thing in osmium.FileProcessor(str(osm.at(date))).with_locations().with_filter(keys):
        amenity = thing.tags.get("amenity")
        for kind, wanted in PLACES.items():
            if amenity in wanted:
                where = [thing.location] if thing.is_node() else [n.location for n in thing.nodes if n.location.valid()] if thing.is_way() else []
                if where:
                    points[kind].append((np.mean([w.lon for w in where]), np.mean([w.lat for w in where])))
        if thing.is_way() and thing.tags.get("highway") in MAIN_ROADS:
            line = [(n.lon, n.lat) for n in thing.nodes if n.location.valid()]
            if len(line) > 1:
                lines.append((thing.tags["highway"], np.array(line)))

    def along(kinds):
        found = []
        for kind, line in lines:
            if kind in kinds:
                x, y = to_metres.transform(line[:, 0], line[:, 1])
                run = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
                steps = np.arange(0, run[-1] + 50, 50)
                found.append(np.column_stack([np.interp(steps, run, x), np.interp(steps, run, y)]))
        return np.concatenate(found)

    metres = {kind: np.column_stack(to_metres.transform(*np.array(found).T)) for kind, found in points.items() if found}
    return {"main_road": along(MAIN_ROADS), "long_road": along(LONG_ROADS), **metres}


def distance(points):
    return np.minimum(cKDTree(points).query(CENTRES)[0], FAR)


@lru_cache
def buildings():
    stored = np.load(DATA / "buildings.npz")
    return {name: stored[name].reshape(len(YEARS), -1) for name in ("built", "buildings")}


def built(year):
    return buildings()["built"][year - YEARS[0]]


def around(values, squares):
    """Average over the block of squares around each one, leaving out the square itself."""
    side = 2 * squares + 1
    whole = uniform_filter(values.reshape(ROWS, COLUMNS).astype(float), side, mode="nearest").ravel() * side**2
    return (whole - values) / (side**2 - 1)


@lru_cache
def table(year):
    now, before = built(year), built(year - 2)
    count = buildings()["buildings"][year - YEARS[0]]
    where, seen = land(), map_at(f"{year}-06-30")
    middle = np.array(to_metres.transform(*KAMPALA))
    return pd.DataFrame(
        {
            "built": now,
            "grew": now - before,
            "building_size": np.where(count > 1, now * CELL_M**2 / np.maximum(count, 1), 0),
            "built_near": around(now, 1),
            "built_wider": around(now, 3),
            "built_far": around(now, 8),
            "grew_near": around(now - before, 1),
            "grew_wider": around(now - before, 3),
            "grew_far": around(now - before, 8),
            "main_road_m": distance(seen["main_road"]),
            "long_road_m": distance(seen["long_road"]),
            **{f"{kind}_m": distance(seen[kind]) if kind in seen else np.full(len(now), FAR) for kind in PLACES},
            "kampala_m": np.hypot(*(CENTRES - middle).T),
            "height": where["height"].ravel(),
            "slope": where["slope"].ravel(),
            "lake_near": around(where["lake"].ravel(), 3),
        }
    )


@lru_cache
def districts():
    """District of each square, from Overture Maps (OpenStreetMap data). Used to choose squares, never as a clue."""
    stored = DATA / "districts.npy"
    if not stored.exists():
        import pyarrow.compute as pc
        import pyarrow.dataset as ds
        import pyarrow.fs as fs
        from shapely import contains_xy, wkb

        box = lambda side: pc.field("bbox", side)
        folder = f"overturemaps-us-west-2/release/{OVERTURE}/theme=divisions/type=division_area/"
        store = ds.dataset(folder, filesystem=fs.S3FileSystem(anonymous=True, region="us-west-2"), format="parquet")
        found = store.to_table(
            columns=["names", "geometry"],
            filter=(pc.field("country") == "UG") & (pc.field("subtype") == "county")
            & (box("xmax") > osm.BOX[0]) & (box("xmin") < osm.BOX[2]) & (box("ymax") > osm.BOX[1]) & (box("ymin") < osm.BOX[3]),
        ).to_pylist()
        longitude, latitude = Transformer.from_crs(CRS, 4326, always_xy=True).transform(*CENTRES.T)
        names = np.full(len(CENTRES), "", dtype="U40")
        for area in found:
            name = area["names"]["primary"]
            # Entebbe became a city of its own, but it lies inside Wakiso, which is how people know it.
            names[contains_xy(wkb.loads(area["geometry"]), longitude, latitude)] = "Wakiso" if name == "Entebbe City" else name
        np.save(stored, names)
    return np.load(stored)
