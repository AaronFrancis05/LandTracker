"""Makes the map for the app: out/growth_cells.sql.

    python -m growth.publish

The model did not pass the test in test_model.py, so the map uses the best simple rule instead: building goes on
where it grew in the last two years. The rows are written unpublished. A person sets published_at after looking.
"""
import json

import numpy as np
import pandas as pd

from . import areas as area_tools
from . import features
from .grid import DATA, YEARS
from .test_model import AHEAD, TEST, squares, target

OUT = DATA.parent / "out"
NEWEST = YEARS[-1]
VERSION = f"rule-{NEWEST}-1"
HIGH, MEDIUM = 0.90, 0.70  # the top tenth is high, the next fifth is medium
WHY = {"high": "growing_here", "medium": "growing_slowly", "low": "little_growth"}


def bands(growth):
    place = pd.Series(growth).rank(pct=True).to_numpy()
    return np.select([place > HIGH, place > MEDIUM], ["high", "medium"], "low")


def sureness(guess, real):
    """How often each band was right from 2021 to 2023."""
    said, happened = bands(guess), bands(real)
    right = {band: float((happened[said == band] == band).mean()) for band in WHY}
    return {band: {"areas": int((said == band).sum()), "right": share, "label": "high" if share >= 0.75 else "medium" if share >= 0.5 else "low"} for band, share in right.items()}


def unsteady(built):
    """Buildings do not vanish across a whole area. Where the maps say they did, we do not trust them."""
    drop = built[:-1] - built[1:]
    return ((drop > 0.01) & (drop > 0.15 * built[:-1])).any(0)


def main():
    rows, group = squares()
    areas = area_tools.table(rows, np.array([name.split(" / ")[0] for name in group]))
    by_area = lambda values: area_tools.mean_by_area(values, rows, areas)

    rules = sureness(by_area(features.table(TEST)["grew"].to_numpy()[rows]), by_area(target(TEST)[rows]))
    built = np.array([by_area(features.built(year)[rows]) for year in range(NEWEST - 4, NEWEST + 1)])
    said = bands(built[-1] - built[-3])
    doubt = unsteady(built)

    text = lambda value: "'" + value.replace("'", "''") + "'"
    lines = []
    for number, area in enumerate(areas.itertuples()):
        limits = [kind for kind in area_tools.KEPT if getattr(area, kind) >= 0.05] + (["steep"] if area.slope > 10 else [])
        ring = area_tools.corners(area.west, area.south)
        shape = ", ".join(f"{x:.5f} {y:.5f}" for x, y in [*ring, ring[0]])
        known = (text(said[number]), text(rules[said[number]]["label"]), f"'{{{WHY[said[number]]}}}'") if not doubt[number] else ("'unknown'", "null", "'{}'")
        lines.append(
            f"('a{area.Index}', {text(area.name[:80])}, {text(area.district)}, 'POLYGON(({shape}))', {', '.join(known)}, "
            f"'{{{','.join(limits)}}}', {built[-3][number] * 100:.1f}, {built[-1][number] * 100:.1f})"
        )
    OUT.mkdir(exist_ok=True)
    (OUT / "growth_cells.sql").write_text(
        "-- Made by python -m growth.publish. Not shown to anyone until published_at is set.\n"
        "insert into public.growth_cells (model_version, data_until, horizon_years, cell_id, area_name, district, geom, growth_band, confidence, top_reasons, constraints, built_before, built_now)\n"
        f"select '{VERSION}', '{NEWEST}-06-30', {AHEAD}, v.id, v.name, v.district, extensions.st_geomfromtext(v.shape, 4326), v.band, v.sure, v.why::text[], v.limits::text[], v.before, v.now\nfrom (values\n"
        + ",\n".join(lines) + "\n) v (id, name, district, shape, band, sure, why, limits, before, now);\n"
    )
    (OUT / "sureness.json").write_text(json.dumps(rules, indent=1) + "\n")
    print(VERSION, len(areas), "areas,", int(doubt.sum()), "without enough data")
    print(pd.Series(np.where(doubt, "unknown", said)).value_counts().to_dict())
    print(json.dumps(rules))
    print(areas.assign(band=said, before=built[-3] * 100, now=built[-1] * 100)[["name", "district", "band", "before", "now", *area_tools.KEPT]].sort_values("now").round(2).iloc[::60].to_string())


if __name__ == "__main__":
    main()
