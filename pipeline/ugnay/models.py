"""The Firestore data model, as pydantic models.

Field names are camelCase on purpose: they are written to Firestore as-is and read by the web app
(see web/src/types.ts, which must stay in sync with this file).
"""

from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

Evidence = Literal["verified", "self_reported", "stated_by_source", "inferred", "unknown"]
EVIDENCE_RANK: dict[str, int] = {"verified": 0, "self_reported": 1, "stated_by_source": 2, "inferred": 3, "unknown": 4}
EntityType = Literal["provider", "organization", "resource"]

FLAG_CODES = (
    "MISSING_LOCATION",
    "MISSING_COORDINATES",
    "NO_CONTACT",
    "POSSIBLE_DUPLICATE",
    "CONFLICTING_VALUES",
    "STALE",
    "LANGUAGE_UNVERIFIED",
    "LICENSE_NOT_VERIFIED",
    "LICENSED_ELSEWHERE",
    "NON_CLINICAL",
    "INVALID_CONTACT",
    "UNKNOWN_LANGUAGE_LABEL",
    "SAMPLE_LISTING",
    "UNCLAIMED_NO_CONSENT",
)


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Place(Model):
    code: Optional[str] = None
    name: str


class Geo(Model):
    lat: float
    lng: float
    precision: Literal["rooftop", "street", "locality", "admin2", "admin1"]


class Location(Model):
    label: Optional[str] = None
    country: Place
    admin1: Optional[Place] = None
    admin2: Optional[Place] = None
    locality: Optional[Place] = None
    sublocality: Optional[Place] = None
    street: Optional[str] = None
    postalCode: Optional[str] = None
    geo: Optional[Geo] = None
    rawAddress: Optional[str] = None
    sourceIds: list[str] = Field(default_factory=list)


class LanguageEntry(Model):
    code: str
    label: str
    evidence: Evidence
    sourceIds: list[str] = Field(default_factory=list)
    codeSwitching: list[str] = Field(default_factory=list)
    rawLabel: Optional[str] = None


class Accessibility(Model):
    signLanguages: list[str] = Field(default_factory=list)
    textBasedSessions: Optional[bool] = None
    captionedVideo: Optional[bool] = None
    worksWithInterpreters: Optional[bool] = None
    stepFreeAccess: Optional[bool] = None
    visualImpairmentSupport: Optional[bool] = None
    deafInclusive: Optional[bool] = None


class Contact(Model):
    phones: list[str] = Field(default_factory=list)
    phoneNotes: list[str] = Field(default_factory=list)
    emails: list[str] = Field(default_factory=list)
    website: Optional[str] = None
    bookingUrl: Optional[str] = None
    socials: list[str] = Field(default_factory=list)
    preferred: Optional[Literal["phone", "email", "booking", "website"]] = None


class Cost(Model):
    amountMin: Optional[float] = None
    amountMax: Optional[float] = None
    currency: Optional[Literal["PHP", "USD"]] = None
    unit: Optional[Literal["session", "consultation", "hour"]] = None
    free: Optional[bool] = None
    slidingScale: Optional[bool] = None
    paymentMethods: list[str] = Field(default_factory=list)
    insuranceAccepted: list[str] = Field(default_factory=list)
    notes: Optional[str] = None


class Slot(Model):
    day: int  # 0 = Sunday ... 6 = Saturday, in the provider's time zone
    start: str  # "18:00"
    end: str  # "21:00"


class Availability(Model):
    timezone: Optional[str] = None
    weekly: list[Slot] = Field(default_factory=list)
    byAppointmentOnly: Optional[bool] = None
    asOf: Optional[str] = None
    notes: Optional[str] = None


class License(Model):
    jurisdiction: str  # "PH", "US-CA"
    type: Optional[str] = None
    number: Optional[str] = None
    status: Optional[str] = None
    verifiedAt: Optional[str] = None
    sourceId: Optional[str] = None


class Membership(Model):
    body: str
    tier: Optional[str] = None
    since: Optional[str] = None


class Affiliation(Model):
    organizationId: str
    name: str
    role: Optional[Literal["clinic", "hospital", "member"]] = None


class PersonName(Model):
    given: Optional[str] = None
    middle: Optional[str] = None
    middleInitial: Optional[str] = None
    surnames: list[str] = Field(default_factory=list)
    suffix: Optional[str] = None
    nicknames: list[str] = Field(default_factory=list)


class ProvenanceEntry(Model):
    sourceIds: list[str]
    evidence: Evidence
    observedAt: Optional[str] = None


class RecordMeta(Model):
    sourceIds: list[str]
    firstSeen: str
    lastSeen: str
    lastSourceUpdate: Optional[str] = None
    lastVerified: Optional[str] = None
    completeness: float
    flags: list[str] = Field(default_factory=list)
    isPlaceholder: bool = False
    published: bool = True
    reviewerNotes: Optional[str] = None
    derivedFrom: Optional[str] = None  # "listing", "affiliation", "seed", "manual"


class Listing(Model):
    status: Literal["unclaimed", "claimed", "sample"]
    consentStatus: Literal["not_obtained", "obtained", "not_applicable"]
    consentNote: str


class SourceProfile(Model):
    sourceId: str
    url: str


class Provider(Model):
    id: str
    displayName: str
    sortName: str
    name: PersonName
    credentials: list[str] = Field(default_factory=list)
    profession: Optional[str] = None
    membership: list[Membership] = Field(default_factory=list)
    specialties: list[str] = Field(default_factory=list)
    concerns: list[str] = Field(default_factory=list)
    populations: list[str] = Field(default_factory=list)
    approaches: list[str] = Field(default_factory=list)
    languages: list[LanguageEntry] = Field(default_factory=list)
    accessibility: Accessibility = Field(default_factory=Accessibility)
    formats: list[str] = Field(default_factory=list)
    onlineOnly: bool = False
    locations: list[Location] = Field(default_factory=list)
    affiliations: list[Affiliation] = Field(default_factory=list)
    contact: Contact = Field(default_factory=Contact)
    cost: Cost = Field(default_factory=Cost)
    availability: Availability = Field(default_factory=Availability)
    acceptingNewClients: Optional[bool] = None
    licenses: list[License] = Field(default_factory=list)
    canServeUsStates: Literal["unknown"] = "unknown"
    gender: Optional[str] = None
    yearsExperience: Optional[int] = None
    description: Optional[str] = None
    sourceProfileUrls: list[SourceProfile] = Field(default_factory=list)
    provenance: dict[str, ProvenanceEntry] = Field(default_factory=dict)
    record: RecordMeta
    listing: Listing


class Organization(Model):
    id: str
    displayName: str
    sortName: str
    kind: Optional[str] = None
    classification: Optional[str] = None
    services: list[str] = Field(default_factory=list)
    specialties: list[str] = Field(default_factory=list)
    concerns: list[str] = Field(default_factory=list)
    populations: list[str] = Field(default_factory=list)
    approaches: list[str] = Field(default_factory=list)
    mhpssLevel: Optional[int] = None
    delivery: Optional[str] = None
    payment: list[str] = Field(default_factory=list)
    inclusivityTags: list[str] = Field(default_factory=list)
    languages: list[LanguageEntry] = Field(default_factory=list)
    accessibility: Accessibility = Field(default_factory=Accessibility)
    formats: list[str] = Field(default_factory=list)
    onlineOnly: bool = False
    locations: list[Location] = Field(default_factory=list)
    contact: Contact = Field(default_factory=Contact)
    cost: Cost = Field(default_factory=Cost)
    availability: Availability = Field(default_factory=Availability)
    providerIds: list[str] = Field(default_factory=list)
    description: Optional[str] = None
    sourceProfileUrls: list[SourceProfile] = Field(default_factory=list)
    provenance: dict[str, ProvenanceEntry] = Field(default_factory=dict)
    record: RecordMeta
    listing: Listing


class Channel(Model):
    type: Literal["call", "text", "chat", "videophone", "website"]
    value: str
    hours: Optional[str] = None
    languages: list[str] = Field(default_factory=list)
    notes: Optional[str] = None


class Resource(Model):
    id: str
    displayName: str
    sortName: str
    kind: Literal["crisis_line", "support_group", "community_org", "government_office", "info"]
    description: Optional[str] = None
    audience: Optional[str] = None
    country: Optional[str] = None
    channels: list[Channel] = Field(default_factory=list)
    languages: list[LanguageEntry] = Field(default_factory=list)
    url: Optional[str] = None
    verifiedAt: Optional[str] = None
    locations: list[Location] = Field(default_factory=list)
    sourceProfileUrls: list[SourceProfile] = Field(default_factory=list)
    provenance: dict[str, ProvenanceEntry] = Field(default_factory=dict)
    record: RecordMeta
    listing: Listing


class Claim(Model):
    id: str
    entityType: EntityType
    entityId: str
    field: str
    value: Any
    sourceId: str
    sourceRecordId: Optional[str] = None
    observedAt: Optional[str] = None
    evidence: Evidence
    extractor: str
    note: Optional[str] = None
    active: bool = True


class Flag(Model):
    id: str
    entityType: EntityType
    entityId: str
    entityName: str
    code: str
    detail: str
    status: Literal["open", "resolved", "wont_fix"] = "open"
    createdAt: str
    updatedAt: str
    resolvedBy: Optional[str] = None
    resolvedAt: Optional[str] = None
    note: Optional[str] = None


class MatchCandidate(Model):
    id: str
    entityType: EntityType
    a: str  # source record key
    b: str
    aEntityId: Optional[str] = None
    bEntityId: Optional[str] = None
    aName: str
    bName: str
    score: float
    reasons: list[str] = Field(default_factory=list)
    band: Literal["auto", "review"]
    status: Literal["auto", "open", "merged", "different"]
    decidedBy: Optional[str] = None
    decidedAt: Optional[str] = None
    updatedAt: str


class Source(Model):
    id: str
    name: str
    url: Optional[str] = None
    kind: str
    access: str
    enabled: bool = True
    termsReviewed: bool = False
    requiresTermsReview: bool = False
    robotsCheckedAt: Optional[str] = None
    notes: Optional[str] = None
