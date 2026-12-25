/** A made-up plot, like one on a survey plan. It is never the shape of the real land. */
export const CORNERS: readonly (readonly [number, number])[] = [
    [10, 26], [47, 8], [90, 20], [84, 78], [44, 92], [14, 74],
];

type Point = readonly [number, number];
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const sides = CORNERS.map((from, index) => {
    const to = CORNERS[(index + 1) % CORNERS.length] ?? from;
    return { from, to, length: distance(from, to) };
});
export const PERIMETER = sides.reduce((total, side) => total + side.length, 0);

function pointAt(position: number): Point {
    let left = Math.min(Math.max(position, 0), PERIMETER);
    for (const { from, to, length } of sides) {
        if (left <= length) return [from[0] + ((to[0] - from[0]) * left) / length, from[1] + ((to[1] - from[1]) * left) / length];
        left -= length;
    }
    return CORNERS[0] ?? [0, 0];
}

const write = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;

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
