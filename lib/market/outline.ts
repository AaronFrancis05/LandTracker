/** A photo from above with the land outlined on it by the seller. A drawing on a picture, not a survey and not a place on a map. */
export interface Aerial {
    path: string;
    width: number;
    height: number;
    /** The corners as x, y, x, y, each from 0 to 1 across and down the photo. */
    outline: number[];
}

/** The same limits as the database. */
export const MIN_CORNERS = 3;
export const MAX_CORNERS = 12;

export interface Point {
    x: number;
    y: number;
}

export const toPoints = (outline: number[]): Point[] =>
    outline.flatMap((x, index) => (index % 2 === 0 ? [{ x, y: outline[index + 1] ?? 0 }] : []));

const part = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 10_000) / 10_000;
export const toOutline = (points: Point[]): number[] => points.flatMap(({ x, y }) => [part(x), part(y)]);

/** Which side of the line from a to b the point c is on. */
const side = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

/** True when two edges cross, which happens when the corners were not marked in order around the land. */
export function crosses(points: Point[]): boolean {
    const edges = points.map((from, index) => [from, points[(index + 1) % points.length] ?? from] as const);
    return edges.some(([a, b], i) =>
        edges.some(([c, d], j) => {
            const neighbours = Math.abs(i - j) <= 1 || Math.abs(i - j) === edges.length - 1;
            return !neighbours && side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
        }),
    );
}

/** The middle of the land. For a very bent shape it can be outside the lines, which is fine for a price sign. */
export function middle(points: Point[]): Point {
    let area = 0;
    let x = 0;
    let y = 0;
    points.forEach((from, index) => {
        const to = points[(index + 1) % points.length] ?? from;
        const cross = from.x * to.y - to.x * from.y;
        area += cross;
        x += (from.x + to.x) * cross;
        y += (from.y + to.y) * cross;
    });
    if (Math.abs(area) > 1e-6) return { x: x / (3 * area), y: y / (3 * area) };
    const count = Math.max(1, points.length);
    return { x: points.reduce((sum, point) => sum + point.x, 0) / count, y: points.reduce((sum, point) => sum + point.y, 0) / count };
}

/** The upper and the lower edge of the land straight above and below a place across the photo. Null beside the land. */
export function edgesAt(points: Point[], x: number): { top: number; bottom: number } | null {
    const heights = points.flatMap((from, index) => {
        const to = points[(index + 1) % points.length] ?? from;
        if (from.x === to.x || x < Math.min(from.x, to.x) || x > Math.max(from.x, to.x)) return [];
        return [from.y + ((to.y - from.y) * (x - from.x)) / (to.x - from.x)];
    });
    return heights.length > 0 ? { top: Math.min(...heights), bottom: Math.max(...heights) } : null;
}

export interface Frame {
    left: number;
    top: number;
    width: number;
    height: number;
}

/** True when an edge of the land runs through a box on the same photo. Words cannot be read there. */
export function runsThrough(points: Point[], box: Frame): boolean {
    const STEPS = 60;
    return points.some((from, index) => {
        const to = points[(index + 1) % points.length] ?? from;
        return Array.from({ length: STEPS + 1 }, (_, step) => step / STEPS).some((along) => {
            const x = from.x + (to.x - from.x) * along;
            const y = from.y + (to.y - from.y) * along;
            return x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height;
        });
    });
}

/**
 * Where the whole photo goes so that it fills a box and the land is as near as it can be to the middle of it.
 * `down` puts the land lower, from 0 to 1, to leave room for words above it.
 */
export function frame(photo: Pick<Aerial, "width" | "height" | "outline">, box: { width: number; height: number }, down = 0.5): Frame {
    const scale = Math.max(box.width / photo.width, box.height / photo.height);
    const width = photo.width * scale;
    const height = photo.height * scale;
    const land = middle(toPoints(photo.outline));
    const place = (size: number, room: number, at: number, wanted: number) => Math.min(0, Math.max(room - size, room * wanted - size * at));
    return { left: place(width, box.width, land.x, 0.5), top: place(height, box.height, land.y, down), width, height };
}

/** The outline as an SVG path on a photo of this size. */
export const outlinePath = (points: Point[], width: number, height: number): string =>
    points.length === 0 ? "" : `${points.map(({ x, y }, index) => `${index ? "L" : "M"}${(x * width).toFixed(1)} ${(y * height).toFixed(1)}`).join("")}Z`;
