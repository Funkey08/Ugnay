// Shared helpers for the end-to-end tests: emulator access and running the Python pipeline.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const E2E_PROJECT = "demo-ugnay-e2e";
export const REVIEWER = { email: "reviewer@ugnay.test", password: "ugnay-demo-123" };
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

function dotenv(): Record<string, string> {
  const p = join(ROOT, ".env");
  if (!existsSync(p)) return {};
  const out: Record<string, string> = {};
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const env = { ...dotenv(), ...process.env } as Record<string, string>;
export const FIRESTORE_HOST = env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
export const AUTH_HOST = env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";

/** The Python that has the pipeline installed: UGNAY_PYTHON in the environment or .env, else "python". */
export function python(): string {
  return env.UGNAY_PYTHON || "python";
}

/** Run `python -m ugnay <args>` against the e2e project (or another project, for auth accounts). */
export function ugnay(...args: string[]): string {
  return ugnayIn(E2E_PROJECT, ...args);
}

export function ugnayIn(project: string, ...args: string[]): string {
  return execFileSync(python(), ["-m", "ugnay", ...args], {
    cwd: ROOT,
    encoding: "utf8",
    env: {
      ...env,
      UGNAY_PROJECT_ID: project,
      FIRESTORE_EMULATOR_HOST: FIRESTORE_HOST,
      FIREBASE_AUTH_EMULATOR_HOST: AUTH_HOST,
      PYTHONIOENCODING: "utf-8",
    },
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 300_000,
  });
}
