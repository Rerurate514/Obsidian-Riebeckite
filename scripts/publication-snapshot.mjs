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

patch("core/dist/index.js", [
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
