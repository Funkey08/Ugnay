#!/usr/bin/env node
// Starts the Firebase Local Emulator Suite for the demo-ugnay project.
// Usage:
//   node scripts/emulators.mjs              start, importing ./emulator-data if it exists, exporting on exit
//   node scripts/emulators.mjs --fresh      start with empty data (nothing imported or exported)
//   node scripts/emulators.mjs --exec "<command>" [--only firestore]
//                                           start, run the command, then shut down (used by tests)
// firebase-tools runs through npx, so it is cached outside the repository instead of in node_modules.
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FIREBASE_TOOLS = "firebase-tools@15.37.0";
const PROJECT = "demo-ugnay";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "emulator-data");
const args = process.argv.slice(2);

const fresh = args.includes("--fresh");
const execIdx = args.indexOf("--exec");
const onlyIdx = args.indexOf("--only");
const execCmd = execIdx >= 0 ? args[execIdx + 1] : null;
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

const fbArgs = ["-y", FIREBASE_TOOLS];
if (execCmd) {
  fbArgs.push("emulators:exec", execCmd);
} else {
  fbArgs.push("emulators:start");
}
fbArgs.push("--project", PROJECT);
if (only) fbArgs.push("--only", only);
if (!fresh && !execCmd) {
  if (existsSync(join(dataDir, "firebase-export-metadata.json"))) fbArgs.push("--import", dataDir);
  fbArgs.push("--export-on-exit", dataDir);
}

const quoted = fbArgs.map((a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a));
console.log(`> npx ${quoted.join(" ")}`);
const child = spawn("npx", quoted, { cwd: root, stdio: "inherit", shell: true });
child.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
