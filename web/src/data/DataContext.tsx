// Loads every published record once and shares it with all pages.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import type MiniSearch from "minisearch";
import { db } from "../firebase";
import type { BuildMeta, Organization, Provider, Resource } from "../types";
import { buildIndex, directoryItems, prepare, type Prepared } from "../lib/search";

export interface DirectoryData {
  providers: Provider[];
  organizations: Organization[];
  resources: Resource[];
  meta: BuildMeta | null;
  prepared: Prepared[];
  index: MiniSearch;
  byId: Map<string, Provider | Organization | Resource>;
}

type State = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; data: DirectoryData };

const Ctx = createContext<State>({ status: "loading" });

async function loadPublished<T>(name: string): Promise<T[]> {
  const snap = await getDocs(query(collection(db, name), where("record.published", "==", true)));
  return snap.docs.map((d) => d.data() as T);
}

export async function loadDirectory(): Promise<DirectoryData> {
  const [providers, organizations, resources, metaSnap] = await Promise.all([
    loadPublished<Provider>("providers"),
    loadPublished<Organization>("organizations"),
    loadPublished<Resource>("resources"),
    getDoc(doc(db, "meta", "build")).catch(() => null),
  ]);
  const prepared = directoryItems(providers, organizations, resources).map(prepare);
  const index = buildIndex(prepared);
  const byId = new Map<string, Provider | Organization | Resource>();
  for (const x of [...providers, ...organizations, ...resources]) byId.set(x.id, x);
  const meta = metaSnap && metaSnap.exists() ? (metaSnap.data() as BuildMeta) : null;
  return { providers, organizations, resources, meta, prepared, index, byId };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    let alive = true;
    loadDirectory()
      .then((data) => alive && setState({ status: "ready", data }))
      .catch((e: unknown) => alive && setState({ status: "error", error: String(e) }));
    return () => {
      alive = false;
    };
  }, []);
  const value = useMemo(() => state, [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDirectory(): State {
  return useContext(Ctx);
}
