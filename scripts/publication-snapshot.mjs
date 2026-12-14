import { readFileSync, writeFileSync } from "node:fs";

function patch(file, edits) {
  const path = `node_modules/@riebeckite/${file}`;
  let code = readFileSync(path, "utf8");
  for (const [before, after] of edits) {
    if (code.split(before).length !== 2) throw new Error(`Unexpected ${file}`);
    code = code.replace(before, () => after);
  }
  writeFileSync(path, code);
}

patch("node/dist/index.js", [
  ["  async read(entry) {\n    const filePath = this.resolveFilePath(entry.path);", `  async read(entry) {
    const filePath = this.resolveFilePath(entry.path);
    if (process.env.BUILD_PUBLICATION_SNAPSHOT) readPaths.add(entry.path);`],
]);
const nodeFile = "node_modules/@riebeckite/node/dist/index.js";
writeFileSync(nodeFile, readFileSync(nodeFile, "utf8") + `
import { writeFileSync as saveReads } from "node:fs";
const readPaths = new Set();
if (process.env.BUILD_PUBLICATION_SNAPSHOT) {
  process.on("exit", () => saveReads(process.env.RUNNER_TEMP + "/reads", JSON.stringify([...readPaths])));
}
`);

patch("core/dist/index.js", [
  ["  const dependentsByDependency = buildDependentsByDependency(", `  if (!changedPaths.length) return { direct, dependent };
  const dependentsByDependency = buildDependentsByDependency(`],
  ["  const outputChangeSet = await m.outputResolver.resolve({", `  const outputChangeSet = plan.reusableOutputs && !plan.fullRegenerationReasons.length && m.outputChangeSet?.affectedOutputCount === 0 && !m.outputChangeSet.fullRegenerationRequired
    ? m.outputChangeSet
    : await m.outputResolver.resolve({`],
  ["  await m.pluginRuntime.runAssetTransforms(manifest);", `  m.pluginRuntime.publicImages = new Map();
  await m.pluginRuntime.runAssetTransforms(manifest);`],
  ["    return typeof content === \"string\" ? null : content;", `    if (typeof content === "string") return null;
    m.publicImages?.set(path6, content);
    return content;`],
  ["    if (entry) m.pluginRuntime.emitCoreAsset(path6, await m.source.read(entry));\n  }", `    if (entry) m.pluginRuntime.emitCoreAsset(path6, m.pluginRuntime.publicImages?.get(path6) ?? await m.source.read(entry));
  }
  delete m.pluginRuntime.publicImages;`],
  ["function matchGlob(pattern, value) {\n  return globToRegExp(pattern).test(value);", `const compiledPatterns = new Map();
function matchGlob(pattern, value) {
  if (!compiledPatterns.has(pattern)) compiledPatterns.set(pattern, globToRegExp(pattern));
  return compiledPatterns.get(pattern).test(value);`],
  ["function htmlToPlainText(html) {\n  return decodeHTMLStrict(stripHtml(html)).replace(/\\s+/g, \" \").trim();", `const plainTextCache = new Map();
function htmlToPlainText(html) {
  if (plainTextCache.has(html)) return plainTextCache.get(html);
  const text = decodeHTMLStrict(stripHtml(html)).replace(/\\s+/g, " ").trim();
  if (html.length >= 256) plainTextCache.set(html, text);
  return text;`],
  ["    await saveContentBuildState(m.dependencies.buildStatePath, state2);", `    if (process.env.BUILD_PUBLICATION_SNAPSHOT && state2.provenance) {
      m.pendingState = state2;
      return;
    }
    await saveContentBuildState(m.dependencies.buildStatePath, state2);`],
  ["    const state2 = await loadContentBuildState(m.dependencies.buildStatePath);", `    const state2 = m.pendingState ?? await loadContentBuildState(m.dependencies.buildStatePath);
    delete m.pendingState;`],
  [
    "async function fingerprintContentEntry(entry, read, includeMetadata, previousEntry, isContentPath) {",
    `import { execFileSync as gitExec } from "node:child_process";
let assetBlobs;
let reusedBytes = 0;
async function fingerprintContentEntry(entry, read, includeMetadata, previousEntry, isContentPath) {
  if (!includeMetadata && process.env.BUILD_PUBLICATION_SNAPSHOT && (isContentPath(entry.path) || entry.metadata?.size >= 65536)) {
    if (!assetBlobs) {
      assetBlobs = new Map();
      const git = (...args) => gitExec("git", ["-C", "content", ...args], { encoding: "utf8", maxBuffer: 8388608 });
      let files = [];
      try {
        git("diff-files", "--quiet");
        files = git("ls-files", "--stage", "-z").split("\\0");
      } catch {
        console.warn("Git asset metadata unavailable; hashing files directly.");
      }
      if (!files.some(file => file.endsWith("/.gitattributes") || file.endsWith("\\t.gitattributes"))) {
        for (const file of files) {
          const match = /^100(?:644|755) ([a-f0-9]{40}) 0\\t(.+)$/s.exec(file);
          if (match) assetBlobs.set(match[2], match[1]);
        }
      }
    }
    const blob = assetBlobs.get(entry.path);
    const field = isContentPath(entry.path) ? "noteBlob" : "buildBlob";
    entry[field] = blob;
    if (blob && previousEntry?.[field] === blob && /^sha256:[0-9a-f]{64}$/.test(previousEntry.fingerprint)) {
      reusedBytes += entry.metadata.size;
      return previousEntry.fingerprint;
    }
    previousEntry = undefined;
  }`
  ],
  ["          metadataFingerprint: fingerprintContentMetadata(entry),", "          buildBlob: entry.buildBlob, noteBlob: entry.noteBlob,\n          metadataFingerprint: fingerprintContentMetadata(entry),"],
  ["  await m.pluginRuntime.runGeneratedOutputPlans(manifest);", `  m.pluginRuntime.buildHashes = new Map(plan.currentEntries
    .filter(({ fingerprint }) => /^sha256:[0-9a-f]{64}$/.test(fingerprint))
    .map(({ entry, fingerprint }) => [entry.path, fingerprint]));
  try {
    await m.pluginRuntime.runGeneratedOutputPlans(manifest);
  } finally {
    delete m.pluginRuntime.buildHashes;
  }`],
  ["fingerprintContent2(await source.read(entry))", "m.buildHashes?.get(entry.path) ?? fingerprintContent2(await source.read(entry))"],
  ["  const changeSet = await m.dependencies.observability.tracer.span(", `  console.log("Reused asset bytes:", reusedBytes, "indexed:", assetBlobs?.size, "mapped:", currentEntries.filter(item => item.entry.buildBlob).length);
  const changeSet = await m.dependencies.observability.tracer.span(`],
  ["for (const slug of changed) {", "for (const slug of [...changed]) {"],
  [
  "    return manifest;\n  });\n}\n\n",
  `    if (process.env.BUILD_PUBLICATION_SNAPSHOT) {
      const snapshot = {
        entries: publicationEntriesFromManifest(manifest),
        redirects: publicationRedirectsFromManifest(manifest),
        outputs: publicationOutputsFromManifest(manifest)
      };
      (await import("node:fs")).writeFileSync(process.env.BUILD_PUBLICATION_SNAPSHOT, JSON.stringify(snapshot), {flag:"wx", mode:0o600});
    }
    return manifest;
  });
}

`
]]);

const read = `JSON.parse((await import("node:fs")).readFileSync(process.env.PUBLICATION_SNAPSHOT, "utf8"))`;
patch("cli/dist/chunks/chunk-GBKLLD5Q.js", [
  ["let c=t.full?void 0:await l.getOutputChangeSet({incremental:!0})", "let c"],
  ["if(!t.full){let A=", "if(c){let A="],
  ["u?null:await l.build({incremental:!t.full})", "null"],
  ["!t.full&&r!==null&&await k(", "!t.full&&await k("],
  ["let f=await T(e);", `let f=await T(e);r=${read};`],
  ["U(_(r),E(r),q(r))", "U(r.entries,r.redirects,r.outputs)"],
]);
patch("cli/dist/chunks/chunk-CLW2232D.js", [
  ["o=await S(e,n)", `o=${read}`],
  ["entries:W(o),redirects:L(o),outputs:H(o)", "entries:o.entries,redirects:o.redirects,outputs:o.outputs"],
]);
