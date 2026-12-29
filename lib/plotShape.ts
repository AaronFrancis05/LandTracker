/** A made-up plot, like one on a survey plan. It is never the shape of the real land. */
const CORNERS: readonly (readonly [number, number])[] = [
    [10, 26], [47, 8], [90, 20], [84, 78], [44, 92], [14, 74],
];

type Point = readonly [number, number];
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** How far from a corner the line starts to bend, and in how many short pieces. */
const BEND = 9;
const PIECES = 5;

/** The same plot with round corners. */
const OUTLINE: readonly Point[] = CORNERS.flatMap((corner, index) => {
    const before = CORNERS[(index + CORNERS.length - 1) % CORNERS.length] ?? corner;
    const after = CORNERS[(index + 1) % CORNERS.length] ?? corner;
    const toward = (other: Point): Point => {
        const part = BEND / distance(corner, other);
        return [corner[0] + (other[0] - corner[0]) * part, corner[1] + (other[1] - corner[1]) * part];
    };
    const [start, end] = [toward(before), toward(after)];
    return Array.from({ length: PIECES + 1 }, (_, piece): Point => {
        const at = piece / PIECES;
        const mix = (axis: 0 | 1) => (1 - at) ** 2 * start[axis] + 2 * at * (1 - at) * corner[axis] + at ** 2 * end[axis];
        return [mix(0), mix(1)];
    });
});

const sides = OUTLINE.map((from, index) => {
    const to = OUTLINE[(index + 1) % OUTLINE.length] ?? from;
    return { from, to, length: distance(from, to) };
});
export const PERIMETER = sides.reduce((total, side) => total + side.length, 0);

function pointAt(position: number): Point {
    let left = Math.min(Math.max(position, 0), PERIMETER);
    for (const { from, to, length } of sides) {
        if (left <= length) return [from[0] + ((to[0] - from[0]) * left) / length, from[1] + ((to[1] - from[1]) * left) / length];
        left -= length;
    }
    return OUTLINE[0] ?? [0, 0];
}

const write = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;

/** The land inside the line. */
export const LAND = `M${OUTLINE.map(write).join("L")}Z`;

/** Splits the boundary into equal stretches, one for each check, with a small space between them. */
export function boundaryStretches(count: number, space: number): string[] {
    const each = PERIMETER / count;
    const gap = Math.min(space, each / 2);
    let walked = 0;
    const cornerPositions = sides.map(({ from, length }) => {
        const position = walked;
        walked += length;
        return { from, position };
    });
    return Array.from({ length: count }, (_, index) => {
        const start = index * each + gap / 2;
        const end = (index + 1) * each - gap / 2;
        const bends = cornerPositions.filter(({ position }) => position > start && position < end).map(({ from }) => from);
        return `M${[pointAt(start), ...bends, pointAt(end)].map(write).join("L")}`;
    });
}
