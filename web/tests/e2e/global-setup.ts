// Resets the e2e project in the emulators and fills it with the synthetic demo data through the real pipeline.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { E2E_PROJECT, FIRESTORE_HOST, REVIEWER, ROOT, ugnay, ugnayIn } from "./support";

export default async function globalSetup() {
  try {
    await fetch(`http://${FIRESTORE_HOST}/`);
  } catch {
    throw new Error(`The Firestore emulator is not running at ${FIRESTORE_HOST}. Start it with: npm run emulators (repository root).`);
  }
  const rules = readFileSync(join(ROOT, "firestore.rules"), "utf8");
  const put = await fetch(`http://${FIRESTORE_HOST}/emulator/v1/projects/${E2E_PROJECT}:securityRules`, {
    method: "PUT",
    body: JSON.stringify({ rules: { files: [{ name: "firestore.rules", content: rules }] } }),
  });
  if (!put.ok) throw new Error(`Could not load rules: ${await put.text()}`);
  await fetch(`http://${FIRESTORE_HOST}/emulator/v1/projects/${E2E_PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  ugnay("demo");
  // The Auth emulator signs browsers in to its default project (demo-ugnay) whatever the app's project ID is,
  // so the reviewer account lives there. Firestore only reads the token's reviewer claim.
  ugnayIn("demo-ugnay", "make-reviewer", REVIEWER.email, "--password", REVIEWER.password);
}
