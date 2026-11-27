# Decision log

One entry per non-obvious choice. Newest at the bottom. Format: date, decision, reason, alternatives considered.

## 2026-11-27: The platform is called Ugnay
- **Decision:** Use "Ugnay" (Tagalog for "connection" or "link") everywhere: Firebase project ID `demo-ugnay`, Python package `ugnay`, User-Agent `UgnayPrototype/0.1`.
- **Reason:** It is the tentative name chosen by the team. The product spec and build prompt in `docs/` were written under the earlier working name "Kausap".

## 2026-11-27: No collected data in git
- **Decision:** Raw pages, parsed records, build snapshots, emulator data and reports are gitignored. Test fixtures are synthetic (fake names, 555 phone numbers, example.org emails). Real practitioners' names used as examples in the docs were replaced with fictional ones.
- **Reason:** The GitHub repository is public, and the collected data describes real people who have not consented to being listed. The consent question is deferred for the prototype, but republishing their details in a public repository is a separate exposure we do not need.
- **Alternatives:** Committing a data snapshot would make the demo work without running the collectors. Instead, `ugnay demo` builds a synthetic dataset through the real pipeline.

## 2026-11-27: firebase-tools runs through npx, pinned
- **Decision:** `scripts/emulators.mjs` runs `npx -y firebase-tools@15.37.0`. It is not a dependency in any package.json.
- **Reason:** The repository lives in a OneDrive folder. firebase-tools is large, and keeping it in the npx cache (outside OneDrive) avoids syncing hundreds of megabytes. The Python virtual environment is also created outside the repository for the same reason.

## 2026-11-27: Firestore access from Python without firebase-admin
- **Decision:** The pipeline uses `google-cloud-firestore` with anonymous credentials, which talks to the emulator when `FIRESTORE_EMULATOR_HOST` is set. Reviewer accounts are created through the Auth emulator's REST API.
- **Reason:** It avoids credential handling that the emulator does not need, and it makes writing to a real project impossible by accident: the pipeline refuses to run without the emulator variable.

## 2026-11-27: PSGC reference data from the PSGC API mirror
- **Decision:** `data/reference/psgc_ph.json` is generated from https://psgc.gitlab.io/api (a public mirror of the Philippine Statistics Authority's PSGC publication), not from psa.gov.ph directly.
- **Reason:** psa.gov.ph answered scripted requests with HTTP 403 (bot protection), and we do not work around bot protection. The mirror carries the official 9 and 10 digit codes. When someone downloads the official PSGC file by hand, regenerate the reference from it.
- **Note:** Barangays are not included yet (about 42,000 rows); the sublocality level uses Manila's sub-municipalities and a small list of well-known areas such as Ortigas and Alabang.

## 2026-11-27: Metro Manila as the second location level for NCR
- **Decision:** For cities in the National Capital Region, `admin2` is `{ code: null, name: "Metro Manila" }`.
- **Reason:** PSGC gives NCR cities "districts" instead of provinces, and nobody searches by district.

## 2026-11-27: The pipeline is the only writer of directory records
- **Decision:** The review console never edits provider, organization or resource documents. It writes team claims (`sourceId: "team"`, `evidence: "verified"`), flag status changes, and match decisions. `ugnay build` reads them and recomputes every record.
- **Reason:** One place computes the published record, so a rebuild can never undo a reviewer's work, and every value keeps its provenance.
- **Trade-off:** A reviewer's change shows on the public site after the next `ugnay build`, not instantly.

## 2026-11-27: Client-side search
- **Decision:** The web app loads all published records (about 1,000 to 2,000) once and searches them in the browser with MiniSearch.
- **Reason:** It is enough for the prototype and needs no hosted service. A hosted search index (or a static JSON snapshot behind a CDN) is the upgrade path.

## 2026-11-27: Conservative front-end versions
- **Decision:** React Router 7 and TypeScript 5.9, even though newer major versions exist.
- **Reason:** Stable, well-known APIs for a prototype that others will extend.

## 2026-11-27: Hotlines and support groups from MentalHealthPH become resources
- **Decision:** Listings in MentalHealthPH's "crisis hotline" and "support group" categories are stored only as resources (not also as organizations).
- **Reason:** One record per real-world thing. Resources have channels (call, text, website), which suits hotlines and groups better than the clinic fields.

## 2026-11-27: Clinics and hospitals from psychiatrists' affiliations become organizations
- **Decision:** Each clinic or hospital named in a PPA profile's affiliations becomes an organization draft, linked to the psychiatrist. Generic names ("Private Clinic", "Medical Arts Building") are skipped. Organizations known only from affiliations are published only if they have an address or phone. Their kind (clinic or hospital, guessed from the section heading) is stored as an inferred claim, so a directory's stated kind always wins.
- **Reason:** It links people to places, catches many facilities the directories miss, and lets "Bayanihan General Hospital" from three sources become one record.

## 2026-11-27: Matching rules
- **Decision:** Providers auto-merge when (a) they share a phone or email and their names agree, (b) given names and surname are identical and the given name has two or more words, the middle initials agree, or a city, clinic, credential or the same stated profession corroborates it, or (c) names are nearly identical and corroborated. In "Surname, Given Second" rosters the last word may be a second given name, so "Liwanag, Rosa Amihan" also matches "Rosa Amihan Liwanag". A middle initial counts as compatible when it matches the other person's middle name, maiden surname, or second given name ("Maria C." for "Maria Clara"). Different professions (psychiatrist versus psychologist) never auto-merge. Everything scoring 0.80 or more otherwise goes to the review queue.
- **Reason:** Filipino naming customs (maiden and married surnames, abbreviated second given names) make exact-name matching both too strict and too loose. Thresholds are in `pipeline/ugnay/match.py`.

## 2026-11-27: Informational flags
- **Decision:** MISSING_COORDINATES, LICENSED_ELSEWHERE, LICENSE_NOT_VERIFIED, SAMPLE_LISTING and UNCLAIMED_NO_CONSENT are computed and stored but hidden from the review console's default queue.
- **Reason:** They apply to nearly every record (no geocoding yet; almost every provider is licensed in the Philippines), so they would bury the actionable flags.

## 2026-11-27: Duplicate hotlines merge
- **Decision:** Resources (hotlines and support groups) are matched with the same rules as organizations, using the phone numbers in their channels.
- **Reason:** MentalHealthPH lists some hotlines more than once, and the NCMH line also comes from our seed file. The first full build merged 6 such pairs.

## 2026-11-27: Sample names say the profession
- **Decision:** The 15 samples are named "Sample Therapist", "Sample Psychologist" or "Sample Psychiatrist" plus a letter (A to O), instead of "Sample Therapist A" to "Sample Therapist O" as the build contract suggested.
- **Reason:** A psychiatrist called "Sample Therapist D" would be confusing next to the profession filters and the guide's suggestions. Every name still starts with "Sample", and every sample carries the "Sample listing" badge.

## 2026-11-27: A warm visual identity drawn from the flag
- **Decision:** The logo and colours come from the Philippine flag (blue, red, the gold eight-rayed sun) combined with a heart for care. Blue marks actions, gold is the warm accent, and red is reserved for crisis help so it keeps its meaning. Cream backgrounds replace pure white.
- **Reason:** The audience should recognise the site as theirs at a glance, and a mental health service should feel calm rather than clinical or alarming.

## 2026-11-27: Bundled fonts and icons
- **Decision:** Fraunces and Plus Jakarta Sans come from the @fontsource packages and lucide-react supplies icons, all bundled at build time.
- **Reason:** A font service would see every visitor's address, which the privacy promise rules out. Icons always sit beside a text label, so they help scanning without carrying meaning alone.

## 2026-11-27: A quieter crisis bar
- **Decision:** The crisis message stays on every page, as the build contract requires, but as a slim rose bar with small buttons instead of a dark red band. On phones it shows "Need help now?" with the three buttons, and the full sentence stays available to screen readers. The Crisis page and Help me choose keep their strong red call buttons.
- **Reason:** A loud band on every page reads as an alarm to visitors who are not in crisis. Help stays one tap away.

## 2026-11-27: Motion that respects reduced motion
- **Decision:** Pages, cards, filter groups and guide questions animate briefly (under half a second). Under `prefers-reduced-motion` every animation and transition is cut to nothing, and Playwright runs with reduced motion.
- **Reason:** Motion makes changes easier to follow, but it must never slow anyone down or make anyone unwell, and accessibility checks must not catch an element halfway through a fade.

## 2026-11-27: Greetings on the home page
- **Decision:** The home page shows "hello" or "good day" in seven languages the directory covers (Tagalog, Ilocano, Cebuano, Kapampangan, Waray, Bikol, English) as decoration, each tagged with its language.
- **Reason:** It says "your language is welcome here" without a paragraph. The greetings are common phrases, but like the Tagalog interface text they should be checked by native speakers before launch.

