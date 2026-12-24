"""Twenty places for a person who knows them to check: PLACES.md and places.png.

    python -m growth.places
"""
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.colors import LinearSegmentedColormap
from pyproj import Transformer

from .grid import CRS, DATA, EAST, NORTH, SOUTH, WEST, YEARS, index
from .land import land

# Positions are the place names in OpenStreetMap, except Najjera, Bweyogerere, the forest and the lake.
PLACES = {
    "Kampala city centre": (32.5814, 0.3177), "Kisenyi (Mengo)": (32.5692, 0.3119), "Kira": (32.6392, 0.4003), "Najjera": (32.625, 0.385),
    "Kyanja": (32.5948, 0.3952), "Namugongo": (32.6542, 0.3907), "Bweyogerere": (32.665, 0.357), "Seeta": (32.7131, 0.3667),
    "Mukono town": (32.7461, 0.3608), "Namawojjolo": (32.8343, 0.3796), "Gayaza": (32.6111, 0.4518), "Matugga": (32.5251, 0.4616),
    "Nansana": (32.5292, 0.3658), "Wakiso town": (32.4801, 0.3986), "Lubigi wetland": (32.53, 0.345), "Kajjansi": (32.5427, 0.2105),
    "Kasanje": (32.4016, 0.151), "Entebbe": (32.4699, 0.0612), "Mabira forest": (32.95, 0.45), "Lake Victoria": (32.65, 0.0),
}
INK, QUIET, GREENS = "#12211b", "#4a5a52", LinearSegmentedColormap.from_list("built", ["#f4f7f5", "#a9cdbb", "#4c8f74", "#0f4c3a", "#06251c"])


def main():
    built, water = np.load(DATA / "buildings.npz")["built"], land()["lake"] >= 0.5
    to_metres = Transformer.from_crs(4326, CRS, always_xy=True)
    where = {name: to_metres.transform(*place) for name, place in PLACES.items()}

    figure, maps = plt.subplots(1, 2, figsize=(15, 7.9), layout="constrained")
    for axes, year in zip(maps, (YEARS[0], YEARS[-1])):
        shown = np.ma.masked_array(built[year - YEARS[0]] * 100, water)
        axes.set_facecolor("#dbe5ee")
        image = axes.imshow(shown, origin="lower", extent=(WEST, EAST, SOUTH, NORTH), cmap=GREENS, vmin=0, vmax=35, interpolation="nearest")
        axes.set(xlim=(418_000, 502_000), ylim=(-6_000, 66_000), xticks=[], yticks=[])
        axes.set_title(f"30 June {year}", loc="left", fontsize=15, color=INK)
        for side in axes.spines.values():
            side.set_visible(False)
        for number, (x, y) in enumerate(where.values(), 1):
            axes.text(x, y, str(number), ha="center", va="center", fontsize=9, color=INK, bbox=dict(boxstyle="circle,pad=0.22", fc="white", ec=INK, lw=0.8))
    bar = figure.colorbar(image, ax=maps, orientation="horizontal", shrink=0.35, aspect=40, extend="max")
    bar.set_label("Share of each 500 m square covered by buildings (%). Blue is lake.", color=QUIET, fontsize=11)
    bar.outline.set_visible(False)
    figure.savefig("places.png", dpi=110)

    lines = [
        "# Twenty places to check", "",
        "Made by `python -m growth.places`. The numbers are the share of land covered by buildings in the 1.5 km by 1.5 km around each",
        "place, from Google Open Buildings 2.5D Temporal. The numbers in `places.png` match this list. **Aaron: write yes or no in the last column.**",
        "", "| # | Place | 2016 | 2018 | 2021 | 2023 | Does it look right? |", "|---|---|---|---|---|---|---|",
    ]
    for number, (name, (x, y)) in enumerate(where.items(), 1):
        column, row = index(int(x), int(y))
        share = built[:, row - 1 : row + 2, column - 1 : column + 2].mean((1, 2)) * 100
        lines.append(f"| {number} | {name} | " + " | ".join(f"{share[year - YEARS[0]]:.1f}%" for year in (2016, 2018, 2021, 2023)) + " | |")
    with open("PLACES.md", "w") as file:
        file.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
