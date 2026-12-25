// Exports the Android bundle. `expo export` can exit 0 without writing a bundle,
// or hang when a style is invalid, so this has a time limit and passes only if
// a non-empty .hbc (compiled JavaScript) file exists.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const TIMEOUT_MINUTES = Number(process.env.BUNDLE_TIMEOUT_MINUTES ?? 8);
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "landtracker-bundle-"));

// --clear: an old cache must not hide a broken build.
const { status, error } = spawnSync(
    process.execPath,
    [require.resolve("expo/bin/cli"), "export", "--platform", "android", "--clear", "--output-dir", outDir],
    { cwd: path.join(__dirname, ".."), stdio: "inherit", timeout: TIMEOUT_MINUTES * 60_000 },
);
const bundles = fs
    .readdirSync(outDir, { recursive: true })
    .filter((file) => file.endsWith(".hbc"))
    .map((file) => ({ file, size: fs.statSync(path.join(outDir, file)).size }))
    .filter(({ size }) => size > 0);
fs.rmSync(outDir, { recursive: true, force: true });

if (status !== 0 || bundles.length === 0) {
    const reason = error ? error.message : `export exit code ${status}`;
    console.error(`check:bundle FAILED: ${reason}, .hbc files found: ${bundles.length}.`);
    process.exit(1);
}
for (const { file, size } of bundles) {
    console.log(`check:bundle passed: ${file} (${(size / 1e6).toFixed(2)} MB)`);
}
