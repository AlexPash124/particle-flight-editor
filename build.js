// Збирає автономний index.html редактора Particle Flight.
// Вбудовує PIXI (з node_modules), рушій польоту з src/vfx/particle-flight,
// default-config.json і fire.png, щоб сторінка відкривалась подвійним кліком без сервера та інтернету.
//
//   node tools/particle-flight-editor/build.js              (редактор лежить у tools/ всередині гри)
//   node build.js F:/BOSS/games/redhot17                    (редактор окремо — шлях до гри аргументом)
//
// Запускайте після кожної зміни рушія, щоб редактор показував той самий політ, що й гра.
const fs = require("fs");
const path = require("path");

const root = path.resolve(process.argv[2] || path.resolve(__dirname, "../.."));
// рушій лежав у src/vfx, у redhot17 — у src/utils
const vfxDir = ["src/utils/particle-flight", "src/vfx/particle-flight"].map((p) => path.join(root, p)).find((p) => fs.existsSync(path.join(p, "flight.js")));
if (!vfxDir) throw new Error("Не знайдено рушій particle-flight у " + root + " (src/utils або src/vfx)");
const read = (p) => fs.readFileSync(p, "utf8");

// ES-модулі рушія → один скрипт без import/export
const stripModule = (src) => src.replace(/^import .*$/gm, "").replace(/^export (?=(const|let|function|class|async)\b)/gm, "");
const engineSrc = ["flight.js", "impact.js", "engine.js"].map((f) => `// ---- ${f}\n${stripModule(read(path.join(vfxDir, f)))}`).join("\n");
const engine = `window.FlightEngine = (() => {
${engineSrc}
const validate = (config) => resolveShot(config, { from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, target: null });
return { createParticle, validate };
})();`;

const pixiPath = path.join(root, "node_modules/pixi.js/dist/pixi.min.js");
if (!fs.existsSync(pixiPath)) throw new Error("Не знайдено " + pixiPath + " — виконайте npm install");
const pixi = read(pixiPath).replace(/\/\/# sourceMappingURL=.*$/m, "");

const defaultConfig = JSON.parse(read(path.join(vfxDir, "default-config.json")));
const atlasPath = path.join(root, "src/assets/img/jackpot/fire.png");
const atlas = "data:image/png;base64," + fs.readFileSync(atlasPath).toString("base64");

// </script> всередині вбудованого коду закрив би тег раніше часу
const safeScript = (s) => s.replace(/<\/script/gi, "<\\/script");

const replacements = {
    "/*__PIXI__*/": safeScript(pixi),
    "/*__ENGINE__*/": safeScript(engine),
    "/*__DEFAULT_CONFIG__*/null": JSON.stringify(defaultConfig),
    "/*__DEFAULT_ATLAS__*/": atlas,
};

let html = read(path.join(__dirname, "editor.html"));
for (const [marker, value] of Object.entries(replacements)) {
    if (!html.includes(marker)) throw new Error("У шаблоні немає маркера " + marker);
    html = html.split(marker).join(value);
}

const out = path.join(__dirname, "index.html");
fs.writeFileSync(out, html);
console.log(`Particle Flight editor → ${path.relative(root, out)} (${(html.length / 1024).toFixed(0)} KB)`);
