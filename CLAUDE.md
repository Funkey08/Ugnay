# CLAUDE.md

Guidance for Claude Code (and humans) working in this repository.

## What this is

Ugnay is an early prototype of a mental health directory for Filipinos in the United States, in their own language. It has four parts: a Python data pipeline that collects and cleans providers from public Philippine sources, Firestore (on the Firebase emulator) as the database, a React web app for the public, and a review console for the team. Read `docs/PRODUCT_SPEC.md` for the why, `docs/BUILD_PROMPT.md` for the build contract, and `DECISIONS.md` for every deliberate deviation.

## Ground rules

1. Never fetch nowserving.ph or any seriousmd.com page from code. Their terms forbid scripts. NowServing data enters only through `data/imports/`.
2. Never work around bot protection: no CAPTCHA solving, stealth browsers, rotating proxies or logins. If a site blocks us, record it and move on.
3. The TherapyRoute and Saya collectors stay disabled until `termsReviewed: true` is set in `config/sources.yaml` by a person who read their terms.
4. Never commit collected data. The repository is public and the data describes real people. Fixtures must be synthetic.
5. Every collected record carries `listing.status = "unclaimed"`, `listing.consentStatus = "not_obtained"` and a consent note naming the source and date. Sample records say they are samples.
6. Never invent data. Unknown values are `null`. Inferred languages are labeled "likely" and never shown as facts.
7. Emulator only (`demo-ugnay`). Do not create real Firebase projects, call paid APIs, or deploy without asking.
8. No AI in visitor-facing features. "Help me choose" is rules-based.
9. Visitor-facing text is plain language: short sentences, no jargon, no em dashes. Tagalog strings are drafts until a native speaker reviews them.
10. Conventional commits (`feat(pipeline): ...`, `fix(web): ...`, `docs: ...`), one commit per logical unit of work.
