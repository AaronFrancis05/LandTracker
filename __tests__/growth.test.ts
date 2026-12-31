import { en } from "@/i18n/en";
import { endOf, findAreas, startOf, type GrowthArea } from "@/lib/growth";

const area = (name: string, district: string): GrowthArea => ({ id: name, area: name, district, bounds: [0, 32, 0.02, 32.02], band: "low", confidence: "low", reasons: [], constraints: [], built_before: 1, built_now: 1 });

test("the map says until when it speaks", () => {
    expect(endOf({ data_until: "2023-06-30", horizon_years: 2 })).toBe("2025-06-30");
    expect(startOf({ data_until: "2023-06-30" })).toBe("2021-06-30");
});

test("an area is found by its own name or its district", () => {
    const cells = [area("Kira", "Wakiso"), area("Seeta", "Mukono")];
    expect(findAreas(cells, " kira ").map(({ id }) => id)).toEqual(["Kira"]);
    expect(findAreas(cells, "mukono").map(({ id }) => id)).toEqual(["Seeta"]);
    expect(findAreas(cells, "")).toHaveLength(2);
    expect(findAreas(cells, "Gulu")).toHaveLength(0);
});

test("the Growth Map never tells anyone to buy", () => {
    const texts = Object.entries(en).filter(([key]) => key.startsWith("growth")).map(([, text]) => text);
    expect(texts.length).toBeGreaterThan(25);
    for (const text of texts) expect(text).not.toMatch(/invest|guarantee|profit|bargain|best (place|land)|UGX|will (grow|rise)/i);
    expect(en["growth.highSays"]).toBe("Building has been growing here and may continue.");
    expect(`${en["growth.residentTitle"]}. ${en["growth.residentBody"]}`).toBe("Land here may be rising in value. Get advice before you sell.");
});
