/**
 * Makes the four weights of Archivo that the app uses, from the one variable font of the design.
 *
 *   npm run fonts
 *
 * A phone cannot set the width of a variable font, and Android draws a wrong weight for one. So each weight is
 * its own small file, at the width of the design (88%). Nothing is downloaded: this reads assets/fonts/archivo.woff2,
 * takes the web packing off, moves every point to its place for one weight and width, and writes a normal .ttf.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";

const WIDTH = 88;
const WEIGHTS = { Regular: 430, Medium: 540, SemiBold: 650, Bold: 750 };

const TAGS = "cmap head hhea hmtx maxp name OS/2 post cvt_ fpgm glyf loca prep CFF_ VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG_ sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill".split(" ").map((tag) => tag.replace("_", " "));

interface Point {
    x: number;
    y: number;
    on: boolean;
}
interface Part {
    flags: number;
    glyph: number;
    x: number;
    y: number;
    /** The scale of the part, as it was. */
    rest: Buffer;
}
interface Glyph {
    contours: Point[][];
    parts: Part[];
    instructions: Buffer;
}

class Reader {
    at: number;
    readonly data: Buffer;
    constructor(data: Buffer, at = 0) {
        this.data = data;
        this.at = at;
    }
    u8 = () => this.data.readUInt8(this.at++);
    u16 = () => this.data.readUInt16BE((this.at += 2) - 2);
    i16 = () => this.data.readInt16BE((this.at += 2) - 2);
    i8 = () => this.data.readInt8(this.at++);
    u32 = () => this.data.readUInt32BE((this.at += 4) - 4);
    take = (length: number) => this.data.subarray(this.at, (this.at += length));
    /** A number in 7-bit pieces. */
    base128 = () => {
        let value = 0;
        for (;;) {
            const byte = this.u8();
            value = value * 128 + (byte & 127);
            if (!(byte & 128)) return value;
        }
    };
    /** WOFF2's own short number. */
    u255 = () => {
        const code = this.u8();
        if (code === 253) return this.u16();
        if (code === 255) return this.u8() + 253;
        if (code === 254) return this.u8() + 506;
        return code;
    };
}

// ---- Taking the web packing off ----

function unpack(file: Buffer): { tables: Map<string, Buffer>; glyphs: Glyph[] } {
    const head = new Reader(file, 12);
    const count = head.u16();
    const packed = file.readUInt32BE(20);
    const list = new Reader(file, 48);
    const entries = Array.from({ length: count }, () => {
        const flags = list.u8();
        const tag = (flags & 63) === 63 ? list.take(4).toString("latin1") : (TAGS[flags & 63] ?? "");
        const original = list.base128();
        const changed = tag === "glyf" || tag === "loca" ? flags >> 6 !== 3 : flags >> 6 !== 0;
        if (changed && tag !== "glyf" && tag !== "loca") throw new Error(`${tag} is packed in a way this script does not know.`);
        return { tag, length: changed ? list.base128() : original };
    });
    const data = new Reader(brotliDecompressSync(file.subarray(list.at, list.at + packed)));
    const tables = new Map(entries.map(({ tag, length }) => [tag, data.take(length)]));
    const glyphs = readGlyphs(need(tables, "glyf"));
    return { tables, glyphs };
}

const need = (tables: Map<string, Buffer>, tag: string): Buffer => {
    const table = tables.get(tag);
    if (!table) throw new Error(`The font has no ${tag}.`);
    return table;
};

/** The packed shape of the glyf table: every kind of value is in its own stream. */
function readGlyphs(table: Buffer): Glyph[] {
    const head = new Reader(table, 4);
    const count = head.u16();
    head.u16();
    const sizes = Array.from({ length: 7 }, () => head.u32());
    let start = head.at;
    const [contourCounts, pointCounts, flags, coords, composites, boxes, code] = sizes.map((size) => new Reader(table.subarray(start, (start += size)))) as [Reader, Reader, Reader, Reader, Reader, Reader, Reader];
    void boxes;
    return Array.from({ length: count }, (): Glyph => {
        const contours = contourCounts.i16();
        if (contours === 0) return { contours: [], parts: [], instructions: Buffer.alloc(0) };
        if (contours < 0) {
            const parts: Part[] = [];
            let more = true;
            let hasCode = false;
            while (more) {
                const partFlags = composites.u16();
                const glyph = composites.u16();
                if (!(partFlags & 2)) throw new Error("A part is placed by points, which this script does not know.");
                const x = partFlags & 1 ? composites.i16() : composites.i8();
                const y = partFlags & 1 ? composites.i16() : composites.i8();
                const rest = composites.take(partFlags & 8 ? 2 : partFlags & 64 ? 4 : partFlags & 128 ? 8 : 0);
                parts.push({ flags: partFlags, glyph, x, y, rest });
                more = Boolean(partFlags & 32);
                hasCode ||= Boolean(partFlags & 256);
            }
            return { contours: [], parts, instructions: hasCode ? code.take(coords.u255()) : Buffer.alloc(0) };
        }
        const lengths = Array.from({ length: contours }, () => pointCounts.u255());
        let x = 0;
        let y = 0;
        const shape = lengths.map((length) =>
            Array.from({ length }, (): Point => {
                const flag = flags.u8();
                const [dx, dy] = step(flag & 127, coords);
                x += dx;
                y += dy;
                return { x, y, on: !(flag & 128) };
            }),
        );
        return { contours: shape, parts: [], instructions: code.take(coords.u255()) };
    });
}

/** One step from a point to the next, in 1 to 4 bytes. */
function step(flag: number, coords: Reader): [number, number] {
    const sign = (bit: number, value: number) => (bit & 1 ? value : -value);
    if (flag < 10) return [0, sign(flag, ((flag & 14) << 7) + coords.u8())];
    if (flag < 20) return [sign(flag, (((flag - 10) & 14) << 7) + coords.u8()), 0];
    if (flag < 84) {
        const rest = flag - 20;
        const byte = coords.u8();
        return [sign(flag, 1 + (rest & 48) + (byte >> 4)), sign(flag >> 1, 1 + ((rest & 12) << 2) + (byte & 15))];
    }
    if (flag < 120) {
        const rest = flag - 84;
        const first = coords.u8();
        const second = coords.u8();
        return [sign(flag, 1 + (Math.floor(rest / 12) << 8) + first), sign(flag >> 1, 1 + (((rest % 12) >> 2) << 8) + second)];
    }
    if (flag < 124) {
        const [a, b, c] = [coords.u8(), coords.u8(), coords.u8()];
        return [sign(flag, (a << 4) + (b >> 4)), sign(flag >> 1, ((b & 15) << 8) + c)];
    }
    const [a, b, c, d] = [coords.u8(), coords.u8(), coords.u8(), coords.u8()];
    return [sign(flag, (a << 8) + b), sign(flag >> 1, (c << 8) + d)];
}

// ---- One weight and width out of all of them ----

/** Where a weight and a width are, from -1 to 1, with the font's own bends. */
function place(tables: Map<string, Buffer>, wanted: Record<string, number>): number[] {
    const fvar = new Reader(need(tables, "fvar"), 4);
    const start = fvar.u16();
    fvar.u16();
    const axes = fvar.u16();
    const size = fvar.u16();
    const bends = tables.get("avar");
    const avar = bends && new Reader(bends, 8);
    return Array.from({ length: axes }, (_, index) => {
        const axis = new Reader(need(tables, "fvar"), start + index * size);
        const tag = axis.take(4).toString("latin1");
        const [least, normal, most] = [axis.u32(), axis.u32(), axis.u32()].map((value) => (value | 0) / 65536) as [number, number, number];
        const value = Math.min(most, Math.max(least, wanted[tag] ?? normal));
        let at = value < normal ? (value - normal) / (normal - least) : value > normal ? (value - normal) / (most - normal) : 0;
        if (avar) {
            const map = Array.from({ length: avar.u16() }, () => [avar.i16() / 16384, avar.i16() / 16384] as const);
            for (let i = 1; i < map.length; i++) {
                const [from, to] = [map[i - 1]!, map[i]!];
                if (at >= from[0] && at <= to[0]) {
                    at = from[1] + ((at - from[0]) / (to[0] - from[0])) * (to[1] - from[1]);
                    break;
                }
            }
        }
        return Math.round(at * 16384) / 16384;
    });
}

/** Which points a set of steps is for. Null means every point. */
function readPoints(from: Reader): number[] | null {
    const first = from.u8();
    if (first === 0) return null;
    const count = first & 128 ? ((first & 127) << 8) | from.u8() : first;
    const points: number[] = [];
    let last = 0;
    while (points.length < count) {
        const run = from.u8();
        for (let i = 0; i <= (run & 127); i++) points.push((last += run & 128 ? from.u16() : from.u8()));
    }
    return points;
}

function readSteps(from: Reader, count: number): number[] {
    const steps: number[] = [];
    while (steps.length < count) {
        const run = from.u8();
        for (let i = 0; i <= (run & 63); i++) steps.push(run & 128 ? 0 : run & 64 ? from.i16() : from.i8());
    }
    return steps;
}

/** How far every point of a glyph moves, for each glyph. */
function movesOf(gvar: Buffer, at: number[], glyph: number, points: number, contours: Point[][]): { x: number[]; y: number[] } {
    const x = new Array<number>(points).fill(0);
    const y = new Array<number>(points).fill(0);
    const head = new Reader(gvar, 4);
    const axes = head.u16();
    const sharedCount = head.u16();
    const sharedAt = head.u32();
    head.u16();
    const wide = head.u16() & 1;
    const dataAt = head.u32();
    const offset = (index: number) => (wide ? gvar.readUInt32BE(head.at + index * 4) : gvar.readUInt16BE(head.at + index * 2) * 2);
    const [start, end] = [offset(glyph), offset(glyph + 1)];
    if (start === end) return { x, y };
    void sharedCount;
    const base = dataAt + start;
    const header = new Reader(gvar, base);
    const count = header.u16();
    const steps = new Reader(gvar, base + header.u16());
    const shared = count & 0x8000 ? readPoints(steps) : null;
    for (let i = 0; i < (count & 0xfff); i++) {
        const size = header.u16();
        const index = header.u16();
        const tuple = (from: Reader) => Array.from({ length: axes }, () => from.i16() / 16384);
        const peak = tuple(index & 0x8000 ? header : new Reader(gvar, sharedAt + (index & 0xfff) * axes * 2));
        const [low, high] = index & 0x4000 ? [tuple(header), tuple(header)] : [peak.map((one) => Math.min(one, 0)), peak.map((one) => Math.max(one, 0))];
        const next = steps.at + size;
        const share = peak.reduce((all, top, axis) => {
            const [value, from, to] = [at[axis] ?? 0, low[axis] ?? 0, high[axis] ?? 0];
            if (top === 0) return all;
            if (value === top) return all;
            if (value <= from || value >= to) return 0;
            return all * (value < top ? (value - from) / (top - from) : (to - value) / (to - top));
        }, 1);
        if (share !== 0) {
            const own = index & 0x2000 ? readPoints(steps) : shared;
            const named = own?.length ?? points;
            const dx = readSteps(steps, named);
            const dy = readSteps(steps, named);
            const full = own ? spread(own, dx, dy, points, contours) : { x: dx, y: dy };
            for (let point = 0; point < points; point++) {
                x[point]! += (full.x[point] ?? 0) * share;
                y[point]! += (full.y[point] ?? 0) * share;
            }
        }
        steps.at = next;
    }
    return { x, y };
}

/** Points that are not named move with the named ones beside them on the same line. */
function spread(named: number[], dx: number[], dy: number[], points: number, contours: Point[][]) {
    const x = new Array<number>(points).fill(0);
    const y = new Array<number>(points).fill(0);
    const set = new Set<number>();
    named.forEach((point, index) => {
        x[point] = dx[index] ?? 0;
        y[point] = dy[index] ?? 0;
        set.add(point);
    });
    let start = 0;
    for (const contour of contours) {
        const mine = contour.map((_, index) => index).filter((index) => set.has(start + index));
        if (mine.length > 0) {
            contour.forEach((point, index) => {
                if (set.has(start + index)) return;
                const before = mine.findLast((one) => one < index) ?? mine.at(-1)!;
                const after = mine.find((one) => one > index) ?? mine[0]!;
                const between = (axis: "x" | "y", moves: number[]) => {
                    const [a, b] = [contour[before]![axis], contour[after]![axis]];
                    const [moveA, moveB] = [moves[start + before]!, moves[start + after]!];
                    if (a === b) return moveA === moveB ? moveA : 0;
                    const [low, high, moveLow, moveHigh] = a < b ? [a, b, moveA, moveB] : [b, a, moveB, moveA];
                    if (point[axis] <= low) return moveLow;
                    if (point[axis] >= high) return moveHigh;
                    return moveLow + ((point[axis] - low) / (high - low)) * (moveHigh - moveLow);
                };
                x[start + index] = between("x", x);
                y[start + index] = between("y", y);
            });
        }
        start += contour.length;
    }
    return { x, y };
}

interface Drawn extends Glyph {
    advance: number;
    box: [number, number, number, number];
}

function draw(tables: Map<string, Buffer>, glyphs: Glyph[], at: number[]): Drawn[] {
    const gvar = need(tables, "gvar");
    const hmtx = need(tables, "hmtx");
    const long = need(tables, "hhea").readUInt16BE(34);
    const drawn = glyphs.map((glyph, index): Drawn => {
        const inside = glyph.parts.length || glyph.contours.reduce((sum, contour) => sum + contour.length, 0);
        // Four extra points at the end say where the letter starts and ends.
        const moves = movesOf(gvar, at, index, inside + 4, glyph.contours);
        let point = 0;
        const contours = glyph.contours.map((contour) =>
            contour.map((one): Point => {
                const moved = { x: Math.round(one.x + moves.x[point]!), y: Math.round(one.y + moves.y[point]!), on: one.on };
                point++;
                return moved;
            }),
        );
        const parts = glyph.parts.map((part, i) => ({ ...part, x: Math.round(part.x + moves.x[i]!), y: Math.round(part.y + moves.y[i]!) }));
        const width = hmtx.readUInt16BE(Math.min(index, long - 1) * 4);
        return { contours, parts, instructions: glyph.instructions, advance: Math.round(width + moves.x[inside + 1]! - moves.x[inside]!), box: [0, 0, 0, 0] };
    });
    const boxOf = (glyph: Drawn): Point[] => {
        if (glyph.parts.length === 0) return glyph.contours.flat();
        return glyph.parts.flatMap((part) => {
            const [a, b, c, d] =
                part.rest.length === 0 ? [1, 0, 0, 1]
                : part.rest.length === 2 ? [part.rest.readInt16BE(0) / 16384, 0, 0, part.rest.readInt16BE(0) / 16384]
                : part.rest.length === 4 ? [part.rest.readInt16BE(0) / 16384, 0, 0, part.rest.readInt16BE(2) / 16384]
                : [0, 2, 4, 6].map((byte) => part.rest.readInt16BE(byte) / 16384);
            return boxOf(drawn[part.glyph]!).map((point) => ({ ...point, x: point.x * a! + point.y * c! + part.x, y: point.x * b! + point.y * d! + part.y }));
        });
    };
    for (const glyph of drawn) {
        const points = boxOf(glyph);
        if (points.length === 0) continue;
        const [xs, ys] = [points.map((point) => point.x), points.map((point) => point.y)];
        glyph.box = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys)), Math.ceil(Math.max(...xs)), Math.ceil(Math.max(...ys))];
    }
    return drawn;
}

// ---- Writing a normal font file ----

const short = (...values: number[]) => {
    const out = Buffer.alloc(values.length * 2);
    values.forEach((value, index) => out.writeUInt16BE(value & 0xffff, index * 2));
    return out;
};
const pad = (data: Buffer) => Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)]);

function writeGlyph(glyph: Drawn): Buffer {
    const { contours, parts, instructions, box } = glyph;
    if (parts.length > 0) {
        const body = parts.flatMap((part, index) => {
            const last = index === parts.length - 1;
            // Always with long numbers, and it says itself whether another part follows.
            const flags = (part.flags & ~(32 | 256)) | 1 | (last ? 0 : 32) | (last && instructions.length ? 256 : 0);
            return [short(flags, part.glyph, part.x, part.y), part.rest];
        });
        return pad(Buffer.concat([short(-1, ...box), ...body, ...(instructions.length ? [short(instructions.length), instructions] : [])]));
    }
    if (contours.length === 0) return Buffer.alloc(0);
    let end = -1;
    const ends = contours.map((contour) => (end += contour.length));
    const flags: number[] = [];
    const xs: number[] = [];
    const ys: number[] = [];
    let last = { x: 0, y: 0 };
    const number = (move: number, into: number[], small: number, same: number) => {
        if (move === 0) return same;
        if (Math.abs(move) < 256) {
            into.push(Math.abs(move));
            return small | (move > 0 ? same : 0);
        }
        into.push((move >> 8) & 255, move & 255);
        return 0;
    };
    for (const point of contours.flat()) {
        flags.push((point.on ? 1 : 0) | number(point.x - last.x, xs, 2, 16) | number(point.y - last.y, ys, 4, 32));
        last = point;
    }
    const tight: number[] = [];
    for (let i = 0; i < flags.length; ) {
        let same = 1;
        while (same < 256 && flags[i + same] === flags[i]) same++;
        if (same > 2) tight.push(flags[i]! | 8, same - 1);
        else for (let j = 0; j < same; j++) tight.push(flags[i]!);
        i += same;
    }
    return pad(Buffer.concat([short(contours.length, ...box, ...ends, instructions.length), instructions, Buffer.from(tight), Buffer.from(xs), Buffer.from(ys)]));
}

/** The name that phones and computers show for the font. */
function writeNames(old: Buffer, style: string): Buffer {
    const from = new Reader(old, 2);
    const count = from.u16();
    const strings = from.u16();
    const kept = Array.from({ length: count }, () => [from.u16(), from.u16(), from.u16(), from.u16(), from.u16(), from.u16()] as const)
        .filter(([platform, , , id]) => platform === 3 && [0, 5, 13, 14].includes(id))
        .map(([, , , id, length, offset]) => ({ id, text: old.subarray(strings + offset, strings + offset + length) }));
    const wide = (text: string) => Buffer.from(text, "utf16le").swap16();
    const family = `Archivo ${style}`;
    const all = [...kept, { id: 1, text: wide(family) }, { id: 2, text: wide("Regular") }, { id: 3, text: wide(`Ttaka ${family}`) }, { id: 4, text: wide(family) }, { id: 6, text: wide(`Archivo-${style}`) }].sort((a, b) => a.id - b.id);
    let offset = 0;
    const records = all.map(({ id, text }) => {
        const record = short(3, 1, 0x409, id, text.length, offset);
        offset += text.length;
        return record;
    });
    return Buffer.concat([short(0, all.length, 6 + all.length * 12), ...records, ...all.map(({ text }) => text)]);
}

const sum = (data: Buffer) => {
    let total = 0;
    for (let i = 0; i < data.length; i += 4) total = (total + data.readUInt32BE(i)) >>> 0;
    return total;
};

function write(tables: Map<string, Buffer>, glyphs: Drawn[], style: string, weight: number): Buffer {
    const shapes = glyphs.map(writeGlyph);
    const loca = Buffer.alloc((shapes.length + 1) * 4);
    let offset = 0;
    shapes.forEach((shape, index) => {
        loca.writeUInt32BE(offset, index * 4);
        offset += shape.length;
    });
    loca.writeUInt32BE(offset, shapes.length * 4);

    const inked = glyphs.filter((glyph) => glyph.box.some(Boolean));
    const head = Buffer.from(need(tables, "head"));
    head.writeUInt32BE(0, 8);
    [Math.min(...inked.map((one) => one.box[0])), Math.min(...inked.map((one) => one.box[1])), Math.max(...inked.map((one) => one.box[2])), Math.max(...inked.map((one) => one.box[3]))].forEach((edge, index) => head.writeInt16BE(edge, 36 + index * 2));
    head.writeInt16BE(1, 50);

    const hhea = Buffer.from(need(tables, "hhea"));
    hhea.writeUInt16BE(Math.max(...glyphs.map((one) => one.advance)), 10);
    hhea.writeInt16BE(Math.min(...inked.map((one) => one.box[0])), 12);
    hhea.writeInt16BE(Math.min(...inked.map((one) => one.advance - one.box[2])), 14);
    hhea.writeInt16BE(Math.max(...inked.map((one) => one.box[2])), 16);
    hhea.writeUInt16BE(glyphs.length, 34);

    const os2 = Buffer.from(need(tables, "OS/2"));
    os2.writeInt16BE(Math.round(glyphs.reduce((all, one) => all + one.advance, 0) / glyphs.length), 2);
    os2.writeUInt16BE(weight, 4);

    const done = new Map([...tables].filter(([tag]) => !["fvar", "gvar", "avar", "HVAR", "STAT"].includes(tag)));
    done.set("glyf", Buffer.concat(shapes)).set("loca", loca).set("head", head).set("hhea", hhea).set("OS/2", os2);
    done.set("hmtx", short(...glyphs.flatMap((one) => [one.advance, one.box[0]]))).set("name", writeNames(need(tables, "name"), style));

    const list = [...done].sort(([a], [b]) => (a < b ? -1 : 1));
    const power = Math.floor(Math.log2(list.length));
    const start = Buffer.concat([Buffer.from([0, 1, 0, 0]), short(list.length, 16 * 2 ** power, power, list.length * 16 - 16 * 2 ** power)]);
    let at = start.length + list.length * 16;
    const directory = list.map(([tag, data]) => {
        const row = Buffer.alloc(16);
        row.write(tag, 0, "latin1");
        row.writeUInt32BE(sum(pad(data)), 4);
        row.writeUInt32BE(at, 8);
        row.writeUInt32BE(data.length, 12);
        at += pad(data).length;
        return row;
    });
    const file = Buffer.concat([start, ...directory, ...list.map(([, data]) => pad(data))]);
    const headAt = directory[list.findIndex(([tag]) => tag === "head")]!.readUInt32BE(8);
    file.writeUInt32BE((0xb1b0afba - sum(file)) >>> 0, headAt + 8);
    return file;
}

const folder = new URL("../assets/fonts/", import.meta.url);
const { tables, glyphs } = unpack(readFileSync(new URL("archivo.woff2", folder)));
for (const [style, weight] of Object.entries(WEIGHTS)) {
    const font = write(tables, draw(tables, glyphs, place(tables, { wght: weight, wdth: WIDTH })), style, weight);
    writeFileSync(new URL(`Archivo-${style}.ttf`, folder), font);
    console.log(`Archivo-${style}.ttf: weight ${weight}, width ${WIDTH}%, ${Math.round(font.length / 1024)} KB`);
}
