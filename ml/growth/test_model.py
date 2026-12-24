"""G1: does the model beat simple rules on the past? The rules below were fixed before any result was seen.

    python -m growth.test_model

- Squares: at least half land, inside Kampala, Wakiso and Mukono.
- Target: how much more of the square was covered by buildings two years later.
- Learn: from 30 June 2018 to 2020, and 2019 to 2021. Test: 30 June 2021 to 2023.
- Time test: learn everywhere, then predict the later period.
- Place test: also hold out whole blocks of 10 km by 10 km, in five groups. The model never sees a square of the block it
  predicts. HANDOVER.md asks for sub-counties. No open map of them could be reached, and a block is about the same size.
  (Changed before the first run, when the boundaries turned out to be missing.)
- Main measure: of the 10% ranked highest, how many are in the 10% that really grew the most.
- Pass: at least 10% better than the better baseline, on both tests. One run. No tuning on the test period.
"""
import json

import lightgbm
import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import GroupKFold

from . import features
from .grid import CELL_M, DATA
from .land import land

DISTRICTS = {"Kampala", "Wakiso", "Mukono"}
LEARN, TEST, AHEAD = (2018, 2019), 2021, 2
SETTINGS = dict(
    objective="regression", n_estimators=400, learning_rate=0.03, num_leaves=31, min_child_samples=100,
    subsample=0.8, subsample_freq=1, colsample_bytree=0.8, n_jobs=4, verbose=-1, deterministic=True, force_row_wise=True,
)
SEEDS = range(5)
BLOCK_KM = 10
PASS = 1.10


def target(year):
    return features.built(year + AHEAD) - features.built(year)


def train(rows, years):
    x = np.concatenate([features.table(year).to_numpy()[rows] for year in years])
    y = np.concatenate([target(year)[rows] for year in years])
    return [lightgbm.LGBMRegressor(**SETTINGS, random_state=seed).fit(x, y) for seed in SEEDS]


def predict(models, rows, year):
    return np.mean([model.predict(features.table(year).to_numpy()[rows]) for model in models], axis=0)


def nearby(year, rows):
    """For the baseline "growth happens next to existing buildings and main roads"."""
    known = features.table(year).iloc[rows]
    near, road = np.sqrt(known["built_near"].to_numpy().clip(0)), np.log1p(known["main_road_m"].to_numpy())
    return np.column_stack([near, road, near**2, road**2, near * road])


def rank(values):
    return values.argsort().argsort() / len(values)


def baselines(learn, test):
    simple = features.table(TEST).iloc[test]
    x = np.concatenate([nearby(year, learn) for year in LEARN])
    y = np.concatenate([target(year)[learn] for year in LEARN])
    return {
        "same growth as the last two years": simple["grew"].to_numpy(),
        "next to buildings and main roads": rank(simple["built_near"].to_numpy()) - rank(simple["main_road_m"].to_numpy()),
        "next to buildings and main roads, fitted": LinearRegression().fit(x, y).predict(nearby(TEST, test)),
    }


def top(values, share=0.1):
    chosen = np.zeros(len(values), bool)
    chosen[np.argsort(-values, kind="stable")[: round(len(values) * share)]] = True
    return chosen


def measure(guess, real):
    predicted, happened = top(guess), top(real)
    hits = (predicted & happened).sum()
    return {
        "top_tenth_right": hits / happened.sum(),
        "figure_of_merit": hits / (predicted | happened).sum(),
        "share_of_all_growth_found": np.clip(real, 0, None)[predicted].sum() / np.clip(real, 0, None).sum(),
    }


def squares():
    """The squares we study, and the 10 km block each one is in."""
    district = features.districts()
    rows = np.flatnonzero((land()["lake"].ravel() < 0.5) & np.isin(district, list(DISTRICTS)))
    side = BLOCK_KM * 1000 // CELL_M
    group = [f"{district[row]} / {features.COLUMN[row] // side}-{features.ROW[row] // side}" for row in rows]
    return rows, np.array(group)


def main():
    rows, group = squares()
    real = target(TEST)[rows]
    print(len(rows), "squares in", len(set(group)), "blocks")
    everything = np.arange(len(rows))
    blocks = [name.split(" / ")[1] for name in group]  # a block that crosses a district border stays whole

    guesses = {"time": {**baselines(rows, rows), "model": predict(train(rows, LEARN), rows, TEST)}, "place": {}}
    for learn, held in GroupKFold(5, shuffle=True, random_state=0).split(everything, groups=blocks):
        fold = {**baselines(rows[learn], rows[held]), "model": predict(train(rows[learn], LEARN), rows[held], TEST)}
        # The unfitted rules rank squares against each other, so they are taken over all squares at once.
        for name, values in fold.items():
            guesses["place"].setdefault(name, np.empty(len(rows)))[held] = values
    guesses["place"]["next to buildings and main roads"] = guesses["time"]["next to buildings and main roads"]

    report = {"squares": len(rows), "blocks": len(set(group)), "tests": {}}
    chance = np.random.default_rng(0)
    names = np.unique(group)
    where = {name: np.flatnonzero(group == name) for name in names}
    for test, results in guesses.items():
        scores = {name: measure(values, real) for name, values in results.items()}
        best = max((name for name in scores if name != "model"), key=lambda name: scores[name]["top_tenth_right"])
        better = scores["model"]["top_tenth_right"] / scores[best]["top_tenth_right"]
        # How sure are we? Repeat with blocks drawn at random, since squares next to each other are alike.
        draws = []
        for _ in range(500):
            sample = np.concatenate([where[name] for name in chance.choice(names, len(names))])
            one = {name: measure(results[name][sample], real[sample])["top_tenth_right"] for name in ("model", best)}
            draws.append(one["model"] / one[best])
        report["tests"][test] = {
            "scores": scores, "best_baseline": best, "model_over_baseline": better,
            "range_95": list(np.quantile(draws, (0.025, 0.975))), "passed": bool(better >= PASS),
        }
    report["passed"] = all(test["passed"] for test in report["tests"].values())
    (DATA.parent / "out" / "g1.json").write_text(json.dumps(report, indent=2))
    for test, result in report["tests"].items():
        print(f"\n{test} test")
        for name, score in result["scores"].items():
            print(f"  {name:42}", "  ".join(f"{key} {value:.3f}" for key, value in score.items()))
        print(f"  model / best baseline = {result['model_over_baseline']:.3f}  (95% range {result['range_95'][0]:.3f} to {result['range_95'][1]:.3f})  needs {PASS}")
    print("\nPASSED" if report["passed"] else "\nNOT PASSED")


if __name__ == "__main__":
    main()
