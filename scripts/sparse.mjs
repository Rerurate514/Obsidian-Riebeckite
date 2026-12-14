import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const key = (path, blob) => createHash("sha256").update(`${blob}:${path}`).digest("hex");
const index = ".riebeckite/unused.json";
if (process.argv[2] === "save") {
  const used = new Set(readFileSync(`${process.env.RUNNER_TEMP}/reads`, "utf8").trim().split("\n").map(JSON.parse));
  const state = JSON.parse(readFileSync(".riebeckite/build/content-state.json"));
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
      skip.push([path, size]);
      bytes += size;
      continue;
    }
  }
  fetch.add(blob);
}
console.log("Reused asset candidates:", skip.length, bytes);
writeFileSync("content/.git/skip.json", JSON.stringify(skip));
writeFileSync("content/.git/fetch", [...fetch].join("\n") + "\n");
