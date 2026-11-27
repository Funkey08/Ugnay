// Firebase JS SDK, always pointed at the local emulators in this prototype.
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const env = import.meta.env;

export const PROJECT_ID: string = env.VITE_FIREBASE_PROJECT_ID || "demo-ugnay";
const FIRESTORE_HOST: string = env.VITE_FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const AUTH_HOST: string = env.VITE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";

if (!PROJECT_ID.startsWith("demo-")) {
  // demo- project IDs can only talk to the emulator, so nothing here can reach a real project by accident.
  throw new Error(`Refusing to start: ${PROJECT_ID} is not a demo- project.`);
}

export const app = initializeApp({ projectId: PROJECT_ID, apiKey: "demo-api-key", authDomain: `${PROJECT_ID}.firebaseapp.com` });
export const db = getFirestore(app);
export const auth = getAuth(app);

const [fh, fp] = FIRESTORE_HOST.split(":");
connectFirestoreEmulator(db, fh, Number(fp));
connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
