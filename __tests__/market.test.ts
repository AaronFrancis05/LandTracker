import { LAST_STOP, NO_MORE, PRICE_STOPS, priceAt, readMore, sizeOf, stopOf } from "@/lib/market/filters";
import { atTime, formatNumber, formatShortTime, formatPhone, formatUgx, parseAmount } from "@/lib/format";
import { mapHtml } from "@/lib/map/html";

it("reads and writes amounts", () => {
    expect(parseAmount("50,000,000")).toBe(50_000_000);
    expect(parseAmount("50 000 000")).toBe(50_000_000);
    for (const wrong of ["", "0", "-5", "5.5", "fifty", "1e9"]) expect(parseAmount(wrong)).toBeNull();
    expect(formatUgx(48_000_000)).toBe("UGX 48,000,000");
    expect(formatNumber(500)).toBe("500");
});

it("reads a visit time", () => {
    expect(atTime("2030-01-02", "9:30")?.getHours()).toBe(9);
    expect(atTime("2030-01-02", "10.05")?.getMinutes()).toBe(5);
    for (const wrong of ["25:00", "10", "10:60", "morning"]) expect(atTime("2030-01-02", wrong)).toBeNull();
});

it("a seller's text cannot run as code on the map", () => {
    const html = mapHtml([{ id: "a", bounds: [0, 32, 0.01, 32.01], label: '</script><img src=x onerror="alert(1)">', color: "primary" }]);
    expect(html).not.toContain("<img");
    expect(html.match(/<\/script>/g)).toHaveLength(2);
});

describe("the choices in the address of Find land", () => {
    it("reads a tenure and amounts", () => {
        expect(readMore({ tenure: "mailo", minPrice: "50,000,000", maxSize: "450" })).toEqual({ tenure: "mailo", minPrice: 50_000_000, maxPrice: null, minSize: null, maxSize: 450 });
    });
    it("leaves out what it does not know", () => {
        expect(readMore({ tenure: "kibanja", minPrice: "-1", maxPrice: "abc" })).toEqual(readMore(NO_MORE));
    });
});

it("puts spaces in a phone number, and leaves a number it does not know alone", () => {
    expect(formatPhone("0700000000")).toBe("0700 000 000");
    expect(formatPhone("+256700000000")).toBe("+256 700 000 000");
    for (const other of ["0700 000 000", "+254700000000", "0414 123"]) expect(formatPhone(other)).toBe(other);
});

it("the price line stops at the nearest price, and its two ends mean any price", () => {
    expect(priceAt(0, "low")).toBe("");
    expect(priceAt(LAST_STOP, "high")).toBe("");
    expect(priceAt(stopOf(80_000_000, "high"), "high")).toBe("80000000");
    expect(PRICE_STOPS[stopOf(83_000_000, "low")]).toBe(80_000_000);
    expect(stopOf(null, "low")).toBe(0);
    expect(stopOf(null, "high")).toBe(LAST_STOP);
    // Every stop comes back to itself, so the knob does not jump when the page opens again.
    PRICE_STOPS.forEach((price, stop) => expect(stopOf(price, "low")).toBe(stop));
});

it("a size is one of the three choices or any", () => {
    expect(sizeOf({ minSize: "", maxSize: "" })).toBe("any");
    expect(sizeOf({ minSize: "500", maxSize: "1000" })).toBe("middle");
    expect(sizeOf({ minSize: "700", maxSize: "" })).toBe("any");
});

it("the time of a conversation is short", () => {
    const now = new Date(2026, 11, 31, 18, 0);
    expect(formatShortTime(new Date(2026, 11, 31, 16, 15).toISOString(), now)).toBe("16:15");
    expect(formatShortTime(new Date(2026, 11, 29, 9, 0).toISOString(), now)).toBe("Tuesday");
    expect(formatShortTime(new Date(2026, 11, 20, 9, 0).toISOString(), now)).toBe("20 Dec 2026");
});

it("a price sign on the map is only ever text", () => {
    const html = mapHtml([{ id: "a", bounds: [0, 32, 0.01, 32.01], label: "x", color: "primary", sign: "</script><img src=x>" }]);
    expect(html).not.toContain("<img");
    expect(html).toContain("price.textContent = area.sign");
});

it("the first price is chosen only after the map has a place to show", () => {
    // Leaflet has no sign on the page before that, so the whole map would stay empty.
    const html = mapHtml([{ id: "a", bounds: [0, 32, 0.01, 32.01], label: "x", color: "primary", sign: "85M" }], { chosen: "a" });
    const chosen = html.indexOf("if (first) first()");
    expect(chosen).toBeGreaterThan(html.indexOf("map.fitBounds("));
});
