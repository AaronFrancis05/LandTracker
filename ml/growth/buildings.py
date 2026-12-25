"""Share of each square covered by buildings, for each year. Google Open Buildings 2.5D Temporal.

    python -m growth.buildings

Reads only the 4 m overview of each tile, which is the real detail of this data, so nothing large is kept.
It can be stopped and started again: each finished tile is saved in data/tiles.
"""
import json
import os
from concurrent.futures import ProcessPoolExecutor, as_completed

import numpy as np
import requests

from .grid import CELL_M, COLUMNS, DATA, EAST, NORTH, ROWS, SOUTH, WEST, YEARS, inside

HOST = "https://storage.googleapis.com/open-buildings-temporal-data/v1"
# The two S2 cells that cover the area: north and south of the equator.
MANIFESTS = {"17_EPSG_32636": 0, "19_EPSG_32736": -10_000_000}
OVERVIEW = 8  # 0.5 m pixels become 4 m pixels
# The published values are a ranking, not a probability, so we count pixels above one fixed level.
PRESENT = 0.5

os.environ.update(
    GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
    GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES",
    GDAL_HTTP_MAX_RETRY="6",
    GDAL_HTTP_RETRY_DELAY="3",
)


def tiles(year):
    for name, shift in MANIFESTS.items():
        manifest = requests.get(f"{HOST}/manifests/{name}_{year}_06_30.json", timeout=60).json()
        prefix = manifest["uriPrefix"].replace("gs://", "https://storage.googleapis.com/")
        for source in (s for t in manifest["tilesets"] for s in t["sources"]):
            left, top = source["affineTransform"]["translateX"], source["affineTransform"]["translateY"] + shift
            right, bottom = left + source["dimensions"]["width"] / 2, top - source["dimensions"]["height"] / 2
            if left < EAST and right > WEST and bottom < NORTH and top > SOUTH:
                for uri in source["uris"]:
                    yield year, prefix + uri, left, top


def measure(job):
    """Adds up one tile into the squares it touches."""
    import rasterio

    year, url, left, top = job
    target = DATA / "tiles" / f"{year}_{url.rsplit('/', 2)[1]}_{url.rsplit('/', 1)[1]}.npz"
    if target.exists():
        return target.name
    with rasterio.open(f"/vsicurl/{url}") as tile:
        shape = (tile.height // OVERVIEW, tile.width // OVERVIEW)
        size_x, size_y = tile.width / 2 / shape[1], tile.height / 2 / shape[0]
        count = tile.read(1, out_shape=shape, masked=True)
        presence = tile.read(3, out_shape=shape, masked=True)
    column = ((left + (np.arange(shape[1]) + 0.5) * size_x - WEST) // CELL_M).astype(int)
    row = ((top - (np.arange(shape[0]) + 0.5) * size_y - SOUTH) // CELL_M).astype(int)
    columns, rows = np.meshgrid(column, row)
    keep = inside(columns, rows) & ~np.ma.getmaskarray(presence) & ~np.ma.getmaskarray(count)
    square = rows[keep] * COLUMNS + columns[keep]
    total = lambda values: np.bincount(square, values, minlength=ROWS * COLUMNS)
    target.parent.mkdir(parents=True, exist_ok=True)
    part = target.with_suffix(".part.npz")
    np.savez_compressed(
        part,
        pixels=total(None),
        built=total((presence.data[keep] >= PRESENT).astype(float)),
        presence=total(presence.data[keep].astype(float)),
        buildings=total(count.data[keep].astype(float) * OVERVIEW**2),
    )
    part.rename(target)
    return target.name


def combine():
    """One array per measure: year, row, column. Squares the data does not cover are NaN."""
    result = {}
    for year in YEARS:
        parts = [np.load(path) for path in sorted((DATA / "tiles").glob(f"{year}_*.npz"))]
        sums = {key: sum(part[key] for part in parts) for key in ("pixels", "built", "presence", "buildings")}
        full = (CELL_M / 4) ** 2
        pixels = np.where(sums["pixels"] >= full / 2, sums["pixels"], np.nan)
        # Tiles overlap in places, so these are averages over the pixels seen, not plain sums.
        result.setdefault("built", []).append(sums["built"] / pixels)
        result.setdefault("presence", []).append(sums["presence"] / pixels)
        result.setdefault("buildings", []).append(sums["buildings"] / pixels * full)
    np.savez_compressed(
        DATA / "buildings.npz", years=np.array(YEARS), **{key: np.reshape(value, (len(YEARS), ROWS, COLUMNS)) for key, value in result.items()}
    )


def main():
    jobs = [job for year in YEARS for job in tiles(year)]
    (DATA / "tiles").mkdir(parents=True, exist_ok=True)
    (DATA / "sources.json").write_text(json.dumps([job[1] for job in jobs], indent=0))
    failed = 0
    with ProcessPoolExecutor(10) as pool:
        for done, future in enumerate(as_completed([pool.submit(measure, job) for job in jobs]), 1):
            try:
                future.result()
            except Exception as problem:  # one bad download must not lose the rest
                failed += 1
                print("failed:", problem, flush=True)
            if done % 50 == 0:
                print(f"{done} of {len(jobs)}", flush=True)
    if failed:
        raise SystemExit(f"{failed} tiles failed. Run this again to finish them.")
    combine()


if __name__ == "__main__":
    main()
