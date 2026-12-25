"""Does a second, separate source agree with our building maps? Microsoft TEMPO, end of 2020 and end of 2023.

    python -m growth.compare

TEMPO is only used as a check. It never goes into the model.
"""
import math
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from pyproj import Transformer

from .grid import CELL_M, COLUMNS, CRS, DATA, EAST, NORTH, ROWS, SOUTH, WEST, inside
from .land import land

URL = "https://opendata.aiforgood.ai/building-density/v1/{quarter}/12-39-p3_ensemble_downsampled/L15-{x:04d}E-{y:04d}N.tif"


def tempo(quarter):
    target = DATA / "tempo" / f"{quarter}.npz"
    if not target.exists():
        import rasterio

        to_degrees = Transformer.from_crs(CRS, 4326, always_xy=True)
        west, south = to_degrees.transform(WEST, SOUTH)
        east, north = to_degrees.transform(EAST, NORTH)
        column = lambda longitude: int((longitude + 180) / 360 * 2048)
        row = lambda latitude: int((1 + math.asinh(math.tan(math.radians(latitude))) / math.pi) / 2 * 2048)
        jobs = [(x, y) for x in range(column(west), column(east) + 1) for y in range(row(south), row(north) + 1)]

        def read(job):
            with rasterio.open("/vsicurl/" + URL.format(quarter=quarter, x=job[0], y=job[1])) as tile:
                values, place = tile.read(1), tile.transform
            rows, columns = np.indices(values.shape) + 0.5
            x, y = Transformer.from_crs(3857, CRS, always_xy=True).transform(place.c + columns * place.a, place.f + rows * place.e)
            column, row = ((x - WEST) // CELL_M).astype(int), ((y - SOUTH) // CELL_M).astype(int)
            keep = inside(column, row) & (values >= 0)
            square = (row * COLUMNS + column)[keep]
            return np.bincount(square, values[keep], ROWS * COLUMNS), np.bincount(square, minlength=ROWS * COLUMNS)

        with ThreadPoolExecutor(8) as pool:
            sums, counts = zip(*pool.map(read, jobs))
        target.parent.mkdir(parents=True, exist_ok=True)
        with np.errstate(invalid="ignore"):
            np.savez_compressed(target, density=(sum(sums) / sum(counts)).reshape(ROWS, COLUMNS))
    return np.load(target)["density"]


def spearman(a, b):
    from scipy.stats import spearmanr

    return spearmanr(a, b).statistic


def main():
    built = dict(np.load(DATA / "buildings.npz"))["built"]
    start, end = tempo("2020q4"), tempo("2023q4")
    ours = (built[4] + built[5]) / 2  # mid 2020 and mid 2021, either side of the end of 2020
    dry = (land()["lake"] < 0.5) & np.isfinite(start) & np.isfinite(end)
    settled = dry & (ours > 0.005)
    print("squares on land:", dry.sum(), "with some buildings:", settled.sum())
    print("agreement on how built up, end of 2020 (rank correlation):", round(spearman(ours[dry], start[dry]), 3), "| settled only:", round(spearman(ours[settled], start[settled]), 3))
    grew, tempo_grew = built[7] - ours, end - start
    print("agreement on growth to 2023 (rank correlation):", round(spearman(grew[dry], tempo_grew[dry]), 3), "| settled only:", round(spearman(grew[settled], tempo_grew[settled]), 3))
    top = lambda values: values >= np.quantile(values, 0.9)
    both = (top(grew[dry]) & top(tempo_grew[dry])).sum() / top(grew[dry]).sum()
    print(f"of our fastest growing tenth, TEMPO also puts {both:.0%} in its own fastest tenth (chance would be 10%)")
    for name, values in (("ours", (ours[dry].mean(), built[7][dry].mean())), ("TEMPO", (start[dry].mean(), end[dry].mean()))):
        print(f"{name}: {values[0]:.2%} of land built, then {values[1]:.2%}")


if __name__ == "__main__":
    main()
