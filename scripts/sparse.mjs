import { execFileSync } from "node:child_process";
import { closeSync, ftruncateSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createHash } from "node:crypto";

const key = (path, blob) => createHash("sha256").update(`${blob}:${path}`).digest("hex");
const index = ".riebeckite/unused.json";
const mode = process.argv[2];
const plan = "content/.git/skip.json";
if (mode === "prepare") {
  const skip = JSON.parse(readFileSync(plan));
  if (skip.length) {
    execFileSync("git", ["-C", "content", "update-index", "--skip-worktree", "-z", "--stdin"], {
      input: skip.map(([path]) => `${path}\0`).join("")
    });
    for (const [path, size] of skip) {
      const file = `content/${path}`;
      mkdirSync(dirname(file), { recursive: true });
      const fd = openSync(file, "wx", 0);
      ftruncateSync(fd, size);
      closeSync(fd);
    }
  }
  process.exit(0);
}
if (mode === "save" || mode === "verify") {
  const state = JSON.parse(readFileSync(".riebeckite/build/content-state.json"));
  const skip = JSON.parse(readFileSync(plan));
  if (mode === "verify") {
    for (const [path, size, blob] of skip) {
      const entry = state.entries[path];
      if (entry?.buildBlob !== blob || JSON.parse(entry.metadataFingerprint).size !== size || !/^sha256:[0-9a-f]{64}$/.test(entry.fingerprint)) process.exit(1);
    }
    process.exit(0);
  }
  const used = new Set(JSON.parse(readFileSync(`${process.env.RUNNER_TEMP}/reads`)));
  if (!used.size || skip.some(([path]) => used.has(path))) process.exit(1);
  const unused = {};
  for (const [path, entry] of Object.entries(state.entries)) {
    if (entry.buildBlob && !used.has(path) && /^sha256:[0-9a-f]{64}$/.test(entry.fingerprint)) {
      unused[key(path, entry.buildBlob)] = JSON.parse(entry.metadataFingerprint).size;
    }
  }
  console.log("Unused:", Object.keys(unused).length);
  writeFileSync(index, JSON.stringify(unused));
  process.exit(0);
}

const git = (...args) => execFileSync("git", ["-C", "content", ...args], {encoding:"utf8", maxBuffer: 8388608});
const tree = git("ls-tree", "-rz", "HEAD").split("\0").filter(Boolean);
const unused = JSON.parse(readFileSync(index));
const skip = [];
const fetch = new Set();
let bytes = 0;
for (const line of tree) {
  const match = /^(100644|100755) blob ([0-9a-f]{40})\t(.+)$/s.exec(line);
  if (!match || match[3].split("/").includes(".gitattributes")) throw new Error("Full checkout required");
  const [, mode, blob, path] = match;
  if (mode === "100644") {
    const size = unused[key(path, blob)];
    if (Number.isSafeInteger(size) && size >= 65536 && size < 1073741824) {
      skip.push([path, size, blob]);
      bytes += size;
      continue;
    }
  }
  fetch.add(blob);
}
console.log("Reused asset candidates:", skip.length, bytes);
writeFileSync(plan, JSON.stringify(skip));
writeFileSync("content/.git/fetch", [...fetch].join("\n") + "\n");
