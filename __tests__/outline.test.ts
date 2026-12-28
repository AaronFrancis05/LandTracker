import { formatUgxShort } from "@/lib/format";
import { crosses, edgesAt, frame, middle, outlinePath, runsThrough, toOutline, toPoints } from "@/lib/market/outline";

const square = [0.2, 0.2, 0.8, 0.2, 0.8, 0.8, 0.2, 0.8];
const photo = { width: 1600, height: 900, outline: square };

describe("the outline on a photo from above", () => {
    it("goes to the database and back", () => {
        expect(toOutline(toPoints(square))).toEqual(square);
        expect(toOutline([{ x: -0.1, y: 1.2 }, { x: 0.123456, y: 0.5 }])).toEqual([0, 1, 0.1235, 0.5]);
        expect(toPoints([])).toEqual([]);
    });

    it("knows when the lines cross", () => {
        expect(crosses(toPoints(square))).toBe(false);
        expect(crosses(toPoints([0.2, 0.2, 0.8, 0.8, 0.8, 0.2, 0.2, 0.8]))).toBe(true);
        expect(crosses(toPoints([0.2, 0.2, 0.8, 0.2, 0.5, 0.8]))).toBe(false);
        // A bent shape is fine.
        expect(crosses(toPoints([0.1, 0.1, 0.9, 0.1, 0.9, 0.9, 0.5, 0.3, 0.1, 0.9]))).toBe(false);
        expect(crosses([])).toBe(false);
    });

    it("knows when the line runs through words on the photo", () => {
        const words = (top: number) => ({ left: 0.4, top, width: 0.2, height: 0.1 });
        expect(runsThrough(toPoints(square), words(0.15))).toBe(true);
        expect(runsThrough(toPoints(square), words(0.05))).toBe(false);
        // Inside the land there is no line either.
        expect(runsThrough(toPoints(square), words(0.4))).toBe(false);
        expect(runsThrough([], words(0.4))).toBe(false);
    });

    it("finds the middle, also before there is a shape", () => {
        expect(middle(toPoints(square)).x).toBeCloseTo(0.5);
        expect(middle(toPoints([0.2, 0.2, 0.2, 0.6, 0.8, 0.2])).x).toBeCloseTo(0.4);
        expect(middle([{ x: 0.2, y: 0.4 }])).toEqual({ x: 0.2, y: 0.4 });
        expect(middle([])).toEqual({ x: 0, y: 0 });
    });

    it("always fills the box, with the land as near the middle as it can be", () => {
        const boxes = [{ width: 358, height: 430 }, { width: 112, height: 128 }, { width: 640, height: 200 }];
        for (const outline of [square, [0, 0, 0.1, 0, 0.1, 0.1], [0.9, 0.9, 1, 0.9, 1, 1]]) {
            for (const box of boxes) {
                const { left, top, width, height } = frame({ ...photo, outline }, box, 0.62);
                expect(left).toBeLessThanOrEqual(0);
                expect(top).toBeLessThanOrEqual(0);
                expect(left + width).toBeGreaterThanOrEqual(box.width - 0.01);
                expect(top + height).toBeGreaterThanOrEqual(box.height - 0.01);
                expect(width / height).toBeCloseTo(1600 / 900);
            }
        }
        const { left, width } = frame(photo, { width: 358, height: 430 });
        expect(left + width / 2).toBeCloseTo(179);
    });

    it("finds the edges above and below", () => {
        expect(edgesAt(toPoints(square), 0.5)).toEqual({ top: 0.2, bottom: 0.8 });
        expect(edgesAt(toPoints([0, 0.2, 1, 0.4, 0.5, 1]), 0.5)?.top).toBeCloseTo(0.3);
        expect(edgesAt(toPoints(square), 0.9)).toBeNull();
        expect(edgesAt([], 0.5)).toBeNull();
    });

    it("draws a closed path", () => {
        expect(outlinePath(toPoints([0, 0, 1, 0, 0.5, 1]), 100, 50)).toBe("M0.0 0.0L100.0 0.0L50.0 50.0Z");
        expect(outlinePath([], 100, 50)).toBe("");
    });
});

describe("a short price", () => {
    it("is only for whole millions, so it is never rounded", () => {
        expect(formatUgxShort(70_000_000)).toBe("UGX 70M");
        expect(formatUgxShort(1_250_000_000)).toBe("UGX 1,250M");
        expect(formatUgxShort(70_500_000)).toBe("UGX 70,500,000");
        expect(formatUgxShort(900_000)).toBe("UGX 900,000");
    });
});
