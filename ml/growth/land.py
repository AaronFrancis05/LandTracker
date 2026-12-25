"""Height, slope and lake for each square. Copernicus DEM GLO-30, collected 2011 to 2015, so it cannot leak the future."""
import numpy as np

from .grid import CELL_M, COLUMNS, CRS, DATA, EAST, NORTH, ROWS, SOUTH, WEST

FINE = 25  # metres


def land():
    target = DATA / "land.npz"
    if not target.exists():
        import rasterio
        from rasterio.transform import from_origin
        from rasterio.warp import Resampling, reproject

        shape = ((NORTH - SOUTH) // FINE, (EAST - WEST) // FINE)
        height = np.full(shape, np.nan, "float32")
        for south in (-1, 0):
            for east in (31, 32, 33):
                name = f"Copernicus_DSM_COG_10_{'N' if south >= 0 else 'S'}{abs(south):02d}_00_E{east:03d}_00_DEM"
                with rasterio.open(f"/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif") as source:
                    reproject(
                        rasterio.band(source, 1), height, dst_transform=from_origin(WEST, NORTH, FINE, FINE), dst_crs=CRS,
                        dst_nodata=np.nan, resampling=Resampling.bilinear, init_dest_nodata=False,
                    )
        height = height[::-1]  # rows count up from the south
        rise_y, rise_x = np.gradient(height, FINE)
        slope = np.degrees(np.arctan(np.hypot(rise_x, rise_y)))
        # The lake is one flat surface in this data. Nothing on land is flat for hundreds of metres.
        lake = (slope < 0.05) & (np.abs(height - np.median(height[slope < 0.01])) < 1.5)
        side = CELL_M // FINE
        by_square = lambda values: values.reshape(ROWS, side, COLUMNS, side).mean((1, 3))
        np.savez_compressed(target, height=by_square(height), slope=by_square(slope), lake=by_square(lake.astype("float32")))
    return dict(np.load(target))


if __name__ == "__main__":
    for name, values in land().items():
        print(name, np.round(np.nanpercentile(values, (0, 25, 50, 75, 100)), 2), "missing", int(np.isnan(values).sum()))
