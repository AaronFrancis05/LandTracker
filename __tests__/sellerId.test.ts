import { sellerIdState, type IdAnswer } from "@/lib/market/sellerId";

const ok = (seen_on: string): IdAnswer => ({ result: "ok", seen_on });
const problem = (seen_on: string): IdAnswer => ({ result: "problem", seen_on });

describe("sellerIdState", () => {
    it("asks for an ID until one is sent, then waits for a person", () => {
        expect(sellerIdState([], false)).toEqual({ is: "needed" });
        expect(sellerIdState([], true)).toEqual({ is: "sent" });
        expect(sellerIdState([], false, 0)).toEqual({ is: "sent" });
    });

    it("says the day a person saw it, and the newest day counts", () => {
        expect(sellerIdState([ok("2026-12-03")], true)).toEqual({ is: "seen", on: "2026-12-03" });
        expect(sellerIdState([ok("2026-12-20"), problem("2026-12-03")], true)).toEqual({ is: "seen", on: "2026-12-20" });
        expect(sellerIdState([ok("2026-12-03"), problem("2026-12-20")], true)).toEqual({ is: "problem", on: "2026-12-20" });
    });

    it("waits again after a new ID was sent, until there is a new answer", () => {
        expect(sellerIdState([problem("2026-12-03")], true, 1)).toEqual({ is: "sent" });
        expect(sellerIdState([problem("2026-12-03"), problem("2026-12-05")], true, 1)).toEqual({ is: "problem", on: "2026-12-05" });
        expect(sellerIdState([problem("2026-12-03"), ok("2026-12-05")], true, 1)).toEqual({ is: "seen", on: "2026-12-05" });
    });

    it("never says seen when two answers of one day differ", () => {
        expect(sellerIdState([problem("2026-12-03"), ok("2026-12-03")], true)).toEqual({ is: "sent" });
    });
});
