"""OpenStreetMap as it was on past dates, cut down to our area.

    python -m growth.osm

A model that sees today's roads when it "predicts" 2021 is cheating, so each year gets the map as it stood
on 30 June of that year. That comes from the official full history file on AWS Open Data, which is meant for
bulk use. It is about 150 GB, so slices are filtered as they arrive and never stored. One run takes under
an hour. On Debian and Ubuntu it needs:
apt-get install osmium-tool libosmium2-dev g++ zlib1g-dev liblz4-dev
"""
import re
import struct
import subprocess
import time
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import requests

from .grid import DATA

BUCKET = "https://osm-planet-us-west-2.s3.amazonaws.com/"
BOX = (31.98, -0.41, 33.12, 0.96)  # west, south, east, north
CUT = DATA / "cut"
SLICE = 192_000_000
WORKERS = 8
MARK = b"\x0a\x07OSMData"


def newest_history():
    """Name and size of the newest full history file."""
    for year in (time.gmtime().tm_year, time.gmtime().tm_year - 1):
        page = requests.get(BUCKET, params={"list-type": 2, "prefix": f"planet-full-history/pbf/{year}/"}, timeout=60).text
        names = re.findall(r"<Key>([^<]*-\d{6}\.osm\.pbf)</Key>.*?<Size>(\d+)", page)
        if names:
            return max((name, int(size)) for name, size in names)
    raise RuntimeError("No history file found")


class Planet:
    def __init__(self, name, size):
        self.url, self.size = BUCKET + name, size
        start = self.read(0, 1_000_000)
        self.first = self.blob_end(start, 0)
        self.header = start[: self.first]

    def read(self, start, end):
        for attempt in range(8):
            try:
                answer = requests.get(self.url, headers={"Range": f"bytes={start}-{min(end, self.size) - 1}"}, timeout=120)
                if answer.status_code == 206 and len(answer.content) == min(end, self.size) - start:
                    return answer.content
            except requests.RequestException:
                pass
            time.sleep(2 * (attempt + 1))
        raise RuntimeError(f"could not read {self.url} at {start}")

    @staticmethod
    def blob_end(data, at):
        """End of the block at `at`: 4 bytes of length, a small header, then the body."""
        length = struct.unpack(">I", data[at : at + 4])[0]
        header, position, body = data[at + 4 : at + 4 + length], 0, None
        while position < len(header):
            key, position = varint(header, position)
            value, position = varint(header, position)
            if key == 0x18:
                body = value
            elif key & 7 == 2:
                position += value
        return at + 4 + length + body

    def next_block(self, data, at=0):
        return data.index(MARK, at + 4) - 4

    def kind(self, offset):
        """1 or 2 for nodes, 3 for ways, 4 for relations, in the first block after `offset`."""
        data = self.read(offset, offset + 4_000_000)
        at = self.next_block(data) if offset != self.first else 0
        length = struct.unpack(">I", data[at : at + 4])[0]
        blob = data[at + 4 + length : self.blob_end(data, at)]
        raw = next(zlib.decompress(value) for key, value in fields(blob) if key == 3)
        group = next(value for key, value in fields(raw) if key == 2)
        return max(1, min(4, next(key for key, _ in fields(group))))

    def boundary(self, kind):
        """Where nodes give way to ways, or ways to relations. Found by halving, as the file is in order."""
        low, high = self.first, self.size - 5_000_000
        while high - low > 3_000_000:
            middle = (low + high) // 2
            low, high = (low, middle) if self.kind(middle) >= kind else (middle, high)
        return low

    def blocks(self, start, end):
        """The whole blocks that begin between start and end."""
        data = self.read(start, end + 40_000_000 if end + 40_000_000 > self.size else end + 4_000_000)
        at = 0 if start == self.first else self.next_block(data)
        begin, limit = at, min(end, self.size) - start
        while at < limit and at < len(data):
            at = self.blob_end(data, at)
        if at > len(data):
            data += self.read(start + len(data), start + at)
        return data[begin:at]


def varint(data, at):
    value = shift = 0
    while True:
        byte = data[at]
        value |= (byte & 127) << shift
        at, shift = at + 1, shift + 7
        if byte < 128:
            return value, at


def fields(data):
    at = 0
    while at < len(data):
        key, at = varint(data, at)
        if key & 7 == 0:
            value, at = varint(data, at)
        else:
            length, at = varint(data, at)
            value, at = data[at : at + length], at + length
        yield key >> 3, value


def command(words, data=None):
    done = subprocess.run([str(word) for word in words], input=data, capture_output=True)
    if done.returncode:
        raise RuntimeError(f"{words[0]}: {done.stderr.decode()[-300:]}")


def cut():
    """The history of everything in our area: data/osm/history.osm.pbf."""
    target = DATA / "osm" / "history.osm.pbf"
    if target.exists():
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    source = Path(__file__).with_name("cut.cpp")
    command(["g++", "-O2", "-std=c++17", "-o", CUT, source, "-lz", "-llz4", "-lpthread"])
    name, size = newest_history()
    print(f"{name}, {size / 1e9:.0f} GB", flush=True)
    planet = Planet(name, size)
    ways, relations = planet.boundary(3), planet.boundary(4)
    folder = target.parent / "parts"
    folder.mkdir(exist_ok=True)

    def run(kind, start, end, *test):
        """Filters one section, slice by slice. Finished slices are kept, so it can be stopped and restarted."""

        def one(piece):
            part = folder / f"{kind}_{piece[0]:015d}.osm.pbf"
            if not Path(f"{part}.ids").exists():
                command([CUT, kind, *test, part], data=planet.header + planet.blocks(*piece))
            return part

        began, pieces = time.time(), [(at, min(at + SLICE, end)) for at in range(start, end, SLICE)]
        parts = []
        with ThreadPoolExecutor(WORKERS) as pool:
            for number, part in enumerate(pool.map(one, pieces), 1):
                parts.append(part)
                if number % 40 == 0:
                    print(f"  {kind}: {number} of {len(pieces)}, {time.time() - began:.0f} s", flush=True)
        whole = folder / f"{kind}.osm.pbf"
        command(["osmium", "cat", *parts, "-o", whole, "--overwrite"])
        ids = folder / f"{kind}.ids"
        ids.write_bytes(np.unique(np.concatenate([np.fromfile(f"{part}.ids", np.int64) for part in parts])).tobytes())
        return whole, ids

    # Each boundary is found a few MB early, so sections overlap a little. The filter keeps only its own kind.
    nodes, node_ids = run("node", planet.first, ways + 6_000_000, *BOX)
    lines, way_ids = run("way", ways, relations + 6_000_000, node_ids, "-")
    groups, _ = run("relation", relations, size, node_ids, way_ids)
    command(["osmium", "cat", nodes, lines, groups, "-o", target, "--overwrite"])
    (target.parent / "history.txt").write_text(name + "\n")
    return target


def at(date):
    """The map of our area as it stood on a date, or "now" for the newest."""
    target = DATA / "osm" / f"{date}.osm.pbf"
    if not target.exists():
        when = "2099-01-01" if date == "now" else date
        command(["osmium", "time-filter", cut(), f"{when}T00:00:00Z", "-o", target, "--overwrite"])
    return target


if __name__ == "__main__":
    for date in (*(f"{year}-06-30" for year in range(2016, 2024)), "now"):
        print(at(date), flush=True)
