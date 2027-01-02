const { withAppBuildGradle } = require("expo/config-plugins");

/** Windows stops a build when a path is too long. This lets CMake shorten long names. `expo prebuild --clean` makes the `android` folder afresh, so the line has to come from here. */
const LINE = 'externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=250" } }';

module.exports = (config) =>
    withAppBuildGradle(config, (next) => {
        const text = next.modResults.contents;
        if (text.includes(LINE)) return next;
        if (!/defaultConfig \{\r?\n/.test(text)) throw new Error("with-short-paths: defaultConfig is missing");
        next.modResults.contents = text.replace(/(defaultConfig \{\r?\n)/, `$1        ${LINE}\n`);
        return next;
    });
