import { atTime, formatNumber, formatUgx, parseAmount } from "@/lib/format";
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
