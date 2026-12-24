"""Makes the map for the app: out/growth_cells.sql.

    python -m growth.publish

Uses the model if it passed the test in test_model.py, and the best simple baseline if it did not. The rows
are written unpublished. A person sets published_at after looking at them.
"""
import json

import numpy as np
import pandas as pd

from . import areas as area_tools
from . import features
from .grid import DATA, YEARS
from .test_model import AHEAD, LEARN, TEST, baselines, predict, squares, target, train

OUT = DATA.parent / "out"
NEWEST = YEARS[-1]
HIGH, MEDIUM = 0.90, 0.70  # the top tenth is high, the next fifth is medium

CLUES = {
    "growing_here": ["grew"], "growing_near": ["grew_near", "grew_wider", "grew_far"], "built_near": ["built_near", "built_wider", "built_far"],
    "near_road": ["main_road_m", "long_road_m"], "near_city": ["kampala_m"], "nearly_full": ["built"],
}
AGAINST = {"growing_here": "little_growth", "growing_near": "little_growth", "built_near": "few_buildings", "near_road": "far_from_road"}


def bands(growth):
    place = pd.Series(growth).rank(pct=True).to_numpy()
    return np.select([place > HIGH, place > MEDIUM], ["high", "medium"], "low"), place


def margin(place):
    """How far an area is from the edge of its band."""
    return np.min([np.abs(place - HIGH), np.abs(place - MEDIUM)], axis=0)


def sureness(guess, real):
    """From the test on the past: how often each band was right, for areas near and far from its edge."""
    said, place = bands(guess)
    happened, _ = bands(real)
    rules = {}
    for band in ("high", "medium", "low"):
        some = said == band
        edges = np.quantile(margin(place)[some], (1 / 3, 2 / 3))
        part = np.digitize(margin(place)[some], edges)
        right = [float((happened[some][part == third] == band).mean()) for third in range(3)]
        rules[band] = {"edges": edges.tolist(), "right": right, "label": ["high" if share >= 0.75 else "medium" if share >= 0.5 else "low" for share in right]}
    return rules


def unsteady(rows, areas):
    """Buildings do not vanish across a whole area. Where the maps say they did, we do not trust them."""
    share = np.array([area_tools.mean_by_area(features.built(year)[rows], rows, areas) for year in range(NEWEST - 4, NEWEST + 1)])
    drop = share[:-1] - share[1:]
    return ((drop > 0.01) & (drop > 0.15 * share[:-1])).any(0)


def reasons(rows, areas, said, models):
    known = features.table(NEWEST).iloc[rows]
    here = {name: area_tools.mean_by_area(known[name].to_numpy(), rows, areas) for name in known}
    if models:
        pushes = np.mean([model.booster_.predict(known.to_numpy(), pred_contrib=True)[:, :-1] for model in models], axis=0)
        push = {code: area_tools.mean_by_area(pushes[:, [known.columns.get_loc(name) for name in names]].sum(1), rows, areas) for code, names in CLUES.items()}
    else:
        push = {"growing_here": here["grew"] - np.median(here["grew"]), "built_near": here["built_near"] - np.median(here["built_near"])}
    middle = {name: np.median(values) for name, values in here.items()}
    # A reason is shown only if it is also plainly true of the area.
    holds = {
        "growing_here": here["grew"] > max(middle["grew"], 0.002), "growing_near": here["grew_near"] > max(middle["grew_near"], 0.002),
        "built_near": here["built_near"] > 0.05, "near_road": here["main_road_m"] < 1_500, "near_city": here["kampala_m"] < 15_000,
        "nearly_full": here["built"] > 0.25, "little_growth": here["grew"] < 0.002, "few_buildings": here["built_near"] < 0.02, "far_from_road": here["main_road_m"] > 3_000,
    }
    chosen = []
    for number, band in enumerate(said):
        up = band != "low"
        order = sorted(push, key=lambda code: -push[code][number] if up else push[code][number])
        codes = []
        for code in order:
            pushes_up = push[code][number] > 0
            if code == "nearly_full":
                word = code if not up and not pushes_up else None
            else:
                word = code if up and pushes_up else AGAINST.get(code) if not up and not pushes_up else None
            if word and holds[word][number] and word not in codes:
                codes.append(word)
        chosen.append(codes[:3])
    return chosen


def main():
    passed = json.loads((DATA / "g1.json").read_text())["passed"]
    best = json.loads((DATA / "g1.json").read_text())["tests"]["time"]["best_baseline"]
    rows, group = squares()
    areas = area_tools.table(rows, np.array([name.split(" / ")[0] for name in group]))
    by_area = lambda values: area_tools.mean_by_area(values, rows, areas)

    # How often would this map have been right for 2021 to 2023?
    past = predict(train(rows, LEARN), rows, TEST) if passed else baselines(rows, rows)[best]
    rules = sureness(by_area(past), by_area(target(TEST)[rows]))

    if passed:
        models = train(rows, range(YEARS[0] + 2, NEWEST - AHEAD + 1))  # every start year that has an answer
        growth = by_area(predict(models, rows, NEWEST))
    else:
        models = None
        simple = features.table(NEWEST).iloc[rows]
        growth = by_area(simple["grew"].to_numpy() if best.startswith("same growth") else simple["built_near"].rank().to_numpy() - simple["main_road_m"].rank().to_numpy())
    said, place = bands(growth)
    why = reasons(rows, areas, said, models)
    doubt = unsteady(rows, areas)
    sure = [rules[band]["label"][int(np.digitize(far, rules[band]["edges"]))] for band, far in zip(said, margin(place))]

    version = f"{'model' if passed else 'baseline'}-{NEWEST}-1"
    lines = []
    for number, area in enumerate(areas.itertuples()):
        limits = [kind for kind in area_tools.KEPT if getattr(area, kind) >= 0.05] + (["steep"] if area.slope > 10 else [])
        ring = area_tools.corners(area.west, area.south)
        shape = ", ".join(f"{x:.5f} {y:.5f}" for x, y in [*ring, ring[0]])
        unknown = doubt[number]
        text = lambda value: "'" + value.replace("'", "''") + "'"
        lines.append(
            f"({text(f'a{area.Index}')}, {text(area.name[:80])}, {text(area.district)}, 'POLYGON(({shape}))', "
            f"{text('unknown' if unknown else said[number])}, {'null' if unknown else text(sure[number])}, "
            f"'{{{'' if unknown else ','.join(why[number])}}}', '{{{','.join(limits)}}}')"
        )
    OUT.mkdir(exist_ok=True)
    (OUT / "growth_cells.sql").write_text(
        f"-- Made by python -m growth.publish. Not shown to anyone until published_at is set.\n"
        "insert into public.growth_cells (model_version, data_until, horizon_years, cell_id, area_name, district, geom, growth_band, confidence, top_reasons, constraints)\n"
        f"select '{version}', '{NEWEST}-06-30', {AHEAD}, v.id, v.name, v.district, extensions.st_geomfromtext(v.shape, 4326), v.band, v.sure, v.why::text[], v.limits::text[]\nfrom (values\n"
        + ",\n".join(lines) + "\n) v (id, name, district, shape, band, sure, why, limits);\n"
    )
    print(version, len(areas), "areas,", int(doubt.sum()), "without enough data")
    print(pd.crosstab(np.where(doubt, "unknown", said), np.where(doubt, "-", sure)))
    print("how often each band was right, 2021 to 2023:", json.dumps(rules, indent=1))
    print(pd.Series([" + ".join(codes) for codes in why])[said != "low"].value_counts().head(12))
    (OUT / "sureness.json").write_text(json.dumps(rules, indent=1) + "\n")


if __name__ == "__main__":
    main()
