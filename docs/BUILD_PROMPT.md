> **Note for this repository.** This is the build contract that the prototype in this repository implements. It was written when the working name was *Kausap*; read every "Kausap" as **Ugnay** (project ID `demo-ugnay`, package `ugnay`). Real practitioners' names used as examples have been replaced with fictional ones. Where the implementation deliberately differs from this contract, the difference is logged in `DECISIONS.md`.

# Build prompt: Kausap prototype (mental health directory for Filipinos in the US)

You are building an early prototype with me. Read this whole prompt and `docs/PRODUCT_SPEC.md` before writing any code. The spec explains the why; this prompt is the build contract. Where they disagree, this prompt wins, and you should tell me about the disagreement.

## 0. How to work with me

1. **One milestone at a time.** Do the milestone I ask for (Section 12), then stop and give me a short report: what you built, how to run it, what you tested and the results, and anything you were unsure about. Do not start the next milestone until I say so.
2. **Ask before:** installing anything system-wide (Java, Node, Python versions), creating any real Firebase or Google Cloud project, signing up for or calling any paid service or API key, putting anything on the internet, or deleting data.
3. **Keep a decision log** in `DECISIONS.md`: one short entry per non-obvious choice (date, decision, reason, alternatives).
4. **Never invent data.** If a source does not contain a field, store `null`. The only made-up records allowed are the clearly labeled sample providers in Section 7.2.
5. **Run things for real.** When you say something works, it is because you ran it and saw the output. If something is blocked (a site is down, a dependency will not install), say so plainly and propose an alternative.
6. **Plain language** in everything a visitor sees: short sentences, no jargon, no em dashes.
7. My machine runs Windows 11 (Python 3.13 is available as `py -3.13`; the shell is Git Bash). Keep everything cross-platform so it also runs on macOS.

## 1. What we are building (short version)

A searchable directory that helps Filipinos living in the United States find mental health care in a language they are comfortable in: Tagalog, Taglish, Ilocano, Cebuano/Bisaya, Hiligaynon, Kapampangan, Waray, Chavacano, Filipino Sign Language, American Sign Language, English and more. It has four parts:

1. **A data pipeline** that collects psychiatrists, psychologists, counselors, clinics, support groups and crisis lines from public Philippine sources, cleans them, removes duplicates, records where every value came from, and flags problems.
2. **Firebase (Firestore)** as the database, run locally on the Firebase emulator for the whole prototype.
3. **A public web app**: search, filters (including a language filter that is honest about how sure we are), profiles that explain where each fact came from, a resources page, a crisis message on every page, and a short guide called "Help me choose".
4. **A team review console** for approving merges, fixing flagged records and recording what a phone call or email confirmed.

It does not book appointments, take payments, give therapy, diagnose, or use AI to talk with visitors.

## 2. Decisions already made (do not reopen)

- **Coverage first.** The goal of this prototype is to collect as many doctors and other providers as possible from every usable source. Collect every record, all membership tiers, all certification years, and every listing type.
- **Consent is set aside for the prototype, and recorded in the data.** We list providers found in public Philippine sources without asking them first. Do not add opt-in gates. Instead, every collected provider and organization record carries:
  - `listing.status = "unclaimed"`
  - `listing.consentStatus = "not_obtained"`
  - `listing.consentNote = "Listed from <source name> (<source URL>) on <YYYY-MM-DD> without the provider's consent. Prototype only; review before any public launch."`
  - Sample providers instead get `listing.status = "sample"`, `listing.consentStatus = "not_applicable"`, `listing.consentNote = "Sample listing for the prototype. Not a real person."`
- **NowServing (nowserving.ph and any seriousmd.com domain) is never fetched by code.** Its terms say "You will not use robots or scripts with the Website", and it blocks automated browsers. NowServing data only enters through the manual import file in Section 6.8.
- **No bot-protection workarounds anywhere.** No CAPTCHA solving, no stealth browsers, no rotating proxies, no logging in. If a source blocks us, record that in the data report and move on.
- **Firebase emulator only** until I say otherwise. Use the project ID `demo-kausap`. Firebase treats project IDs starting with `demo-` as emulator-only, so no real project, account or billing is needed.
- **US providers are placeholders** (Section 7.2) until we have real US sources.
- **No AI in visitor-facing features.** "Help me choose" is rules-based. (An optional, off-by-default helper for the review console is fine later, but not in this build.)

## 3. Tech stack

- **Pipeline:** Python 3.11 or newer, in `pipeline/`, with its own virtual environment. Suggested libraries: `httpx` (HTTP), `selectolax` or `beautifulsoup4` (HTML), `pydantic` (models), `rapidfuzz` (fuzzy matching), `phonenumbers` (phone normalization), `unidecode`, `python-dateutil`, `tenacity` (polite retries), `firebase-admin` (Firestore, pointed at the emulator via `FIRESTORE_EMULATOR_HOST`), `typer` (command line), `pytest`. Swap any of these if you have a good reason; log it in `DECISIONS.md`.
- **Database:** Cloud Firestore on the Firebase Local Emulator Suite (Firestore and Auth emulators), started with `firebase emulators:start --project demo-kausap --import=./emulator-data --export-on-exit`. The Firestore emulator needs Java; check `java -version` and the Firebase CLI's stated requirement, and ask me before installing anything.
- **Web app:** Vite, React and TypeScript in `web/`, with React Router, the modular Firebase JS SDK connected to the emulators, MiniSearch for client-side full-text search, and Luxon for time zones. Plain CSS or Tailwind; your choice, logged.
- **Tests:** `pytest` for the pipeline (offline, using saved fixtures), Vitest for web logic, Playwright for a few end-to-end flows, and `@axe-core/playwright` for an accessibility check.

Search approach: the prototype will hold roughly 1,000 to 1,500 published records. Load the published records once and filter and rank them in the browser with MiniSearch. Do not add Algolia or another hosted search service. Note in `DECISIONS.md` that a hosted search index is the upgrade path.

## 4. Repository layout

```
kausap/
  PROMPT.md                 (this file)
  DECISIONS.md
  README.md                 how to set up, run the emulator, run the pipeline, run the app
  docs/PRODUCT_SPEC.md
  firebase.json  .firebaserc  firestore.rules  firestore.indexes.json
  emulator-data/            (gitignored) persisted emulator state
  config/
    sources.yaml            source registry, enabled flags, terms_reviewed flags, field trust
    languages.yaml          controlled language list (Section 5.4)
    taxonomy.yaml           professions, specialties, concerns, populations, approaches, formats
    language_inference.yaml region-to-likely-language rules
    guide_rules.json        "Help me choose" questions and rules (Section 9)
  data/
    raw/<source>/<YYYY-MM-DD>/...   (gitignored) every fetched page or file, unchanged
    imports/                manual import files (NowServing, PSCAP, MentalHealthPH export, verifications)
    reference/              PSGC and US geography reference files, with a README naming each file's origin
    seeds/                  resources.yaml, organizations.yaml, sample_providers.yaml
  pipeline/
    kausap/adapters/        one module per source
    kausap/normalize/       names, phones, emails, addresses, geography, languages, taxonomy mapping
    kausap/match/           blocking, scoring, clustering, merge log
    kausap/resolve/         claims to resolved fields
    kausap/flags/
    kausap/store/           Firestore read and write
    kausap/report/          data report and CSV export
    kausap/cli.py
    tests/  tests/fixtures/
  web/
  reports/                  data_report.md and exports (gitignored except a sample)
```

## 5. Data model (Firestore)

Use camelCase field names. Every top-level entity has a stable ID that survives re-runs (Section 8.3). Timestamps are ISO 8601 strings in UTC unless noted.

### 5.1 Collections

| Collection | Purpose | Who can read |
|---|---|---|
| `providers` | Individual people | Public if `record.published == true` |
| `organizations` | Clinics, hospitals, government offices, nonprofits, support groups | Public if published |
| `resources` | Crisis lines, support groups, community help, information | Public if published |
| `sources` | Source registry mirrored from `config/sources.yaml` | Public (name, URL, kind only) |
| `sourceRecords` | One document per raw record collected: source, external ID, URL, fetch time, content hash, local raw path, parsed fields | Reviewers |
| `claims` | One statement about one field of one entity, with provenance | Reviewers (a public-safe summary is copied onto each entity's `provenance` map) |
| `flags` | Problems found by the pipeline or the team | Reviewers |
| `matchCandidates` | Possible duplicates waiting for a decision | Reviewers |
| `mergeLog` | Every merge and unmerge, so any merge can be undone | Reviewers |
| `xref` | Map from `<sourceId>:<externalId>` to entity ID, for stable IDs | Reviewers |
| `feedback` | Anonymous "did this listing work" answers | Create-only for the public; reviewers read |
| `pipelineRuns` | Start time, end time, counts, errors per run | Reviewers |

### 5.2 Provider

```ts
type Evidence = "verified" | "self_reported" | "stated_by_source" | "inferred" | "unknown";

interface Provider {
  id: string;
  displayName: string;              // "Juan S. Dela Cruz"
  name: { given: string|null; middle: string|null; middleInitial: string|null;
          surnames: string[];       // every surname the person may use, maiden and married
          suffix: string|null; nicknames: string[] };
  credentials: string[];            // ["MD", "DSBPP", "FPPA"], parsed from names and profiles
  profession: ProfessionCode|null;  // psychiatrist, psychologist, psychometrician, guidance_counselor,
                                    // licensed_therapist (US: LMFT, LCSW, LPC), social_worker, psychotherapist,
                                    // other_clinical, non_clinical
  membership: { body: string; tier: string|null; since: string|null }[];  // PPA "fellow", PAP certification
  specialties: string[];            // controlled codes from taxonomy.yaml
  concerns: string[];               // anxiety, depression, family, grief, trauma, substance_use, ...
  populations: string[];            // children, adolescents, adults, older_adults, couples, families,
                                    // migrants_ofws, lgbtq, plhiv
  approaches: string[];             // cbt, dbt, family_systems, ...
  languages: { code: string; label: string; evidence: Evidence; sourceIds: string[];
               codeSwitching?: string[] }[];   // Taglish = { code: "tgl", codeSwitching: ["tgl","eng"] }
  accessibility: { signLanguages: string[];    // ["psp", "ase"]
                   textBasedSessions: boolean|null; captionedVideo: boolean|null;
                   worksWithInterpreters: boolean|null; stepFreeAccess: boolean|null;
                   visualImpairmentSupport: boolean|null; deafInclusive: boolean|null };
  formats: ("video"|"phone"|"text_chat"|"in_person")[];
  onlineOnly: boolean;
  locations: Location[];            // a provider can have several clinics
  affiliations: { organizationId: string; role: "clinic"|"hospital"|"member"|null }[];
  contact: { phones: string[];      // E.164, "+639171234567"
             emails: string[]; website: string|null; bookingUrl: string|null;
             socials: string[]; preferred: "phone"|"email"|"booking"|"website"|null };
  cost: { amountMin: number|null; amountMax: number|null; currency: "PHP"|"USD"|null;
          unit: "session"|"consultation"|"hour"|null; free: boolean|null; slidingScale: boolean|null;
          paymentMethods: string[]; insuranceAccepted: string[]; notes: string|null };
  availability: { timezone: string|null;        // IANA, "Asia/Manila"
                  weekly: { day: 0|1|2|3|4|5|6; start: string; end: string }[];   // local to timezone
                  byAppointmentOnly: boolean|null; asOf: string|null; notes: string|null };
  acceptingNewClients: boolean|null;
  licenses: { jurisdiction: string;  // "PH", "US-CA"
              type: string|null; number: string|null; status: string|null;
              verifiedAt: string|null; sourceId: string|null }[];
  canServeUsStates: "unknown";      // always "unknown" in the prototype; see spec Chapter 9
  gender: string|null;              // self-reported only; never inferred from names
  yearsExperience: number|null;
  description: string|null;
  sourceProfileUrls: { sourceId: string; url: string }[];
  provenance: Record<string, { sourceIds: string[]; evidence: Evidence; observedAt: string }>;  // per field
  record: { sourceIds: string[]; firstSeen: string; lastSeen: string; lastVerified: string|null;
            completeness: number;   // 0 to 1, share of key fields filled
            flags: FlagCode[]; isPlaceholder: boolean; published: boolean; reviewerNotes: string|null };
  listing: { status: "unclaimed"|"claimed"|"sample"; consentStatus: "not_obtained"|"obtained"|"not_applicable";
             consentNote: string };
}

interface Location {
  label: string|null;               // "Example Therapeutic Clinic"
  country: { code: string; name: string };                 // "PH", "US"
  admin1: { code: string|null; name: string } | null;      // PH region (PSGC) or US state (FIPS / USPS)
  admin2: { code: string|null; name: string } | null;      // PH province or US county
  locality: { code: string|null; name: string } | null;    // city or municipality
  sublocality: { code: string|null; name: string } | null; // barangay or neighborhood
  street: string|null; postalCode: string|null;
  geo: { lat: number; lng: number; precision: "rooftop"|"street"|"locality"|"admin2"|"admin1" } | null;
  rawAddress: string|null;
  sourceIds: string[];
}
```

`Organization` uses the same building blocks plus: `kind` (hospital, clinic, government_health_office, nonprofit, foundation, support_group, crisis_hotline, online_service, advocacy_group), `classification` (government, private, semi_private, nonprofit, foundation), `services[]`, `specializations[]`, `mhpssLevel` (1 to 4), `delivery` (face_to_face, hybrid, online), `payment[]` (free, out_of_pocket, philhealth_accredited, hmo_accredited), `inclusivityTags[]` (plhiv_friendly, sex_positive, lgbtqia_affirmative, persons_with_visual_impairment, deaf_inclusive), and `providerIds[]`.

`Resource`: `kind` (crisis_line, support_group, community_org, government_office, info), `name`, `description`, `audience`, `country`, `channels[]` (`{ type: "call"|"text"|"chat"|"videophone"|"website", value, hours, languages[], notes }`), `languages[]`, `url`, `verifiedAt`, `sourceIds[]`, `record`.

### 5.3 Claims

```ts
interface Claim {
  id: string;                 // sha1 of entityType|entityId|field|canonical(value)|sourceRecordId
  entityType: "provider"|"organization"|"resource";
  entityId: string;
  field: string;              // dotted path: "contact.phones", "languages", "locations[0].locality"
  value: unknown;
  sourceId: string; sourceRecordId: string|null;   // null for team verifications
  observedAt: string;         // when the source showed it (fetch time or source "modified" date)
  evidence: Evidence;
  extractor: string;          // "adapter:ppa@0.3", "rule:region_language@1", "reviewer:<uid>"
  note: string|null;
  active: boolean;            // false once the source stops showing it
}
```

### 5.4 Controlled lists

Languages (ISO 639-3) in `config/languages.yaml`, each with an English label, a Tagalog label (marked for review), and aliases used when parsing sources:

| Code | Label | Aliases to recognize |
|---|---|---|
| `tgl` | Tagalog | Tagalog |
| `fil` | Filipino | Filipino, Pilipino (store as `fil`, and also treat as satisfying a Tagalog filter) |
| `eng` | English | English |
| `ceb` | Cebuano | Cebuano, Bisaya, Binisaya, Visayan (keep the raw label, because "Bisaya" can mean more than one Visayan language) |
| `ilo` | Ilocano | Ilocano, Ilokano, Iloko |
| `hil` | Hiligaynon | Hiligaynon, Ilonggo |
| `pam` | Kapampangan | Kapampangan, Pampango |
| `war` | Waray | Waray, Waray-Waray |
| `bcl` | Central Bikol | Bikol, Bicolano |
| `pag` | Pangasinan | Pangasinan |
| `cbk` | Chavacano | Chavacano, Chabacano |
| `tsg` | Tausug | Tausug |
| `mdh` | Maguindanao | Maguindanaon |
| `mrw` | Maranao | Maranao |
| `nan` | Hokkien | Hokkien, Fookien, Lan-nang |
| `spa` | Spanish | Spanish |
| `psp` | Filipino Sign Language | FSL, Filipino Sign Language |
| `ase` | American Sign Language | ASL, American Sign Language |

"Taglish" maps to `tgl` with `codeSwitching: ["tgl","eng"]`. Unknown labels are kept as `{ code: "und", label: <raw> }` and flagged for review, never dropped.

Flags (`FlagCode`): `MISSING_LOCATION` (no locality or admin1 and not `onlineOnly`), `MISSING_COORDINATES` (no geo, or 0,0), `NO_CONTACT`, `POSSIBLE_DUPLICATE`, `CONFLICTING_VALUES`, `STALE` (not seen or verified in 18 months; use the source's modified date when available), `LANGUAGE_UNVERIFIED` (no language with evidence stronger than `inferred`), `LICENSE_NOT_VERIFIED`, `LICENSED_ELSEWHERE` (no license in a US state), `NON_CLINICAL`, `INVALID_CONTACT`, `UNKNOWN_LANGUAGE_LABEL`, `SAMPLE_LISTING`, `UNCLAIMED_NO_CONSENT` (informational, on every collected record). Each flag document has `entityType`, `entityId`, `code`, `detail`, `status` (open, resolved, wont_fix), `createdAt`, `resolvedBy`, `resolvedAt`.

## 6. Source adapters

Every adapter implements the same interface: `discover()` lists external IDs, `fetch(id)` saves the raw response under `data/raw/<source>/<date>/` and creates a `sourceRecords` document, and `parse(raw)` returns provider, organization or resource drafts plus claims. Shared HTTP rules for all adapters:

- One request per second per host at most, with polite retries and backoff on errors and on HTTP 429.
- User-Agent: `KausapPrototype/0.1 (research prototype; contact: <set in .env>)`.
- Read and obey robots.txt for every host before fetching, and record the check in the data report.
- Cache: if today's raw file exists, do not fetch again unless `--refresh`.
- Each adapter has a `--limit N` option for short test runs, and tests that run offline against saved fixtures.
- Every collected record gets the consent fields from Section 2 and the `UNCLAIMED_NO_CONSENT` flag.

`config/sources.yaml` holds, per source: `id`, `name`, `url`, `kind` (association, curated_directory, community_directory, booking_platform, seed, manual, team), `access` (api, html, manual), `enabled`, `termsReviewed`, `robotsCheckedAt`, and a per-field trust rank (Section 8.4).

The details below come from inspecting each site in November 2026. Sites change, so confirm each structure on a few records before writing the parser, and tell me if something differs.

### 6.1 MentalHealthPH (`mentalhealthph`): organizations, about 637 listings

- **Preferred:** if `data/imports/mentalhealthph/` contains an export (CSV or JSON), use it as the primary source and skip the scrape. Yves co-founded MentalHealthPH and may provide one.
- **Otherwise:** WordPress REST API with the Directories Pro plugin.
  - List: `GET https://mentalhealthph.org/wp-json/wp/v2/listings_dir_ltg?per_page=100&page=N&_fields=id,slug,link,title,modified,class_list` (7 pages; the `X-WP-Total` header gave 637). Also collect the small second type `philippine_m_dir_ltg` (5 records).
  - `class_list` encodes the taxonomies as CSS classes. Map them like this:
    - `listings_dir_cat-*` becomes the kind: hospital, facility, online-services-telemental-health, advocacy-group, support-group, crisis-hotline. Only 223 listings have one.
    - `listings_dct_classification-*` becomes the classification.
    - `listings_dct_services-*` becomes services.
    - `listings_dct_specialization-*` becomes specializations.
    - `listings_dct_payment-*` becomes payment.
    - `listings_dct_delivery-*` becomes delivery.
    - `listings_dct_mhpss-level-*` becomes the MHPSS level.
    - `listings_dct_tags-*` becomes inclusivity tags.
    - `listings_loc_loc-*` becomes the region. Only 59 listings have one, so do not rely on it.
  - Detail: fetch each listing's `link`. The page contains a JSON-LD block of `@type` `LocalBusiness` with `telephone` and `email` (several values separated by newlines), `url`, `sameAs` (often Facebook), and `address` with `streetAddress`, `addressLocality` and `addressRegion`. Its `geo` is usually 0,0, which means missing.
  - Use `modified` as `observedAt` for STALE checks.
- **Known data issues:** 127 listings have a slug ending in `-2` or `-3` whose base slug also exists, so they are probably internal duplicates; the matcher must catch these. Most listings are organizations, not individual clinicians. Only one listing carries the `deaf-inclusive` tag.
- Crisis-hotline and support-group listings also become `resources`.

### 6.2 Philippine Psychiatric Association (`ppa`): psychiatrists, 468 listings

- WordPress REST API with the Directorist plugin: `GET https://philippinepsychiatricassociation.org/wp-json/wp/v2/at_biz_dir?per_page=100&page=N` (5 pages).
- `class_list` contains `at_biz_dir-category-<tier>`: fellow (261), life-fellow (80), associate (61), diplomate (38), regular (25). Store each as a `membership` entry. Every PPA record has `profession = psychiatrist`.
- `at_biz_dir-location` holds location term IDs (389 of 468 records have one). Resolve the term names through the taxonomy endpoint if `/wp-json/wp/v2/taxonomies` exposes it; otherwise take location from the profile page.
- Profile page: `https://philippinepsychiatricassociation.org/psychiatrist/<slug>/`. It may show sections headed `CLINIC AFFILIATIONS` and `HOSPITAL AFFILIATIONS` (clinic name, address, phone), plus Address and Phone. Each clinic becomes a `Location` and an `Organization` affiliation; each hospital becomes an `Organization` affiliation.
- **Name formats vary:** 396 titles are "Given Middle Surname" and 72 are "Surname, Given Middle" (for example "Dela Cruz, Juan Santos"). The name parser must handle both.
- 23 names appear more than once in the PPA list itself, including maiden-and-married forms ("Maria Clara Reyes-Santos" and "Maria C. Santos"). Do not merge these automatically unless contact details or affiliations agree; send them to review.

### 6.3 Psychological Association of the Philippines, certified specialists (`pap`)

- Static HTML: `https://www.pap.ph/certified`. Tables with columns No, Name and Email, grouped under headings naming the specialty (for example "PAP CERTIFIED SOCIAL PSYCHOLOGY") and the certification period (for example "YEAR: 2018-2022", "2024-2027"). Inspect the HTML to work out how headings relate to tables; a naive parser loses the headings.
- We counted 85 data rows, about 69 distinct names, and 41 rows with an email.
- Each row becomes a provider with `profession = psychologist`, a `membership` entry `{ body: "PAP", tier: "<specialty> certified", since: "<period>" }`, and `LICENSE_NOT_VERIFIED`. Older certification periods stay, with a note that they may have expired.
- The list repeats names (once even in consecutive rows) and varies middle initials ("Ana Liza S. Bautista" and "Ana Liza Bautista").

### 6.4 Break Your Stigma (`breakyourstigma`): 131 listings

- WordPress REST API: `GET https://www.breakyourstigma.com/wp-json/wp/v2/bys_director_dir_ltg?per_page=100&page=N&_fields=id,slug,link,title,modified,class_list` (2 pages).
- `bys_director_dir_cat-*`: psychiatrists-individual-practice (69), psychologists-individual-practice (33), psychologists-groups (14), psychiatry-hospitals (12). Individual practice becomes a provider; groups and hospitals become organizations.
- Listing pages show the address, phone, email and website; check for JSON-LD like MentalHealthPH's, since the site appears to use the same directory plugin.
- 130 of 131 listings were last modified in 2021, so most should get `STALE`. 41 of the 69 psychiatrists match a PPA name, which makes this a good test of the matcher.

### 6.5 TherapyRoute (`therapyroute`): 23 therapists in the Philippines. Built but disabled.

- `https://www.therapyroute.com/therapists/philippines` and its city pages. Each card shows name, a verified badge, profession, format (in person or online), specialties, languages ("English, Tagalog"), concerns and city.
- robots.txt disallows `/_next/data/` and `/api/`, so parse the public HTML only.
- Ship with `enabled: false` and `termsReviewed: false`. The adapter must refuse to run unless both are true, and print why. Its languages count as `stated_by_source`.

### 6.6 Saya (`saya`): 29 psychologists. Built but disabled.

- `https://talksaya.com/online-psychologist-philippines` contains a JSON-LD `ItemList` of people, each with a name ending in ", RPsy", specialties, and `knowsLanguage` (for example `["English","Tagalog","Bisaya"]`). The page states "All PRC-licensed (RPsy)".
- robots.txt disallows `/api/` and `/practitioner-*`, so use only the public listing page.
- Same rule as TherapyRoute: `enabled: false`, `termsReviewed: false`, refuses to run until both are true. Its languages count as `stated_by_source`. A partnership is the better long-term route.

### 6.7 PSCAP (`pscap`): child and adolescent psychiatrists

- The directory at `https://pscap.org.ph/all-listings/` showed an unrendered placeholder (`[directorist_all_listing]`) instead of listings in November 2026. Do not scrape it. Support it through the manual import file (Section 6.8), and record in the data report whether the page works when you check.

### 6.8 Manual imports (`manual_nowserving`, `manual_pscap`, `manual_other`)

- A CSV template `data/imports/TEMPLATE_providers.csv` with one column per important provider field, plus `source_id`, `source_url`, `entered_by`, `entered_on` and `notes`. Copies of it, named for the source (`nowserving_manual.csv`, `pscap_manual.csv`), are imported with `kind: manual`.
- A verification CSV, `data/imports/verifications.csv`, with columns `entity_id, field, value, method (call|email|in_person|website), verified_by, verified_on, note`. Each row becomes a claim with `evidence: "verified"`. The review console writes the same kind of claim.

### 6.9 Seeds (`seed`)

- `data/seeds/organizations.yaml` includes the Philippine Mental Health Association (PMHA, https://www.pmha.org.ph/) as one organization.
- `data/seeds/resources.yaml` and `data/seeds/sample_providers.yaml`: see Section 7.

## 7. Seed content

### 7.1 Resources (verified November 2026; keep the source URLs)

1. **988 Suicide and Crisis Lifeline** (US). Call, text or chat 988. Call, text and chat in English and Spanish; calls with interpreters in more than 240 languages; Deaf and hard of hearing callers can dial 988 on a videophone to reach counselors who use American Sign Language. Tagalog interpretation is available 24 hours a day by voice call only. Sources: https://www.samhsa.gov/mental-health/988/faqs and https://988lifeline.org/interpretation-services/tagalog/
2. **911** (US). Immediate danger.
3. **National Center for Mental Health crisis hotline** (Philippines; for family members there). 0917-899-8727, 1553, (02) 7-989-8727, open 24 hours. Source: https://mentalhealthph.org/help/
4. All MentalHealthPH listings in the crisis-hotline and support-group categories, imported automatically as resources.

The crisis message on every page: "In crisis in the US? Call or text 988. On a call, you can ask for a Tagalog interpreter. Deaf callers can use a videophone. In danger now? Call 911."

### 7.2 Sample US providers (placeholders)

Fifteen records with `record.isPlaceholder = true`, `listing.status = "sample"`, the `SAMPLE_LISTING` flag, and names that cannot be mistaken for real people ("Sample Therapist A" through "Sample Therapist O"). Use phone numbers in the fictional range 555-0100 to 555-0199 and emails at `example.org`. Spread them across Daly City, San Francisco, Vallejo, Los Angeles and San Diego in California; Las Vegas, Nevada; Houston, Texas; Honolulu, Hawaii; Seattle, Washington; Chicago, Illinois; Queens, New York; and Jersey City, New Jersey. Mix professions (LMFT, LCSW, LPC, psychologist, psychiatrist) and languages (Tagalog, Taglish, Ilocano, Cebuano, Kapampangan, Hiligaynon, ASL). Give them US licenses (`"US-CA"` and so on), US time zones, and fees in USD. Their languages are `stated_by_source` with source `seed`. Placeholders must always show a "Sample listing" badge and must never count in real-data totals in the report.

## 8. Pipeline

Command line (`python -m kausap ...`):

```
kausap collect [--source ID|--all] [--limit N] [--refresh]
kausap seed
kausap build                     # normalize, match, resolve, flag, write to Firestore
kausap report                    # reports/data_report.md
kausap export --format csv|json  # spreadsheet for Yves and the team
kausap run-all                   # seed, collect --all, build, report
```

### 8.1 Normalize

- **Names.**
  - Strip honorifics (Dr., Dra.) and credentials (MD, M.D., RPsy, RPm, PhD, MA, DSBPP, DPBP, FPPA, FPSCAP, FPCPsych, DFAPA and so on). Keep the credentials in `credentials`.
  - Detect the "Surname, Given" order.
  - Expand "Ma." to "Maria" and "Ma" when used as a first name.
  - Split hyphenated surnames into all their parts and keep the whole as well.
  - Remember that a Filipino middle name is usually the mother's maiden surname, and that it may appear in full, as an initial, or not at all.
  - Never infer gender from a name.
- **Phones.** Parse with `phonenumbers` (region PH for Philippine sources) into E.164. Keep local extensions ("loc. 2149") in a note. Philippine numbers in sources often run together or are separated by "/" or newlines.
- **Emails.** Lowercase, validate the format, and split multi-value fields.
- **Addresses into nested locations.**
  - Philippines: match region, province, city or municipality, and barangay against the PSA's Philippine Standard Geographic Code file. Download the official publication into `data/reference/`, record its date and URL, and ask me if you cannot get it. Handle "Metro Manila" or "NCR", "Region 4-A" or "CALABARZON", and city names with "City" or without.
  - US: state and county codes from Census Bureau reference files.
  - Store the raw address too.
- **Geocoding.** Optional, behind a flag. Use OpenStreetMap Nominatim at most once per second with our User-Agent, cache every result in a file, and set `geo.precision`. Never store 0,0.
- **Taxonomy.** Map each source's service, specialization and tag terms onto `config/taxonomy.yaml`, and keep unmapped terms in a report section so we can extend the mapping.

### 8.2 Language inference (low confidence by design)

`config/language_inference.yaml` holds simple, reviewable rules that create claims with `evidence: "inferred"`. The rules:

- Any clinician practicing in the Philippines gets `eng` and `fil`.
- Region or province rules add likely regional languages, for example:
  - Ilocos Region and the Cordillera: `ilo`
  - Central Visayas, Northern Mindanao and Davao Region: `ceb`
  - Western Visayas: `hil`
  - Pampanga: `pam`
  - Eastern Visayas: `war`
  - Bicol Region: `bcl`
  - Zamboanga City: `cbk`

Every inferred claim records the rule ID. The UI shows these as "likely", never as fact.

### 8.3 Match and merge

- **Stable IDs.** The `xref` collection maps `<sourceId>:<externalId>` to an entity ID. Re-running the pipeline must reuse IDs and must not create duplicates. When clusters merge, keep the oldest ID and redirect the others in `xref`.
- **Blocking.** Compare only records that share a surname token, or a phone number, or an email.
- **Scoring features.**
  - Similarity of given names (Jaro-Winkler) and of surnames (any overlap among all of a person's surnames).
  - Compatibility of middle initials.
  - An exact phone or email match.
  - A shared locality or organization affiliation.
  - Compatible professions. A psychiatrist and a psychologist with the same name are not merged automatically.
- **Decisions.**
  - **Auto-merge** when an email or phone matches and the names are compatible, or when the given name and surname match strongly and the records share a locality, affiliation or credential.
  - **Review queue** (`matchCandidates` plus a `POSSIBLE_DUPLICATE` flag) for everything above a lower threshold.
  - **Reject** anything below it.
  - Put the thresholds in config and report how many records fall into each band.
- **Organizations.** Use the normalized name (dropping words such as "Inc.", "Center" or "Centre" and "Clinic" only for comparison), the locality, and phone and email. MentalHealthPH `-2` and `-3` slugs are strong duplicate signals.
- **Undo.** Every merge writes a `mergeLog` entry with both sides' claim IDs, so an unmerge can restore them.

### 8.4 Resolve fields

For each field, choose among active claims by: (1) evidence strength (verified, then self_reported, then stated_by_source, then inferred); (2) the source's trust rank for that field from `sources.yaml`; (3) the most recent `observedAt`. Multi-value fields (phones, emails, languages, specialties, locations, memberships) take the union, each value keeping its own provenance. A single-value field with two different strong claims gets `CONFLICTING_VALUES`. Default trust ranks per field (strongest first):

- identity and profession: team, ppa and pap, manual_nowserving, mentalhealthph, saya and therapyroute, breakyourstigma
- contact and address: team, manual_nowserving, saya and therapyroute, mentalhealthph, ppa, breakyourstigma, pap
- fees and availability: manual_nowserving, saya and therapyroute, team
- organization services, payment and inclusivity: mentalhealthph, then the organization's own site (team)
- languages: team, self-report, saya and therapyroute, inference

### 8.5 Flag, publish, report

- Compute flags after resolution. Recompute them on every build and close flags whose condition has cleared.
- **Publishing.** Publish every entity that has a display name and at least one of: a contact, a location, or a source profile URL. This keeps coverage high. Unpublish an entity only when a reviewer rejects it. `NON_CLINICAL` entities are published but hidden by the default "Licensed professionals and services only" filter.
- **`reports/data_report.md`** should include:
  - Records per source: discovered, fetched, parsed, failed.
  - Robots.txt results and disabled sources.
  - Entities after merging, by type and profession.
  - Merge counts per band.
  - Flag counts per code.
  - Location coverage per level.
  - Language coverage per evidence level and per language.
  - Unmapped taxonomy terms.
  - Twenty random auto-merges for spot checks.
  - Placeholders, counted separately.
- **Export.** A flat CSV with one row per provider, the key fields, flags and source URLs, for review in a spreadsheet.

**Coverage targets for Milestone 2 and 3** (tell me if you cannot meet them, and why): at least 460 of 468 PPA records, at least 630 of the MentalHealthPH listings (both types), all 131 Break Your Stigma listings, and every PAP table row parsed.

## 9. "Help me choose" (rules in `config/guide_rules.json`)

A short, kind, no-sign-up guide. One question per screen, a progress indicator, a back button, and an exit to Browse on every screen. Nothing the visitor enters is stored.

1. **Safety (always first):** "Are you thinking about ending your life, or are you in danger right now?" The choices are "Yes", "I'm not sure" and "No".
   - "Yes" goes straight to the crisis page.
   - "I'm not sure" shows the crisis options in a prominent box and then continues.
2. **Who is this for?** Me; my child or teenager; another adult; a family member in the Philippines.
3. **Which language would you like to talk in?** Chips from `languages.yaml`, several allowed, plus "English is fine".
4. **What is going on?** Several allowed. The choices are stress or burnout; sadness or feeling empty; worry or panic; family or relationship problems; loneliness or homesickness; grief or loss; something frightening that happened (trauma); alcohol or drugs; confusing thoughts, or seeing or hearing things others do not; and "I just want to talk to someone".
5. **What kind of help?** Talking with someone; medication; both; not sure.
6. **How and where?** Online, in person or either; then the US state (or "outside the US").
7. **Budget:** free or low cost; a moderate fee; cost is not a concern.
8. **When:** evenings, weekends or any time (optional).

Rules, written as data so clinicians and Yves can review every path:

- **Medication or both,** or the concern "confusing thoughts", recommends a psychiatrist, with one plain sentence on why.
- **Talking only** recommends a psychologist or licensed therapist; counselors are included.
- **"Not sure"** recommends a psychologist first, with a note that they can refer to a psychiatrist.
- **A child or teenager** prefers providers whose populations include children or adolescents, and child and adolescent psychiatry where medication is involved.
- **"I just want to talk to someone" with a free budget** adds support groups and free services next to professionals.
- **Alcohol or drugs** adds organizations offering drug rehabilitation services, with a note.
- **A family member in the Philippines** switches to Philippine in-person options near them and shows the NCMH crisis line.

The result screen says, in plain words, what kind of professional is suggested and why (one or two sentences per profession; see the glossary below). It shows how many listings match and opens Browse with the filters already set. It always keeps the crisis message visible.

Plain explanations to use (and to review):

- A **psychiatrist** is a medical doctor who can diagnose mental health conditions and prescribe medication.
- A **psychologist** is trained in talk therapy and psychological testing and does not prescribe medication.
- A **licensed therapist or counselor** helps through talk therapy.
- A **support group** brings together people with shared experiences, led by a facilitator; it is not treatment, but many people find it helps.

"Talk to a person": a placeholder screen that explains a navigator call-back service is coming, behind a feature flag `navigatorRequests` that is off by default. When off, it collects nothing.

## 10. Web app

Pages: Home (two doors: "Help me choose" and "Browse"), Guide, Browse/Search, Provider profile, Organization profile, Resources, Crisis, About (what this is, how listings are collected, the consent status of listings, how to request a correction or removal), and the Review console.

Requirements:

- **Crisis strip** on every page (Section 7.1 text), and a Crisis page with call, text and chat options, interpreter and videophone notes, and the NCMH line for family in the Philippines.
- **English and Tagalog toggle.** All strings in `web/src/i18n/en.json` and `tl.json`. Draft the Tagalog yourself, mark every Tagalog string `needsReview: true`, and show a small "Tagalog text is a draft" note while any string still needs review.
- **Filters:**
  - Language, as chips.
  - Type of help (profession), with "Licensed professionals and services only" on by default.
  - Concerns.
  - Populations.
  - Format, and online or in person.
  - Location as a nested picker (country, then region or state, then province or county, then city), plus "online only".
  - Cost: free, low cost, any. Fees are shown in the original currency with an approximate USD amount labeled "approx."; the exchange rate goes in config with its date.
  - "Available in my evening", computed from `availability.weekly` converted to the visitor's time zone, where 5 pm to 10 pm local counts as evening.
  - Accessibility: sign language, text-based sessions, Deaf-inclusive, visual impairment support.
- **Language filter honesty.** Under the language chips, show live counts: "Showing N verified or stated and M likely". There is an "Include likely matches" checkbox, on by default while verified data is scarce. When off, only `verified`, `self_reported` and `stated_by_source` languages count.
- **Result cards** show:
  - Name and profession.
  - City and country.
  - Format.
  - Language chips styled by evidence: verified gets a check mark; stated by source is solid; likely is dashed.
  - Fee.
  - Next listed hours in the visitor's time zone, with the "as of" date.
  - "Licensed in: <jurisdictions>".
  - Badges for "Sample listing", "Language unverified" and "No exact address".
  - A "How we know this" link.
- **Profiles.** Every field has a small provenance popover with its sources (with links), the date observed, and the evidence level. Profiles of Philippine-licensed providers say: "Licensed in the Philippines. Whether they can see clients located in your state is not known yet." Contact buttons link to the provider's own phone, email, website or booking page.
- **Quick feedback** on profiles: "Did this listing work for you?" and "Did they speak your language?", stored anonymously in `feedback` with the entity ID and a timestamp only.
- **Sorting.** Best match (text relevance plus language evidence plus completeness), nearest (when a location is chosen), and lowest cost.
- **Accessibility.** WCAG 2.1 AA: keyboard navigation, visible focus, labels on every control, color contrast, and no information carried by color alone (so evidence styles also use icons or words). Run axe in Playwright on Home, Browse, a profile and the Guide, with zero serious violations.
- **Mobile first.** Most visitors will be on phones.

Review console (`/review`, Firebase Auth emulator, email and password; reviewers have the custom claim `reviewer: true`, set by a `kausap make-reviewer <email>` command):

- **Queues:** open flags by code, and match candidates sorted by score.
- **Merge view:** side by side, field by field, with provenance; buttons to merge, reject, or mark as different people. Merges can be undone from the merge log.
- **Entity editor:** add a verified claim (field, value, method, note); resolve or dismiss a flag; publish or unpublish with a reason.
- **"Verify languages" worklist:** providers ordered by relevance (US-facing formats such as online first, then completeness), with a call script panel and a one-click form to record languages heard.

## 11. Security rules and privacy

- `firestore.rules`: the public can read `providers`, `organizations` and `resources` only where `resource.data.record.published == true`, and can read basic `sources` fields. `claims`, `flags`, `matchCandidates`, `mergeLog`, `xref`, `sourceRecords` and `pipelineRuns` are reviewer-only (`request.auth.token.reviewer == true`). `feedback` allows create only, with a validated shape (entity ID, two booleans or nulls, a server timestamp) and no reads by the public.
- Write tests for the rules with the emulator.
- No analytics, cookies or trackers in the prototype. No visitor accounts. The guide stores nothing.
- `.env` for the contact email and settings; never commit secrets. The pipeline writes through the Admin SDK to the emulator only. Refuse to run if `FIRESTORE_EMULATOR_HOST` is not set, unless a `--allow-real-project` flag is given, and do not use that flag without my approval.

## 12. Milestones (stop after each one)

| # | Build | Done when |
|---|---|---|
| 0 | Repo skeleton, README, DECISIONS.md, Firebase config for `demo-kausap`, Python and web projects, test runners, emulator start script | The emulator starts; empty test suites pass; `kausap --help` and the empty web app run |
| 1 | Data models (pydantic and TypeScript), config files (sources, languages, taxonomy, inference rules), seeds, `kausap seed`, Firestore writer, security rules with tests | `kausap seed` loads resources, PMHA and 15 sample providers and prints counts; the rules tests pass |
| 2 | Adapters for MentalHealthPH, PPA, PAP and Break Your Stigma; disabled TherapyRoute and Saya adapters with their refusal check; manual CSV importer and templates; fixtures and offline tests | Each adapter works with `--limit 5`; a full `collect --all` run meets the coverage targets in Section 8.5; the report lists counts and robots.txt results |
| 3 | Normalization, PSGC and US geography, language inference, matching, merge log, field resolution, flags, publishing, report, CSV export | `kausap build` and `kausap report` run end to end; re-running creates no duplicates and keeps IDs; the report shows merge bands and the 20 spot-check merges; the PPA and Break Your Stigma overlap is mostly merged |
| 4 | Public web app: Home, Browse with all filters, profiles with provenance, Resources, Crisis, About, the EN and TL toggle, time zones | Playwright flows pass (search "Tagalog" in California, open a profile, open provenance); axe finds zero serious issues |
| 5 | "Help me choose" from `guide_rules.json`, the result screen, and the navigator placeholder | Unit tests cover every rule; an end-to-end test covers the "Yes" safety answer reaching the crisis page and a full path reaching filtered results |
| 6 | Review console: auth, queues, merge view and undo, entity editor, verified claims, language worklist | A reviewer resolves a duplicate, fixes a MISSING_LOCATION flag, and records a verified language, and the public profile reflects it after `kausap build` |
| 7 | Deployment | Only when I ask. Do not deploy. |

After Milestone 6, write `reports/DEMO.md` with the exact clicks for this five-minute demo:

1. Open the home page and read the crisis message.
2. Take "Help me choose" as a 61-year-old caregiver in Daly City: Ilocano or Tagalog, family stress, talk therapy, online, low cost, Sundays.
3. Show "likely" and verified languages in the results.
4. Open a profile and its provenance.
5. Show the 988 Tagalog interpretation and videophone note.
6. Merge a duplicate in the review console.
7. Fix a missing-location flag and record a verified language.
8. Show the data report totals.

## 13. Do not

- Fetch NowServing or SeriousMD pages from code, or work around any site's bot protection.
- Run the TherapyRoute or Saya adapters while `termsReviewed` is false.
- Infer gender, ethnicity or anything sensitive about a provider.
- Present inferred languages as facts, or count sample listings as real data.
- Collect any personal information from visitors.
- Add AI chat, diagnosis or therapy features.
- Create real cloud resources, use paid APIs, or deploy without asking me.
