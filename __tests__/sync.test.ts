import { memoryStore, type KeyValueStore } from "@/lib/store/kv";
import { DRAFT, LandStore } from "@/lib/store/landStore";
import { DOWNLOADED, sync, TemporaryError, type Remote } from "@/lib/store/sync";
import type { CheckResult, LandDocument, LandFile, Person } from "@/lib/store/types";

const file = (id: string, title = "Plot"): LandFile => ({
    id, title, tenure: "mailo", interest: "title", district: null, county: null, subcounty: null, parish: null,
    village: null, block: null, plot: null, volume: null, folio: null, size_m2: null, latitude: null, longitude: null,
    content_version: 1, created_at: "2026-12-24T10:00:00Z", archived_at: null,
});
const check = (status: CheckResult["status"], note = ""): Omit<CheckResult, "version" | "conflict"> => ({
    land_file_id: "f1", check_id: "occupants", status, note, reason: null, checked_by_name: null, checked_on: null, rule_version: 1,
});
const photo = (id: string): LandDocument => ({
    id, land_file_id: "f1", check_id: "occupants", kind: "photo", storage_path: `u/f1/${id}.jpg`, sha256: "x",
    mime_type: "image/jpeg", issued_on: null, captured_in_app: true, captured_latitude: null, captured_longitude: null,
    created_at: "2026-12-24T10:00:00Z", local_uri: `file:///${id}.jpg`,
});

/** Behaves like the database: refuses parts of unknown files and compares check versions. */
class FakeServer implements Remote {
    files = new Map<string, LandFile>();
    checks = new Map<string, CheckResult>();
    people = new Map<string, Person>();
    documents = new Map<string, LandDocument>();
    removedPaths: string[] = [];
    calls: string[] = [];
    online = true;
    during?: () => Promise<void>;

    private async request(name: string, fileId?: string) {
        if (!this.online) throw new TemporaryError("offline");
        this.calls.push(name);
        const hook = this.during;
        this.during = undefined;
        await hook?.();
        if (fileId && !this.files.has(fileId)) throw new Error("no such file");
    }
    async saveFile(row: LandFile) { await this.request("saveFile"); this.files.set(row.id, row); }
    async deleteFile(id: string, paths: string[]) {
        await this.request("deleteFile");
        this.files.delete(id);
        this.removedPaths.push(...paths);
        for (const [key, row] of this.documents) if (row.land_file_id === id) this.documents.delete(key);
        for (const [key, row] of this.checks) if (row.land_file_id === id) this.checks.delete(key);
    }
    async saveCheck(row: CheckResult) {
        const sent = { ...row };
        await this.request("saveCheck", row.land_file_id);
        const known = this.checks.get(row.check_id);
        if (known && known.version !== sent.version) return { conflict: true, row: known };
        const saved = { ...sent, version: (known?.version ?? 0) + 1 };
        this.checks.set(row.check_id, saved);
        return { conflict: false, row: saved };
    }
    async savePerson(row: Person) { await this.request("savePerson", row.land_file_id); this.people.set(row.id, row); }
    async deletePerson(id: string) { await this.request("deletePerson"); this.people.delete(id); }
    async saveDocument({ local_uri: _uri, ...row }: LandDocument) { await this.request("saveDocument", row.land_file_id); this.documents.set(row.id, row); }
    async deleteDocument(id: string, paths: string[]) { await this.request("deleteDocument"); this.documents.delete(id); this.removedPaths.push(...paths); }
    async pull() {
        await this.request("pull");
        return { files: [...this.files.values()], checks: [...this.checks.values()], people: [...this.people.values()], documents: [...this.documents.values()] };
    }
}

let disk: KeyValueStore;
let store: LandStore;
let server: FakeServer;
beforeEach(async () => {
    disk = memoryStore();
    store = await LandStore.open(disk);
    server = new FakeServer();
});

it("a full file made offline survives a restart and arrives after reconnecting, with its photos", async () => {
    server.online = false;
    await store.saveDocument(photo("p1"));
    await store.saveCheck(check("ok"));
    await store.saveFile(file("f1"));
    await store.saveDocument(photo("p2"));
    await store.savePerson({ id: "s1", land_file_id: "f1", name: "Seller", relation: "seller", phone: null, note: null });
    expect(await sync(store, server)).toBe("offline");

    const afterRestart = await LandStore.open(disk);
    expect(afterRestart.documents("f1")).toHaveLength(2);
    server.online = true;
    expect(await sync(afterRestart, server)).toBe("done");
    expect(server.calls[0]).toBe("saveFile");
    expect([...server.documents.keys()].sort()).toEqual(["p1", "p2"]);
    expect(server.checks.get("occupants")?.status).toBe("ok");
    expect(server.people.size).toBe(1);
    expect(afterRestart.outbox().size).toBe(0);
    expect(afterRestart.documents("f1")[0]?.local_uri).toMatch(/^file:/);
});

it("many edits to one row are sent once", async () => {
    await store.saveFile(file("f1", "One"));
    await store.saveFile(file("f1", "Two"));
    await sync(store, server);
    expect(server.calls.filter((call) => call === "saveFile")).toHaveLength(1);
    expect(server.files.get("f1")?.title).toBe("Two");
});

it("an edit made during an upload is not lost, and does not conflict with itself", async () => {
    await store.saveFile(file("f1"));
    await sync(store, server);
    await store.saveCheck(check("ok", "first"));
    server.during = () => store.saveCheck(check("problem", "second"));
    await sync(store, server);
    expect(store.check("f1", "occupants")?.note).toBe("second");
    expect(store.outbox().size).toBe(1);
    await sync(store, server);
    expect(server.checks.get("occupants")).toMatchObject({ status: "problem", note: "second", version: 2 });
    expect(store.check("f1", "occupants")?.conflict).toBeUndefined();
});

describe("two devices change the same check", () => {
    beforeEach(async () => {
        await store.saveFile(file("f1"));
        await sync(store, server);
        await store.saveCheck(check("ok", "this phone"));
        server.checks.set("occupants", { ...check("problem", "other phone"), version: 1 });
        await sync(store, server);
    });

    it("keeps both answers until the user picks", async () => {
        expect(store.check("f1", "occupants")).toMatchObject({ note: "this phone", conflict: { note: "other phone" } });
        await sync(store, server);
        expect(store.check("f1", "occupants")?.conflict?.note).toBe("other phone");
        expect(server.checks.get("occupants")?.note).toBe("other phone");
    });
    it("can keep this phone's answer", async () => {
        await store.resolveConflict("f1", "occupants", "mine");
        await sync(store, server);
        expect(server.checks.get("occupants")).toMatchObject({ note: "this phone", version: 2 });
        expect(store.check("f1", "occupants")?.conflict).toBeUndefined();
    });
    it("can keep the other answer", async () => {
        await store.resolveConflict("f1", "occupants", "theirs");
        await sync(store, server);
        expect(store.check("f1", "occupants")).toMatchObject({ status: "problem", note: "other phone" });
        expect(store.outbox().size).toBe(0);
    });
});

it("a refused change is kept, reported, and can be retried", async () => {
    await store.saveCheck(check("ok"));
    expect(await sync(store, server)).toBe("some_failed");
    expect(store.check("f1", "occupants")?.status).toBe("ok");
    await store.saveFile(file("f1"));
    await store.retryFailed();
    expect(await sync(store, server)).toBe("done");
    expect(server.checks.size).toBe(1);
});

it("deleting a file removes its parts here and its photos on the server, and it does not come back", async () => {
    await store.saveFile(file("f1"));
    await store.saveDocument(photo("p1"));
    await sync(store, server);
    server.online = false;
    await store.removeFile("f1");
    expect(store.documents("f1")).toEqual([]);
    server.online = true;
    await sync(store, server);
    expect(server.removedPaths).toEqual(["u/f1/p1.jpg"]);
    expect(store.files()).toEqual([]);
});

it("brings in changes from another device and drops what was deleted there", async () => {
    server.files.set("f2", file("f2", "From the other phone"));
    await sync(store, server);
    expect(store.files()).toHaveLength(1);
    server.files.clear();
    await sync(store, server);
    expect(store.files()).toEqual([]);
});

it("knows the difference between no land files and files that have not arrived yet", async () => {
    server.online = false;
    await sync(store, server);
    expect(store.meta(DOWNLOADED)).toBeUndefined();
    server.online = true;
    await sync(store, server);
    expect(store.files()).toHaveLength(0);
    expect((await LandStore.open(disk)).meta(DOWNLOADED)).toBe(true);
    await store.clear();
    expect(store.meta(DOWNLOADED)).toBeUndefined();
});

it("keeps memory unchanged when the disk write fails", async () => {
    const broken = await LandStore.open({ all: async () => [], write: async () => { throw new Error("disk full"); } });
    await expect(broken.saveFile(file("f1"))).rejects.toThrow("disk full");
    expect(broken.files()).toEqual([]);
});

it("gives screens a new view after every change, so they redraw", async () => {
    const before = store.view;
    await store.saveFile(file("f1"));
    expect(store.view).not.toBe(before);
    expect(store.view.files()).toHaveLength(1);
});

it("keeps typed text on the phone only, and removes it with the land file", async () => {
    await store.saveFile(file("f1"));
    await store.setMeta(`${DRAFT}f1:occupants`, { base: "0", value: { note: "Asked the neighbour" } });
    await store.setMeta(`${DRAFT}f2:occupants`, { base: "0", value: { note: "Other land" } });
    expect([...store.outbox().keys()]).toEqual(["file:f1"]);

    const again = await LandStore.open(disk);
    expect(again.meta(`${DRAFT}f1:occupants`)).toEqual({ base: "0", value: { note: "Asked the neighbour" } });

    await store.removeFile("f1");
    expect(store.meta(`${DRAFT}f1:occupants`)).toBeUndefined();
    expect(store.meta(`${DRAFT}f2:occupants`)).toBeDefined();
});
