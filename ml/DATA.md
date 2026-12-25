# Data for the Growth Map

Checked on 24 December 2026.

| Source | Used for | Years | Licence |
|---|---|---|---|
| [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/) | How much land is covered by buildings | 2016 to 2023, each 30 June | CC BY 4.0 or ODbL. We use CC BY 4.0 |
| [OpenStreetMap full history](https://registry.opendata.aws/osm/) | Roads and services as they were each year, place names, wetlands, reserves | To 21 December 2026 | ODbL |
| [Overture Maps divisions](https://docs.overturemaps.org/attribution/) | District borders (from OpenStreetMap) | Release 2026-12-16 | ODbL |
| [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) | Height, slope, lake shore | Measured 2010 to 2015 | Free, with a fixed notice (see below) |
| [High Resolution Settlement Layer, Meta and CIESIN](https://registry.opendata.aws/dataforgood-fb-hrsl/) | People nearby, for the scores only | Cited 2022, file updated 2023 | CC BY 4.0 |
| [Microsoft TEMPO](https://github.com/microsoft/buildings) | A check only, never in the map | End of 2020 and end of 2023 | CDLA Permissive 2.0 |

Notice Copernicus asks for: "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided
under COPERNICUS by the European Union and ESA; all rights reserved". The credits are shown in the app under "How this map is made".

## Nothing newer than 2023

**We found no open building map of Uganda for 2024 or later.** TEMPO was the candidate in HANDOVER.md. Its public files cover the whole world only for
the end of 2020 and the end of 2023. Its quarterly files up to 2025 cover five other places, none of them in Uganda. Microsoft gives a contact address for
questions (buildings@microsoft.com), and Sunbird AI may know of others. Until there is newer data, this is a test of the method, not a forecast from today.

## How far to trust the building maps

- No square is missing in any year.
- **A second source agrees.** On how built up each square was at the end of 2020, TEMPO and Open Buildings rank squares almost the same way (0.98 out of 1).
  Of the squares that grew fastest in our data up to 2023, TEMPO puts 82% in its own fastest tenth. Chance would give 10%.
- Some places go down for a year and come back, which buildings do not do. An area is marked "Not enough data" when its share falls by more
  than 15% of itself and 1 point in a year. That is 1 area of 1,008.
- Google says its values are not calibrated and can differ between places and years.
- A few small, very dark spots away from towns, some of them near Entebbe, are probably greenhouses or factories.

## Gaps

- **Sub-county borders:** not in OpenStreetMap or Overture for Wakiso and Mukono.
- **Zoning and physical plans:** no open map found, so the industry score leaves them out.
- **Services:** OpenStreetMap is made by volunteers. A service that is missing from the map may still exist. This matters most for the business gap.
- **Wetlands and forest reserves** also come from OpenStreetMap, not from the authorities that manage them. The app says "on the map".
- **Night lights** were not needed for the test and were not used.
