# Business and industry scores, for review

Made by `python -m growth.scores`. These are **scores, not predictions**, and they are **not in the app**. A physical planner and five
business owners should check the places they know first (HANDOVER.md, step G2). Every area is 2 km by 2 km. All areas are in `out/scores.csv`.

## Business gap

For each area we count the people and the services within 2 km of its middle. The gap is the share of the usual number of services that is missing:
0 means as many as usual, 100 means none.

| Service | Usual number of people for each one on the map |
|---|---|
| clinic, hospital or doctor | 4,132 |
| pharmacy | 10,287 |
| school | 2,600 |
| fuel | 11,193 |
| general shop or supermarket | 4,998 |
| bank, cash machine or mobile money | 1,046 |

No score is given when fewer than 2,000 people live nearby, when less than 25% of the usual services are on the map (501 areas: they are probably not
mapped yet), or when more than 20% of the area is wetland, forest reserve or protected (267 areas: not suitable).

**A gap may only mean that nobody has put the service on OpenStreetMap yet.** Go and look before you trust it.

### Largest gaps: clinic, hospital or doctor

| Area | District | People nearby | On the map | Gap | Right? |
|---|---|---|---|---|---|
| Kyengera | Wakiso | 58,989 | 0 | 100 | |
| Mpiringisa | Wakiso | 29,367 | 0 | 100 | |
| Kabanyolo | Wakiso | 26,136 | 0 | 100 | |
| Kayanja | Mukono | 17,813 | 0 | 100 | |
| Mutanzige | Mukono | 13,385 | 0 | 100 | |

### Largest gaps: pharmacy

| Area | District | People nearby | On the map | Gap | Right? |
|---|---|---|---|---|---|
| Katale-bukwenda | Wakiso | 47,902 | 0 | 100 | |
| Kimwanyi | Wakiso | 37,363 | 0 | 100 | |
| Kitala | Wakiso | 34,749 | 0 | 100 | |
| Nasuuti | Mukono | 33,027 | 0 | 100 | |
| Ndazabazade | Wakiso | 32,922 | 0 | 100 | |

### Largest gaps: school

| Area | District | People nearby | On the map | Gap | Right? |
|---|---|---|---|---|---|
| Kiryowa | Wakiso | 20,539 | 0 | 100 | |
| Katadde | Wakiso | 16,571 | 0 | 100 | |
| Masulita Trading Centre | Wakiso | 7,842 | 0 | 100 | |
| Kazinga | Wakiso | 56,378 | 1 | 95 | |
| Kirinyabigo | Wakiso | 54,854 | 1 | 95 | |

### Largest gaps: fuel

| Area | District | People nearby | On the map | Gap | Right? |
|---|---|---|---|---|---|
| Kiwango-namwezi | Mukono | 17,765 | 0 | 100 | |
| Koolo-buwanyi | Mukono | 17,375 | 0 | 100 | |
| Bukasa-kyetume | Mukono | 17,266 | 0 | 100 | |
| Namilyango-kisenyi | Mukono | 16,341 | 0 | 100 | |
| Joggo | Mukono | 15,680 | 0 | 100 | |

### Largest gaps: general shop or supermarket

| Area | District | People nearby | On the map | Gap | Right? |
|---|---|---|---|---|---|
| Mpiringisa | Wakiso | 29,367 | 0 | 100 | |
| Kirangira | Mukono | 27,660 | 0 | 100 | |
| Old Entebbe | Wakiso | 21,281 | 0 | 100 | |
| Kijjabijo A | Wakiso | 19,861 | 0 | 100 | |
| Namubiru | Mukono | 19,179 | 0 | 100 | |

### Largest gaps: bank, cash machine or mobile money

| Area | District | People nearby | On the map | Gap | Right? |
|---|---|---|---|---|---|
| Lower Jomayi Estate | Wakiso | 83,802 | 0 | 100 | |
| Mbalwa A | Wakiso | 72,792 | 0 | 100 | |
| Nakyesanja I | Wakiso | 70,526 | 0 | 100 | |
| Nkokonjeru | Wakiso | 65,954 | 0 | 100 | |
| Kazinga | Wakiso | 56,378 | 0 | 100 | |

## Industry

| What counts | Weight |
|---|---|
| main road close | 25 |
| open land | 25 |
| power line close | 20 |
| flat | 15 |
| workers close | 10 |
| open water or river close | 5 |

The weights are a first proposal, for a planner to correct. **Zoning and physical plans are not included**: no open map of them was found.
Areas with more than 20% wetland, forest reserve or protected land are not suitable, whatever the score.

| Area | District | Main road (km) | Covered by buildings | Power line (km) | Slope (degrees) | People nearby | Score | Right? |
|---|---|---|---|---|---|---|---|---|
| Nakirebe | Wakiso | 0.6 | 1% | 0.5 | 3 | 12,851 | 95 | |
| Kiterede | Wakiso | 0.6 | 1% | 0.7 | 4 | 13,185 | 93 | |
| Mpiringisa | Wakiso | 0.4 | 7% | 0.8 | 5 | 29,367 | 91 | |
| Namubiru | Mukono | 0.9 | 7% | 0.2 | 5 | 19,179 | 90 | |
| Gombe | Wakiso | 1.4 | 4% | 0.1 | 5 | 18,953 | 90 | |
| Kayunga | Wakiso | 0.7 | 10% | 0.5 | 4 | 63,493 | 89 | |
| Nama I | Mukono | 1.1 | 5% | 0.4 | 5 | 11,021 | 88 | |
| Buligobe | Mukono | 1.0 | 6% | 0.2 | 6 | 16,839 | 88 | |
| Bukasa A | Wakiso | 1.8 | 6% | 0.2 | 4 | 40,175 | 88 | |
| Nakyesanja I | Wakiso | 0.5 | 11% | 0.1 | 4 | 70,526 | 88 | |
| Bukasa Bukulu | Wakiso | 2.2 | 3% | 0.4 | 5 | 23,527 | 87 | |
| Kayanja | Mukono | 0.2 | 8% | 0.4 | 6 | 17,813 | 87 | |
| Nakalasa-kibaati | Mukono | 1.0 | 3% | 1.4 | 3 | 9,067 | 87 | |
| Bwotansimbi Kiweesa Serug | Wakiso | 0.2 | 7% | 1.1 | 6 | 22,140 | 87 | |
| Nakabago | Mukono | 1.0 | 8% | 0.5 | 5 | 28,851 | 86 | |
