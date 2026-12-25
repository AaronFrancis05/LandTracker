# Growth Map

Where has building been growing around Kampala, and where may it continue? A batch job, run by hand a few times a year.
It never ships inside the phone app and never uses land files. The app only reads the table `growth_cells`.

## Result of the first test (24 December 2026)

**The machine learning model did not pass, so the app does not use it.**

Learned from 2018 to 2021, then asked which 500 m squares would grow most from June 2021 to June 2023.
The main measure: of the 10% ranked highest, how many really were in the fastest 10%? Guessing gives 10%.

| | Time test | Place test |
|---|---|---|
| Rule: growth goes on as in the last two years | 54.7% | 54.7% |
| Rule: near buildings and main roads | 31.1% | 31.1% |
| The same, fitted to past growth | 36.5% | 34.5% |
| Model (LightGBM) | 57.7% | 57.6% |
| **Model compared with the best rule** | **5.5% better** | **5.1% better** |
| Likely range (95%) | 1% to 10% | 0% to 10% |
| Needed to pass | 10% | 10% |

Figure of Merit: model 0.41 and 0.40, best rule 0.38. All numbers are in `out/g1.json`.
As HANDOVER.md says, we did not tune the model until it passed. The map uses the best simple rule.

On the 2 km areas people see, the rule was right in the same test for 65% of "high", 68% of "medium" and 94% of "low" areas
(`out/sureness.json`). That is what the app's "How sure we are" means.

**Differences from the plan:** no open map of sub-counties could be reached, so the place test holds out whole blocks of
10 km by 10 km instead. This was decided before the first run. The map looks two years ahead, not three, because two years is what was tested.

## Before the map is shown

1. A person who knows the area fills in [PLACES.md](PLACES.md).
2. Decide if an old map helps people. It ends in June 2023 and looks ahead only to June 2025. The app says so.
3. Paste `out/growth_cells.sql` in the Supabase SQL editor. Nobody can see it yet.
4. To show it: `update growth_cells set published_at = now() where model_version = 'rule-2023-1';` and set `growth_enabled` to true in `app_settings`.
   Everyone sees it at the same moment. Never give or sell early access.

The business and industry scores ([SCORES.md](SCORES.md)) are not in the app. A planner and five business owners review them first.
When building maps for 2025 exist, compare them with this map and publish the result, good or bad.

## Run it

Python 3.13. On Debian or Ubuntu: `apt-get install osmium-tool libosmium2-dev g++ zlib1g-dev liblz4-dev`.

```
cd ml
python -m venv venv && . venv/bin/activate && pip install -r requirements.txt
python -m growth.buildings    # building maps, 2016 to 2023
python -m growth.osm          # roads and services as they were each year: about 170 GB read, 0.5 GB kept, 45 minutes
python -m growth.compare      # a second source as a check
python -m growth.places       # PLACES.md and places.png
python -m growth.test_model   # the test
python -m growth.publish      # out/growth_cells.sql
python -m growth.scores       # SCORES.md and out/scores.csv
```

Everything downloaded goes in `data/`, which is not in Git. Sources and licences are in [DATA.md](DATA.md).
