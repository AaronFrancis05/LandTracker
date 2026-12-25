"""The 500 m squares. Everything in ml/ is measured on this one grid.

Coordinates are UTM zone 36N in metres. South of the equator the northing is negative.
"""
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
CELL_M = 500
YEARS = range(2016, 2024)

# Kampala, Wakiso and Mukono, with room around them so squares at the edge still have neighbours.
WEST, SOUTH, EAST, NORTH = 388_000, -45_000, 512_000, 106_000
COLUMNS = (EAST - WEST) // CELL_M
ROWS = (NORTH - SOUTH) // CELL_M
CRS = "EPSG:32636"


def index(x, y):
    """Column and row of a point. Rows count up from the south."""
    return (x - WEST) // CELL_M, (y - SOUTH) // CELL_M


def inside(column, row):
    return (column >= 0) & (column < COLUMNS) & (row >= 0) & (row < ROWS)
