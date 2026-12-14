import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const git = (...args) => execFileSync("git", ["-C", "content", ...args], {encoding:"utf8", maxBuffer: 8388608});
const tree = git("ls-tree", "-rz", "HEAD").split("\0").filter(Boolean);
const state = JSON.parse(readFileSync(".riebeckite/build/content-state.json"));
const needed = new Set(state.manifestEntries.flatMap(entry => entry.assets.flatMap(asset => [asset.path, asset.sourcePath])));
const skip = [];
const fetch = new Set();
let bytes = 0;
for (const line of tree) {
  const match = /^(100644|100755) blob ([0-9a-f]{40})\t(.+)$/s.exec(line);
  if (!match || match[3].split("/").includes(".gitattributes")) throw new Error("Full checkout required");
  const [, mode, blob, path] = match;
  const entry = state.entries[path];
  if (mode === "100644" && entry?.buildBlob === blob && !needed.has(path) && /^sha256:[0-9a-f]{64}$/.test(entry.fingerprint)) {
    const size = JSON.parse(entry.metadataFingerprint).size;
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
