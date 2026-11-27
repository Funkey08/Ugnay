// Types for the documents the pipeline writes to Firestore (see docs/BUILD_PROMPT.md section 5).

export type Evidence = "verified" | "self_reported" | "stated_by_source" | "inferred" | "unknown";

export const EVIDENCE_RANK: Record<Evidence, number> = {
  verified: 0,
  self_reported: 1,
  stated_by_source: 2,
  inferred: 3,
  unknown: 4,
};

/** Verified, self-reported or stated by a source: everything except "likely". */
export function isStrong(e: Evidence): boolean {
  return EVIDENCE_RANK[e] <= 2;
}

export interface Place {
  code: string | null;
  name: string;
}

export interface Location {
  label: string | null;
  country: { code: string; name: string };
  admin1: Place | null;
  admin2: Place | null;
  locality: Place | null;
  sublocality: Place | null;
  street: string | null;
  postalCode: string | null;
  geo: { lat: number; lng: number; precision: string } | null;
  rawAddress: string | null;
  sourceIds: string[];
}

export interface LanguageEntry {
  code: string;
  label: string;
  evidence: Evidence;
  sourceIds: string[];
  codeSwitching?: string[];
  rawLabel?: string | null;
}

export interface Contact {
  phones: string[];
  phoneNotes?: string[];
  emails: string[];
  website: string | null;
  bookingUrl: string | null;
  socials: string[];
  preferred: "phone" | "email" | "booking" | "website" | null;
}

export interface Cost {
  amountMin: number | null;
  amountMax: number | null;
  currency: string | null;
  unit: string | null;
  free: boolean | null;
  slidingScale: boolean | null;
  paymentMethods: string[];
  insuranceAccepted: string[];
  notes: string | null;
}

export interface WeeklySlot {
  day: number; // 0 = Sunday
  start: string; // "13:00", local to availability.timezone
  end: string;
}

export interface Availability {
  timezone: string | null;
  weekly: WeeklySlot[];
  byAppointmentOnly: boolean | null;
  asOf: string | null;
  notes: string | null;
}

export interface Accessibility {
  signLanguages: string[];
  textBasedSessions: boolean | null;
  captionedVideo: boolean | null;
  worksWithInterpreters: boolean | null;
  stepFreeAccess: boolean | null;
  visualImpairmentSupport: boolean | null;
  deafInclusive: boolean | null;
}

export interface ProvenanceEntry {
  sourceIds: string[];
  evidence: Evidence;
  observedAt: string | null;
}

export interface RecordMeta {
  sourceIds: string[];
  firstSeen: string;
  lastSeen: string;
  lastSourceUpdate: string | null;
  lastVerified: string | null;
  completeness: number;
  flags: string[];
  isPlaceholder: boolean;
  published: boolean;
  reviewerNotes: string | null;
  derivedFrom: string;
}

export interface Listing {
  status: "unclaimed" | "claimed" | "sample";
  consentStatus: "not_obtained" | "obtained" | "not_applicable";
  consentNote: string;
}

interface EntityBase {
  id: string;
  displayName: string;
  sortName: string;
  languages: LanguageEntry[];
  locations: Location[];
  sourceProfileUrls: { sourceId: string; url: string }[];
  provenance: Record<string, ProvenanceEntry>;
  record: RecordMeta;
  listing: Listing;
}

export interface Provider extends EntityBase {
  name: {
    given: string | null;
    middle: string | null;
    middleInitial: string | null;
    surnames: string[];
    suffix: string | null;
    nicknames: string[];
  };
  credentials: string[];
  profession: string | null;
  membership: { body: string; tier: string | null; since: string | null }[];
  specialties: string[];
  concerns: string[];
  populations: string[];
  approaches: string[];
  accessibility: Accessibility;
  formats: string[];
  onlineOnly: boolean;
  affiliations: { organizationId: string; name?: string | null; role: string | null }[];
  contact: Contact;
  cost: Cost;
  availability: Availability;
  acceptingNewClients: boolean | null;
  licenses: { jurisdiction: string; type: string | null; number: string | null; status: string | null; verifiedAt: string | null; sourceId: string | null }[];
  canServeUsStates: "unknown";
  gender: string | null;
  yearsExperience: number | null;
  description: string | null;
}

export interface Organization extends EntityBase {
  kind: string | null;
  classification: string | null;
  services: string[];
  specialties: string[];
  concerns: string[];
  populations: string[];
  approaches: string[];
  mhpssLevel: number | null;
  delivery: string | null;
  payment: string[];
  inclusivityTags: string[];
  accessibility: Accessibility;
  formats: string[];
  onlineOnly: boolean;
  contact: Contact;
  cost: Cost;
  availability: Availability;
  providerIds: string[];
  description: string | null;
}

export interface Channel {
  type: "call" | "text" | "chat" | "videophone" | "website";
  value: string;
  hours: string | null;
  languages: string[];
  notes: string | null;
}

export interface Resource extends EntityBase {
  kind: string;
  description: string | null;
  audience: string | null;
  country: string | null;
  channels: Channel[];
  url: string | null;
  verifiedAt: string | null;
}

export type EntityType = "provider" | "organization" | "resource";

/** One row in Browse: a provider, an organization, or a support group (resource). */
export type DirectoryItem =
  | { type: "provider"; item: Provider }
  | { type: "organization"; item: Organization }
  | { type: "resource"; item: Resource };

export interface SourceInfo {
  id: string;
  name: string;
  url: string | null;
  kind: string;
}

export interface BuildMeta {
  builtAt: string;
  records: number;
  entities: Record<string, number>;
  published: Record<string, number>;
  placeholders: number;
}
