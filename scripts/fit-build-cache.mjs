import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";

const path = ".riebeckite/build/content-state.json";
const limit = 64 * 1024 * 1024;

if (existsSync(path) && statSync(path).size > limit) {
  let state;
  try {
    state = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    console.warn("Unreadable build cache; falling back to a full build.");
  }
  const history = state?.provenanceHistory;
  if (Array.isArray(history) && history.length <= 10) {
    const count = history.length;
    while (history.length > 1) {
      history.shift();
      const data = JSON.stringify(state);
      const size = Buffer.byteLength(data);
      if (size > limit) continue;
      writeFileSync(`${path}.tmp`, data);
      renameSync(`${path}.tmp`, path);
      console.log(`Trimmed ${count - history.length} old build records; state: ${size} bytes`);
      break;
    }
  }
}
