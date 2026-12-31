import { readdirSync } from "node:fs";
import path from "node:path";

import { accountPages, openPages, signedOutPages } from "@/constants/routes";

const app = path.join(__dirname, "../app");
/** The pages of the outer stack. The five main pages are one of them. */
const pages = readdirSync(app, { recursive: true, encoding: "utf8" })
    .map((file) => file.replace(/\\/g, "/"))
    .filter((file) => file.endsWith(".tsx") && !file.includes("_layout"))
    .map((file) => (file.startsWith("(tabs)/") ? "(tabs)" : file.replace(/\.tsx$/, "")));

it("every page says whether it needs an account", () => {
    expect([...accountPages, ...signedOutPages, ...openPages].sort()).toEqual([...new Set(pages)].sort());
});

it("only the sample, the pages behind a sent link, the store pages and the way in are open without an account", () => {
    expect([...signedOutPages, ...openPages].sort()).toEqual(["+not-found", "agree", "delete-account", "land", "privacy", "r", "sample", "sign-in", "visit", "welcome"]);
});
