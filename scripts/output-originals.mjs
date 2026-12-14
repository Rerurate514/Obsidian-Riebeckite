import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";

const read = path => JSON.parse(readFileSync(path));
const dir = ".riebeckite/ssg-output-cache";
const trim = process.argv[2] === "trim";
const state = read(".riebeckite/build/content-state.json");
const skipped = new Set(read("content/.git/skip.json").map(([path]) => path));
const originals = new Map();
const files = execFileSync("git", ["-C", "content", "ls-files", "-s", "-z"], {encoding:"utf8", maxBuffer:8388608});
for (const file of files.split("\0")) {
  const match = /^100(?:644|755) ([a-f0-9]{40}) 0\t(.+)$/s.exec(file);
  if (!match || skipped.has(match[2])) continue;
  const entry = state.entries[match[2]];
  if (entry?.buildBlob === match[1]) originals.set(entry.fingerprint, match[2]);
}
let bytes = 0;
for (const {cachePath, checksum, size} of Object.values(read(`${dir}.json`).outputs)) {
  const source = originals.get(`sha256:${checksum}`);
  if (!source || !/^[0-9a-f]{64}$/.test(cachePath)) continue;
  const target = `${dir}.entries/${cachePath}`;
  if (trim) {
    if (!existsSync(target)) continue;
    unlinkSync(target);
  } else {
    if (existsSync(target)) continue;
    const data = readFileSync(`content/${source}`);
    if (createHash("sha256").update(data).digest("hex") !== checksum) continue;
    writeFileSync(target, data, {flag:"wx"});
  }
  bytes += size;
}
console.log(trim ? "Excluded original bytes:" : "Restored original bytes:", bytes);
