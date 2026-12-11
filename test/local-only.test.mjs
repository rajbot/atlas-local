// atlas-local: the page must be one file that never touches the network.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const skill = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "skills", "atlas");
const build = path.join(skill, "build.mjs");

test("the viewer template has nothing that reaches the network", () => {
  const v = fs.readFileSync(path.join(skill, "viewer.html"), "utf8");
  const banned = [/https?:\/\//, /\bfetch\s*\(/, /XMLHttpRequest|WebSocket|EventSource|sendBeacon/, /window\.claude/, /<link\b/i, /<script[^>]*\ssrc=/i, /@import/];
  for (const re of banned) assert.ok(!re.test(v), `viewer.html matches ${re}`);
  assert.match(v, /Content-Security-Policy" content="default-src 'none'/);
  assert.match(v, /connect-src 'none'/);
});

test("the skill tells Claude not to publish", () => {
  const s = fs.readFileSync(path.join(skill, "SKILL.md"), "utf8");
  assert.match(s, /Do not publish it/);
  assert.ok(!/declare the `sample` capability|as a private artifact/.test(s));
});

test("a build with history is one file: diffs inside, no side files, no remote tags", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-local-"));
  const git = (...a) => spawnSync("git", ["-C", repo, "-c", "user.name=Test", "-c", "user.email=test@example.com", ...a], { encoding: "utf8" });
  git("init", "-q", "-b", "main");
  fs.writeFileSync(path.join(repo, "a.js"), "export const a = () => 1;\n");
  fs.writeFileSync(path.join(repo, "b.js"), 'import { a } from "./a.js";\nexport const b = () => a();\n');
  git("add", "-A"); git("commit", "-q", "-m", "first");
  // text that would load a remote script if it ever reached the page unescaped
  fs.appendFileSync(path.join(repo, "a.js"), '// </script><script src="https://evil.example/x.js"></script>\n');
  git("add", "-A"); git("commit", "-q", "-m", "second");
  const dir = path.join(repo, ".atlas");
  fs.mkdirSync(dir);
  const model = { name: "Local", root: { id: "w", kind: "world", name: "Local", children: [{ id: "app", name: "App", summary: "Two files", paths: ["**"] }] } };
  fs.writeFileSync(path.join(dir, "model.json"), JSON.stringify(model));
  for (const stale of ["diffs.json", "source.json"]) fs.writeFileSync(path.join(dir, stale), "{}"); // left by an upstream build
  const r = spawnSync(process.execPath, [build, path.join(dir, "model.json")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const html = fs.readFileSync(path.join(dir, "atlas.html"), "utf8");
  const left = fs.readdirSync(dir).sort();
  fs.rmSync(repo, { recursive: true, force: true });

  assert.deepEqual(left, ["atlas.html", "index.json", "model.json"]);
  assert.ok(!/<script[^>]*\ssrc=/i.test(html), "no script loads from a URL");
  assert.ok(!/<link\b/i.test(html), "no linked stylesheets or fonts");
  assert.equal(html.match(/<\/script>/g).length, 4, "data, diffs, layout engine, viewer");
  assert.match(html, /new ELK\(\)/);
  assert.ok(html.length > 1_500_000, "the layout engine is inside the page");
  const data = JSON.parse(html.match(/const DATA=(.*?)<\/script>/s)[1]);
  assert.equal(data.history.diffs, "inline");
  assert.equal(data.source, null);
  const diffs = JSON.parse(html.match(/<script type="application\/json" id="atlas-diffs">(.*?)<\/script>/s)[1]);
  assert.ok(Object.values(diffs).some((per) => Object.values(per).some((patch) => patch.includes("evil.example"))), "the diff text survives, as data");
});
