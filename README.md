<p align="center"><img src="web/public/brand/ugnay-lockup.svg" alt="Ugnay" width="320"></p>

# Ugnay

Ugnay (Tagalog for "connection") is an early prototype of a mental health directory that helps Filipinos living in the United States find psychiatrists, psychologists, counselors, clinics, support groups and crisis lines that speak their language: Tagalog, Taglish, Ilocano, Cebuano, Hiligaynon, Kapampangan, Waray, Chavacano, Filipino Sign Language, American Sign Language, English and more.

> **In crisis in the US?** Call or text 988. On a call, you can ask for a Tagalog interpreter. Deaf callers can use a videophone. In danger now? Call 911.

The prototype has four parts:

1. **A data pipeline** (`pipeline/`, Python) that collects providers from public Philippine directories, cleans them, joins duplicates, records where every value came from, and flags problems.
2. **Firestore** as the database, run locally on the Firebase emulator. Nothing in this repository talks to a real Firebase project.
3. **A public web app** (`web/`, React) with search, honest language filters, profiles that show where each fact came from, a resources page, a crisis message on every page, an English and draft Tagalog toggle, and a short rules-based guide called "Help me choose".
4. **A team review console** (`/review` in the same app) for merging duplicates, fixing flagged records and recording what a phone call confirmed.

It does not book appointments, take payments, give therapy, diagnose, or use AI to talk with visitors.

Read `docs/PRODUCT_SPEC.md` for the why, `docs/BUILD_PROMPT.md` for the build contract (written under the earlier working name "Kausap"), `DECISIONS.md` for every deliberate choice, and `reports/DEMO.md` for a five-minute demo.

![How data flows from public sources to the site](docs/figures/fig01.png)

## Quick start

You need Python 3.11 or newer, Node.js 22.12 or newer, and Java 21 or newer (for the Firestore emulator). Chrome or Edge is used for the end-to-end tests.

```bash
# 1. Settings
cp .env.example .env                       # then set UGNAY_CONTACT_EMAIL (sent in the collector's User-Agent)

# 2. Pipeline (a virtual environment outside cloud-synced folders is best)
python -m venv ~/.venvs/ugnay
source ~/.venvs/ugnay/bin/activate         # Windows Git Bash: source ~/.venvs/ugnay/Scripts/activate
pip install -e "pipeline[dev]"

# 3. Web app
npm --prefix web install

# 4. Start the emulators (Firestore 8080, Auth 9099, Emulator UI 4000). Leave this running.
npm run emulators                          # keeps data in ./emulator-data between runs; npm run emulators:fresh starts empty

# 5. Data: either the synthetic demo set (no network) ...
ugnay demo
#    ... or real data from the public sources (about 20 minutes, polite one request per second)
ugnay collect --all
ugnay build

# 6. A reviewer account for /review (emulator only; the default password is ugnay-demo-123)
ugnay make-reviewer you@example.org

# 7. The site
npm run web                                # http://127.0.0.1:5173
```

### On Windows PowerShell

The commands above are for bash (macOS, Linux, Git Bash). In PowerShell, steps 1 to 3 are:

```powershell
Copy-Item .env.example .env
python -m venv "$HOME\.venvs\ugnay"          # use $HOME: PowerShell passes a bare ~ to python literally
& "$HOME\.venvs\ugnay\Scripts\Activate.ps1"
pip install -e "pipeline[dev]"
npm --prefix web install
```

Steps 4 to 7 are the same, each in its own PowerShell window: `npm run emulators` in the first; `ugnay demo` and `ugnay make-reviewer you@example.org` in a second (run the `Activate.ps1` line there first); `npm run web` in a third. If PowerShell refuses to run `Activate.ps1`, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.

`ugnay --help` lists every command: `collect`, `build`, `seed`, `demo`, `run-all`, `report`, `export`, `vocab`, `make-reviewer`, `status` and `reference`. The pipeline refuses to write anywhere but a reachable emulator with a `demo-` project ID.

## Look and feel

The site aims to feel warm and calm while staying practical. Everything below lives in `web/src/styles.css` (design tokens at the top) and `web/src/components/Brand.tsx`.

- **Logo.** Two hands in the blue and red of the Philippine flag curve up from one point into a heart and hold the flag's golden eight-rayed sun: care first, then connection ("ugnay"). `scripts/brand/build_logo.py` generates every file in `web/public/brand/` (colour, white and one-ink marks, an app icon, lockups with the outlined wordmark) and the favicon.
- **Colour.** Cream paper, the flag's blue for actions, its gold as the warm accent, and its red kept for crisis help. All text meets WCAG AA contrast.
- **Type.** Fraunces (a soft serif) for headings and Plus Jakarta Sans for text, bundled with the app so no font service sees visitors.
- **Icons.** lucide-react, always next to a text label and hidden from screen readers. The language switch and the Resources and Crisis pages use small drawn US and Philippine flags (Windows does not show flag emoji).
- **Motion.** Pages fade in, result cards rise in one after another when filters change, filter groups fold open smoothly, and Help me choose slides between questions. All of it stops when the visitor's device asks for reduced motion, and the end-to-end tests run that way.
- **Crisis help.** A slim bar on every page with call and text buttons for 988 and 911; on phones it shrinks to one line while screen readers still get the full message.

## Tests

```bash
cd pipeline && pytest                      # 53 offline tests on synthetic fixtures: parsers, normalizers, matching, the full build
cd web && npm test                         # 42 unit tests: search and filters, guide rules, time zones, fees, strings
cd web && npm run test:rules               # 15 security rules tests (needs the emulators running)
cd web && npm run test:e2e                 # 20 Playwright tests with axe accessibility checks (needs the emulators)
cd web && npm run typecheck
```

The rules and end-to-end tests use their own project IDs (`demo-ugnay-rules`, `demo-ugnay-e2e`), so they never touch your local data. The end-to-end tests run the pipeline, so if the `python` on your PATH is not the one with the pipeline installed, set `UGNAY_PYTHON` in `.env`. They use the installed Chrome by default; set `PW_CHANNEL=msedge` for Edge.

## Repository map

```
config/              sources, languages, taxonomy, language inference, guide rules, exchange rates, feature flags
data/reference/      Philippine (PSGC) and US geography, with a README naming each origin
data/seeds/          crisis lines and resources (verified November 2026), PMHA, 15 sample US providers
data/imports/        hand-entered imports (NowServing, PSCAP, verifications); only the templates are committed
docs/                product spec, build contract, figures
pipeline/ugnay/      adapters/ (one per source), normalize/, drafts, match, resolve, flags, build, store, report, cli
pipeline/tests/      offline tests and synthetic fixtures (make_fixtures.py)
web/src/             app, pages, components, lib (search, guide, time, money, locations), i18n, review console
web/tests/           unit, rules and end-to-end tests
firestore.rules      who can read and write what
reports/             data_report.md and exports are written here by the pipeline and never committed
```

## How it works

- **Collect.** One adapter per source reads the public listing (WordPress REST APIs, profile pages, or tables), saves every raw page under `data/raw/` and writes one record per listing. The client identifies itself, obeys robots.txt, waits a second between requests, and stops when a site shows bot protection instead of working around it. It refuses outright to contact NowServing or SeriousMD.
- **Normalize.** Names follow Filipino naming customs (maiden and married surnames, "Ma." for Maria, suffixes and credentials anywhere). Phones become E.164. Addresses are matched against the official PSGC list of regions, provinces and cities.
- **Match.** Duplicates are found within and across sources. Clear matches merge automatically; borderline ones (score 0.80 or more) wait for a person in the review console. A team "different people" decision always wins.
- **Resolve.** Every value is stored as a claim with its source, date and evidence level (verified, self-reported, stated by the source, or inferred). Each field shows the best claim, and every profile field links to its sources.
- **Languages.** No current source lists languages, so the pipeline guesses likely regional languages from where a provider works and labels them "likely". A language becomes "verified" only when the team confirms it, for example by phone. A provider's own word will count as "self-reported".
- **Publish.** The pipeline is the only writer of directory records. The review console writes team claims, flag decisions and match decisions; the next `ugnay build` applies them.

## Current state (November 27, 2026)

The first full collection reached every coverage target in the build contract:

| Source | Listings collected |
|---|---|
| Philippine Psychiatric Association | 468 of 468 |
| MentalHealthPH (both listing types) | 642 |
| Break Your Stigma | 131 of 131 |
| Psychological Association of the Philippines, certified specialists | 85 of 85 table rows |
| TherapyRoute, Saya | built, disabled until someone reviews their terms |
| NowServing, PSCAP | not collected (see below) |

After matching, the directory holds **574 real providers** (472 psychiatrists, 100 psychologists and 2 whose source does not give a profession), **560 organizations** and **15 resources**, plus 15 clearly labeled sample US providers. 95 provider pairs, 168 organization pairs and 6 duplicate hotline listings merged automatically; 13 provider pairs and 29 organization pairs wait for review. 88 percent of real records have a region and 84 percent a city.

What works today: everything in milestones 0 to 6 of the build contract. Milestone 7 (deployment) has not been started on purpose.

Known limits of the data:

- **Languages are guesses.** 77 percent of real providers have at least one likely language and none has a verified or stated one. The language filter says so in every result count.
- **Contacts need checking.** 262 records have a phone or email the parser could not read, 176 have no contact at all, and 726 have not been updated by their source in about 18 months.
- **Almost no US providers yet.** One Philippine Psychiatric Association member lists an address in Arizona. Every other US listing is a made-up sample whose name starts with "Sample" and which always carries a "Sample listing" badge.
- **Some records need a person's eye.** A few organizations created from affiliation text are really an address or a building name, and a few places were matched to the wrong city. The review console is the place to fix them.
- **Licensing across borders is unknown.** Every Philippine-licensed profile says so plainly.

## Current considerations

These are deliberate choices for the prototype that must be revisited before anyone outside the team uses it.

- **Consent.** Providers found in public Philippine directories are listed without asking them first, as the team decided for this prototype. Every such record is marked `unclaimed` and `not_obtained`, with a note naming the source and date. Nothing is published outside the local emulator.
- **No collected data in git.** This repository is public, and the collected data describes real people, so raw pages, records, builds, emulator data and reports are gitignored. Test fixtures are synthetic.
- **Sources we do not touch.** NowServing's terms forbid scripts and it blocks automated browsers, so its data can only come in by hand (`data/imports/`) or through a partnership. PSCAP's directory page was broken when checked, so its list must be requested from PSCAP. TherapyRoute and Saya do state languages, but their collectors stay off until a person reads their terms and sets `termsReviewed: true`.
- **Tagalog text is a draft.** Every Tagalog string is marked `needsReview` and the site says so while any remain.
- **Inferred languages are never shown as facts.** They are dashed, marked "likely", and can be switched off.
- **Rules, not AI.** "Help me choose" follows `config/guide_rules.json`, which clinicians can read and change. Safety always comes first.
- **Privacy.** No accounts for visitors, no analytics, cookies or trackers. The guide stores nothing. Quick feedback stores only the listing's ID, two yes or no answers and the time.
- **Emulator only.** The Firebase project ID starts with `demo-`, which can only talk to the emulator.

## Future considerations

- **Consent and claiming.** Contact every listed provider, explain the project, and let them confirm, correct, claim or remove their listing. Decide whether unclaimed listings may be public at launch.
- **Language verification at scale.** Use the review console's call worklist, provider self-reports through a claim flow, and visitor feedback ("Did they speak your language?") as signals. Turn on TherapyRoute and Saya once their terms allow it, since they state languages.
- **Real US providers.** Partner with Filipino American community health groups, Asian American mental health networks and US clinicians who speak Philippine languages. State licensing boards can confirm licenses.
- **Cross-border licensing and telehealth law.** Get legal advice on whether and how Philippine-licensed clinicians may see clients located in each US state, and show the answer per state. Until then, the site keeps saying it is not known.
- **Clinical safety review.** Have clinicians review the guide's rules, the crisis wording and the escalation paths, in both languages, before any launch.
- **The navigator call-back service.** The "Talk to a person" page is a placeholder behind the `navigatorRequests` flag. Building it means consent, data protection and staffing.
- **NowServing and PSCAP.** Seek a data partnership with NowServing and request PSCAP's list of child and adolescent psychiatrists.
- **Better locations.** Add barangays and map coordinates (with care, since home-based practices must not be pinned), and sort by real distance.
- **Search at scale.** The browser search handles a few thousand records well. A hosted search index or a static JSON snapshot behind a CDN is the upgrade path.
- **Deployment.** A real Firebase project with App Check, rate limits, backups, monitoring, a privacy policy and a removal process. Ask the team first; nothing is deployed today.
- **Other languages and countries.** The data model already separates language packs (`config/languages.yaml`, the `tl.json` strings) from host-country details, so the same core can serve Filipinos elsewhere or other diaspora communities.
- **AI, later and carefully.** Any AI help (for example drafting reviewer notes, or triage) should start in the team console, behind guardrails and human review, never in front of visitors in crisis.
- **User research.** No visitors have tested this yet. Test the guide and the language labels with Filipino caregivers and OFW families, on phones, in Tagalog and English.

## License

No license has been chosen yet. Until one is added, all rights are reserved by the authors.
