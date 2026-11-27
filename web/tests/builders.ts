// Small builders for unit tests. Every value is invented.
import type { Availability, Cost, LanguageEntry, Location, Organization, Provider } from "../src/types";

export function loc(country: "PH" | "US", admin1: string, admin2: string | null, city: string | null, street: string | null = null): Location {
  return {
    label: null,
    country: { code: country, name: country === "PH" ? "Philippines" : "United States" },
    admin1: { code: null, name: admin1 },
    admin2: admin2 ? { code: null, name: admin2 } : null,
    locality: city ? { code: null, name: city } : null,
    sublocality: null,
    street,
    postalCode: null,
    geo: null,
    rawAddress: null,
    sourceIds: ["test"],
  };
}

export function lang(code: string, evidence: LanguageEntry["evidence"], codeSwitching: string[] = []): LanguageEntry {
  return { code, label: code, evidence, sourceIds: ["test"], codeSwitching };
}

const emptyCost: Cost = {
  amountMin: null,
  amountMax: null,
  currency: null,
  unit: null,
  free: null,
  slidingScale: null,
  paymentMethods: [],
  insuranceAccepted: [],
  notes: null,
};

const emptyAvailability: Availability = { timezone: null, weekly: [], byAppointmentOnly: null, asOf: null, notes: null };

let n = 0;

export function provider(over: Partial<Provider> = {}): Provider {
  n += 1;
  const id = over.id ?? `p_${n.toString(16).padStart(10, "0")}`;
  return {
    id,
    displayName: over.displayName ?? `Test Person ${n}`,
    sortName: (over.displayName ?? `person ${n}`).toLowerCase(),
    name: { given: "Test", middle: null, middleInitial: null, surnames: ["Person"], suffix: null, nicknames: [] },
    credentials: [],
    profession: "psychologist",
    membership: [],
    specialties: [],
    concerns: [],
    populations: [],
    approaches: [],
    languages: [],
    accessibility: {
      signLanguages: [],
      textBasedSessions: null,
      captionedVideo: null,
      worksWithInterpreters: null,
      stepFreeAccess: null,
      visualImpairmentSupport: null,
      deafInclusive: null,
    },
    formats: [],
    onlineOnly: false,
    locations: [],
    affiliations: [],
    contact: { phones: [], emails: [], website: null, bookingUrl: null, socials: [], preferred: null },
    cost: { ...emptyCost },
    availability: { ...emptyAvailability },
    acceptingNewClients: null,
    licenses: [],
    canServeUsStates: "unknown",
    gender: null,
    yearsExperience: null,
    description: null,
    sourceProfileUrls: [],
    provenance: {},
    record: {
      sourceIds: ["test"],
      firstSeen: "2026-01-01",
      lastSeen: "2026-01-01",
      lastSourceUpdate: null,
      lastVerified: null,
      completeness: 0.5,
      flags: [],
      isPlaceholder: false,
      published: true,
      reviewerNotes: null,
      derivedFrom: "listing",
    },
    listing: { status: "unclaimed", consentStatus: "not_obtained", consentNote: "test" },
    ...over,
  };
}

export function organization(over: Partial<Organization> = {}): Organization {
  n += 1;
  const id = over.id ?? `o_${n.toString(16).padStart(10, "0")}`;
  const base = provider({ id });
  return {
    id,
    displayName: over.displayName ?? `Test Clinic ${n}`,
    sortName: `test clinic ${n}`,
    languages: [],
    locations: [],
    sourceProfileUrls: [],
    provenance: {},
    record: base.record,
    listing: base.listing,
    kind: "clinic",
    classification: "private",
    services: [],
    specialties: [],
    concerns: [],
    populations: [],
    approaches: [],
    mhpssLevel: null,
    delivery: null,
    payment: [],
    inclusivityTags: [],
    accessibility: base.accessibility,
    formats: [],
    onlineOnly: false,
    contact: base.contact,
    cost: base.cost,
    availability: base.availability,
    providerIds: [],
    description: null,
    ...over,
  };
}
