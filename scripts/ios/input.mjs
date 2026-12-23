// Types in the side question box and measures the box against the keyboard.
import { execFileSync } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const { UDID, OUT } = process.env;
const ad = (...args) => {
  try { return execFileSync("agent-device", [args[0], "--session", "mira", ...args.slice(1)], { encoding: "utf8", maxBuffer: 1 << 27, timeout: 180_000 }); }
  catch (error) { appendFileSync(`${OUT}/errors.txt`, `${args.join(" ")}\n${error.stdout}${error.stderr}\n`); return ""; }
};
const rows = [];
let count = 0;
async function look(name) {
  await sleep(1200);
  const file = `${OUT}/${String(++count).padStart(2, "0")}-${name}`;
  execFileSync("xcrun", ["simctl", "io", UDID, "screenshot", `${file}.png`], { stdio: "ignore" });
  const raw = ad("snapshot", "--raw", "--json");
  writeFileSync(`${file}.json`, raw);
  let nodes = [];
  try { nodes = JSON.parse(raw).data.nodes; } catch {}
  const box = nodes.find(node => node.identifier === "mira-btw-input" && node.rect)?.rect;
  const keys = nodes.filter(node => node.type === "Keyboard" && node.rect).map(node => node.rect.y);
  const top = keys.length ? Math.min(...keys) : null;
  const row = { name, y: box?.y, height: box?.height, keyboard: top, room: box && top !== null ? Math.round(top - box.y - box.height) : null };
  rows.push(row);
  console.log(JSON.stringify(row));
  return nodes;
}

ad("open", "sh.paseo", "--platform", "ios", "--udid", UDID);
await sleep(8000);
await look("start");
ad("press", 'label="Open menu"');
let nodes = await look("menu");
if (!nodes.some(node => node.identifier === "mira-btw-input")) {
  // A new install keeps Paseo's own list until the user picks Mira.
  ad("press", 'id="sidebar-more"');
  const more = await look("more");
  if (more.some(node => node.label === "Switch to Mira")) ad("press", 'label="Switch to Mira"');
  else {
    ad("open", "sh.paseo", "--relaunch");
    await sleep(6000);
    ad("press", 'label="Open menu"');
    await look("relaunch");
    ad("press", 'id="sidebar-settings"');
    const settings = await look("settings");
    const plugins = settings.find(node => /^Plugins/.test(node.label ?? ""));
    if (plugins) { ad("press", `label="${plugins.label}"`); await look("plugins"); }
  }
  nodes = await look("mira");
}
if (!nodes.some(node => node.identifier === "mira-btw-input")) { console.error("The box was not found."); process.exit(1); }
writeFileSync(`${OUT}/ids.txt`, nodes.map(n => [n.type, n.identifier, n.label, JSON.stringify(n.rect)].join(" | ")).join("\n"));
ad("press", 'id="mira-btw-input"');
await look("focus");
for (const [name, text] of [["first-letter", "가"], ["one-line", "나다 라마"], ["two-lines", " 오늘 회의 내용을 짧게 정리해 줘"], ["three-lines", " 그리고 내일 할 일도 순서대로 적어 줘"], ["five-lines", " 마지막으로 빠진 내용이 있는지 확인하고 있으면 따로 표시해서 알려 줘"], ["seven-lines", " 표로 만들지 말고 짧은 문장으로만 써 줘 그리고 끝에 한 줄로 요약해 줘"]]) {
  ad("type", text);
  await look(name);
}
writeFileSync(`${OUT}/result.json`, JSON.stringify(rows, null, 1));
