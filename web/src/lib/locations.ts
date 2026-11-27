// The nested location picker: country, then region or state, then province or county, then city.
import type { Location } from "../types";

export interface LocationSelection {
  country?: string; // country code, "PH" or "US"
  region?: string; // admin1 name
  province?: string; // admin2 name
  city?: string; // locality name
}

export interface LocationNode {
  key: string; // code for countries, name below
  name: string;
  count: number;
  children: Map<string, LocationNode>;
}

function child(parent: LocationNode, key: string, name: string): LocationNode {
  let n = parent.children.get(key);
  if (!n) {
    n = { key, name, count: 0, children: new Map() };
    parent.children.set(key, n);
  }
  return n;
}

/** Build the tree from every listing's locations. Each listing counts once per node. */
export function buildLocationTree(listings: Location[][]): LocationNode {
  const root: LocationNode = { key: "", name: "", count: 0, children: new Map() };
  for (const locs of listings) {
    const seen = new Set<LocationNode>();
    for (const loc of locs) {
      const path: LocationNode[] = [];
      const c = child(root, loc.country.code, loc.country.name);
      path.push(c);
      if (loc.admin1) {
        const a1 = child(c, loc.admin1.name, loc.admin1.name);
        path.push(a1);
        if (loc.admin2) {
          const a2 = child(a1, loc.admin2.name, loc.admin2.name);
          path.push(a2);
          if (loc.locality) path.push(child(a2, loc.locality.name, loc.locality.name));
        } else if (loc.locality) {
          path.push(child(a1, `__${loc.locality.name}`, loc.locality.name));
        }
      }
      for (const n of path) seen.add(n);
    }
    for (const n of seen) n.count += 1;
  }
  return root;
}

export function sortedChildren(node: LocationNode | undefined): LocationNode[] {
  if (!node) return [];
  return [...node.children.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * How closely a listing's locations match a selection: 4 = same city, 3 = same province or county,
 * 2 = same region or state, 1 = same country, 0 = no match. Unselected levels are ignored.
 */
export function locationScore(locs: Location[], sel: LocationSelection): number {
  if (!sel.country) return 0;
  let best = 0;
  for (const loc of locs) {
    if (loc.country.code !== sel.country) continue;
    let s = 1;
    if (sel.region) {
      if (loc.admin1?.name !== sel.region) {
        best = Math.max(best, s);
        continue;
      }
      s = 2;
      if (sel.province) {
        if (loc.admin2?.name !== sel.province) {
          best = Math.max(best, s);
          continue;
        }
        s = 3;
        if (sel.city) {
          if (loc.locality?.name !== sel.city) {
            best = Math.max(best, s);
            continue;
          }
          s = 4;
        }
      }
    }
    best = Math.max(best, s);
  }
  return best;
}

/** The depth of the selection itself (0 to 4). */
export function selectionDepth(sel: LocationSelection): number {
  if (!sel.country) return 0;
  if (!sel.region) return 1;
  if (!sel.province) return 2;
  if (!sel.city) return 3;
  return 4;
}

/** True when some location matches the selection all the way down. */
export function matchesLocation(locs: Location[], sel: LocationSelection): boolean {
  const depth = selectionDepth(sel);
  return depth === 0 || locationScore(locs, sel) >= depth;
}

export function placeLine(loc: Location | undefined): string {
  if (!loc) return "";
  const parts: string[] = [];
  if (loc.locality) parts.push(loc.locality.name);
  if (loc.admin2 && loc.admin2.name !== loc.locality?.name && loc.country.code === "US") parts.push(loc.admin2.name);
  if (loc.admin1 && loc.country.code === "US") parts.push(loc.admin1.code ?? loc.admin1.name);
  else if (loc.admin2 && loc.admin2.name !== "Metro Manila" && loc.admin2.name !== loc.locality?.name) parts.push(loc.admin2.name);
  else if (!loc.locality && loc.admin1) parts.push(loc.admin1.name);
  parts.push(loc.country.name);
  return parts.join(", ");
}
