import { notify } from "@/i18n/notify";
import { callVisits, metresBetween } from "@/lib/helpers/rules";
import type { Visit } from "@/lib/helpers/types";
import { NOTICES, pageFor } from "@/lib/notify/kinds";
import { firebaseMessage, textWords, ugandaMobile } from "@/lib/notify/message";
import { callHtml } from "@/lib/video/html";
import { readCall } from "@/lib/video/messages";

const about = "11111111-1111-4111-8111-111111111111";
const land = "22222222-2222-4222-8222-222222222222";

describe("notifications", () => {
    it.each(NOTICES)("%s has words and a page", (kind) => {
        expect(firebaseMessage({ kind, about, land }, "token")?.message.data.title).toBe(notify[`notify.${kind}`]);
        expect(pageFor({ kind, about, land })).toBeTruthy();
    });
    it("a message cannot open a page of its own choice", () => {
        for (const data of [null, "x", {}, { kind: "https://bad.example", about }, { kind: "message", about: "../settings" }, { kind: "found", about }, { kind: "message" }]) expect(pageFor(data)).toBeNull();
        expect(firebaseMessage({ kind: "other", about, land }, "token")).toBeNull();
    });
    it("a call goes out of date fast and carries only ids", () => {
        const { message } = firebaseMessage({ kind: "call", about, land }, "token") ?? { message: null };
        expect(message?.android.ttl).toBe("300s");
        expect(JSON.parse(message?.data.body ?? "")).toEqual({ kind: "call", about, land });
    });
});

describe("text messages", () => {
    it("go only to mobile numbers in Uganda", () => {
        for (const typed of ["0772 123 456", "+256772123456", "256 772-123-456", "0772123456"]) expect(ugandaMobile(typed)).toBe("+256772123456");
        for (const typed of ["", "0414 123 456", "+44 7700 900123", "+2567721234567", "077212345", "772123456"]) expect(ugandaMobile(typed)).toBeNull();
    });
    it("carry the link and end with who sent it", () => {
        expect(textWords("visit", "https://x.test/visit#abc")).toMatch(/https:\/\/x\.test\/visit#abc\nTtaka$/);
    });
});

describe("the video call", () => {
    const visit = (id: string, more: Partial<Visit>) => ({ id, grant_id: "g1", visit_at: "2027-01-02T07:00:00Z", expires_at: "2027-01-05T07:00:00Z", sent_at: null, ...more }) as Visit;
    it("belongs to an open visit of somebody who may use video", () => {
        const visits = [visit("later", { visit_at: "2027-01-03T07:00:00Z" }), visit("next", {}), visit("sent", { sent_at: "2027-01-02T09:00:00Z" }), visit("over", { expires_at: "2026-12-30T07:00:00Z" }), visit("other", { grant_id: "g2" })];
        expect(callVisits(visits, [{ id: "g1" }], new Date("2027-01-01T00:00:00Z")).map(({ id }) => id)).toEqual(["next", "later"]);
    });
    it("knows how far two places are from each other", () => {
        const pin = { latitude: 0.36, longitude: 32.51 };
        expect(metresBetween(pin, pin)).toBe(0);
        expect(metresBetween(pin, { latitude: 0.361, longitude: 32.51 })).toBe(111);
    });
    it("reads only what its own page says", () => {
        expect(readCall('{"is":"state","state":"live"}')).toEqual({ is: "state", state: "live" });
        for (const words of [undefined, 3, "", "no json", "null", "[]", '{"was":1}']) expect(readCall(words)).toBeNull();
    });
    it("cannot be broken out of by a relay address", () => {
        expect(callHtml("owner", [{ urls: "</script><script>alert(1)" }], { camera: true, mic: true })).not.toContain("</script><script>alert");
    });
});
