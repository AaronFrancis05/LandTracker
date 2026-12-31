import { readdirSync } from "node:fs";
import path from "node:path";

import { accountPages, openPages, signedOutPages } from "@/constants/routes";
import { en } from "@/i18n/en";
import { pageForLink, REFUSED, webLink } from "@/lib/report/link";

const app = path.join(__dirname, "../app");
/** The pages of the outer stack. The five main pages are one of them. */
const pages = readdirSync(app, { recursive: true, encoding: "utf8" })
    .map((file) => file.replace(/\\/g, "/"))
    .filter((file) => file.endsWith(".tsx") && !file.includes("_layout"))
    .map((file) => (file.startsWith("(tabs)/") ? "(tabs)" : file.replace(/\.tsx$/, "")));

it("every page says whether it needs an account", () => {
    expect([...accountPages, ...signedOutPages, ...openPages].sort()).toEqual([...new Set(pages)].sort());
});

it("only the sample, the store pages and the way in are open without an account", () => {
    expect([...signedOutPages, ...openPages].sort()).toEqual(["+not-found", "delete-account", "privacy", "sample", "sign-in", "welcome"]);
});

describe("a link that somebody sent", () => {
    const token = "a".repeat(48);
    it("opens its page in the app, from the web address and from the app's own", () => {
        for (const start of ["https://ttaka.vercel.app/", "ttaka://", "ttaka:///", "exp://127.0.0.1:8081/--/", "/"]) {
            expect(pageForLink(`${start}visit#${token}`)).toEqual({ pathname: "/visit", params: { link: token } });
        }
        expect(pageForLink(`ttaka://agree#${token}`)).toEqual({ pathname: "/agree", params: { link: token } });
        expect(pageForLink(`ttaka://r#${token}`)).toEqual({ pathname: "/r", params: { link: token } });
        expect(pageForLink("ttaka://land#22222222-2222-4222-8222-222222222222")).toEqual({ pathname: "/listing/[id]", params: { id: "22222222-2222-4222-8222-222222222222" } });
    });
    it("is what the app itself sends", () => {
        process.env.EXPO_PUBLIC_WEB_URL = "https://ttaka.test/";
        expect(pageForLink(webLink("visit", token) ?? "")).toEqual({ pathname: "/visit", params: { link: token } });
    });
    it("never opens another page", () => {
        for (const address of ["ttaka://settings", "ttaka://visit", "ttaka://visit#", "ttaka://visit#../settings", `ttaka://profile/id#${token}`, `ttaka://x-visit#${token}`, "com.googleusercontent.apps.1:/oauth2redirect"]) expect(pageForLink(address)).toBeNull();
    });
    it("has words for everything the database can say", () => {
        for (const why of ["gone", ...REFUSED] as const) expect(en[`link.${why}Body`]).toBeTruthy();
    });
});
