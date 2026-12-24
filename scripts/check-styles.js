// Compiles global.css with Tailwind on its own, so that an invalid class gives a clear error.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "landtracker-styles-"));
const outFile = path.join(outDir, "global.css");

const { status } = spawnSync(
    process.execPath,
    [require.resolve("tailwindcss/lib/cli.js"), "-i", "global.css", "-o", outFile],
    { cwd: path.join(__dirname, ".."), stdio: "inherit" },
);
const compiled = status === 0 && fs.existsSync(outFile) && fs.statSync(outFile).size > 0;
fs.rmSync(outDir, { recursive: true, force: true });

if (!compiled) {
    console.error("check:styles FAILED: global.css did not compile.");
    process.exit(1);
}
console.log("check:styles passed.");
