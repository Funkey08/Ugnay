> **Note for this repository.** This product spec was written on November 27, 2026, when the working name was *Kausap*. The platform is now called **Ugnay** (Tagalog for "connection" or "link"). Real practitioners' names used as examples in the original have been replaced with fictional ones. The original, with figures and cited sources, lives in the team's OneDrive.

# Kausap: finding mental health care in your own language

*Product spec for an early prototype, prepared by Franco Miguel Valencia with Yves Miel Zuñiga, November 27, 2026. Kausap is a working name.*

## 1. The product in one page

### What we are building

The product is a searchable directory that helps Filipinos living in the United States find mental health care in a language they are comfortable in. It gathers psychiatrists, psychologists, counselors, clinics, support groups and crisis lines from several public sources into one database, removes duplicates, records where every piece of information came from, and marks what has and has not been checked. In front of the directory sits a short guide called "Help me choose", which asks a few plain questions and points an overwhelmed person toward the kind of help that fits, before they face a long list of names.

The working name in this document and in the build prompt is **Kausap**, a Tagalog word for the person you are talking with. It is only a placeholder; we have not checked trademarks or domain names.

### Who it is for

The users are Filipinos in the United States: immigrants, overseas Filipino workers (OFWs) on work visas, students, caregivers, and their families. The Department of Foreign Affairs (DFA) estimates that about 4.4 million Filipinos live in the United States.[19] About 2.0 million people age five and older speak Tagalog at home, which makes it the third most common non-English language in the country, and 41.3 percent of them live in California.[15] California has 813,632 Tagalog speakers, Texas 115,320 and Nevada 103,661.[15]

One more number shapes the product. Among people who speak Tagalog at home, 71.7 percent say they also speak English very well.[15] By our own arithmetic, that still leaves a little over half a million people who are less comfortable in English. So the product serves two groups at once. For the smaller group, being able to talk in Tagalog, Ilocano or another Philippine language is a necessity. For the larger group, it is a preference: they want someone who understands Filipino family life, faith and expectations without needing them explained, and who can switch into Taglish when the feeling is easier to say that way.

### What the first prototype does

1. Collects as many providers as possible from every usable source in Chapter 4, removes duplicates, and stores everything in Firebase with its source and date. As you decided, consent is set aside for the prototype; every collected record carries a note saying it was listed from a public source without the provider's consent.
2. Lets anyone search and filter by language, type of help, concern, online or in person, nested location, cost, evening availability in their own time zone, and accessibility.
3. Shows a profile for each provider or organization, where every field says how we know it.
4. Offers the "Help me choose" guide, which starts with a safety question.
5. Lists crisis lines and other resources, with a crisis message on every page.
6. Gives our team a review console to approve merges, fix flagged records, and record what a call or email confirmed.

### What it does not do

It does not book appointments or take payments; people contact providers through the provider's own phone, email or booking page. It does not offer therapy, diagnose, or use AI to talk with users about their mental health. It is not a crisis service; it points people to 988 and to emergency services. It does not collect personal information from visitors in the prototype.

## 2. What we learned while cleaning up the notes

Turning the notes into a buildable plan meant checking each source and each assumption. Eight findings change the plan, and they are worth reading before the details.

1. **NowServing already markets this idea to Filipinos abroad.** Its "Filipino Therapist Online" page says it is "available worldwide via telehealth" and invites people to "book a session online from anywhere in the world", claiming users in more than 40 countries.[1] So we are not the first to connect overseas Filipinos with Filipino therapists. Our difference has to be what a single booking platform does not do: combining many sources, including free and community services; verifying languages provider by provider, including regional languages and sign language; adding US-specific information such as time zones and state licensing; and guiding people who do not know where to start. NowServing could also become a partner rather than a competitor.
2. **We should not scrape NowServing.** Its terms say "You will not use robots or scripts with the Website" and that it is "for your own personal non-commercial use only".[2] When we opened it with an automated browser, even on our own computer, it returned "Request blocked". This is separate from the consent question you set aside, because it concerns our own legal exposure to NowServing. Its records should come through a partnership or be typed in by hand for the demo.
3. **MentalHealthPH is Yves's own organization.** Yves co-founded MentalHealthPH,[9] so its directory can probably come to us as a direct export instead of a scrape. The directory publishes a sitemap of its listing pages.[4] We counted 637 listings, and most are facilities, hotlines and support groups rather than individual clinicians. It has tags for Deaf-inclusive services and for people with visual impairment,[5] and categories for crisis hotlines and support groups.[6] When we pulled every listing on November 27, though, only one carried the Deaf-inclusive tag, and 127 listings had a twin with the same name apart from a "-2" or "-3" at the end of its web address, which suggests duplicates inside the directory itself (our counts).
4. **The Philippine Psychiatric Association (PPA) is the best source of psychiatrists.** Its public directory lists 468 psychiatrists,[10] which is the largest set of named individuals among the sources we can use. We added it to your list, together with four more directories found while looking for as many doctors as possible (Section 4.1).
5. **None of the four sources in your notes records which languages each provider speaks.** Language is the heart of the product, so this is the biggest data gap. Two smaller platforms do record it. Saya, an online platform of Philippine psychologists, says its "Sessions are available in English, Filipino, Bisaya, Ilonggo, and other Philippine languages", and publishes each psychologist's languages in machine-readable form.[27] Across its 29 psychologists, we counted 27 who list Filipino, 9 Bisaya, and one each for Ilonggo, Waray and Chavacano. TherapyRoute shows languages such as "English, Tagalog" on each therapist's card.[26] Even with these, most records will have no stated language, so the prototype ships the language filter with honest labels ("likely", "stated by source", "verified"), and the review console lets the team record confirmed languages one provider at a time.
6. **Licensing may decide the whole model.** The American Psychological Association (APA) says psychologists "must be licensed in the state where the patient is located at the time of the telehealth session".[16] California's Board of Behavioral Sciences likewise requires a California license to provide therapy to clients located in California.[17] Most providers we can collect are licensed in the Philippines. Whether they may treat someone sitting in California is the most important open question, and Chapter 9 explains how the prototype handles it.
7. **The same doctor appears many times.** Of the 69 individual psychiatrists in the Break Your Stigma directory, 41 match a PPA member on first and last name, and 56 share a surname with one (our counts). The PPA list itself contains 23 names that appear more than once, including the same woman under her maiden-and-married name ("Maria Clara Reyes-Santos") and a shortened form ("Maria C. Santos"). Collecting as many doctors as possible therefore makes careful matching essential, and the matching rules must understand Filipino naming customs (Section 6.1).
8. **Time zones work in our favor.** Manila is 13 to 16 hours ahead of the continental United States, depending on the zone and the season. A session at 6 pm in Los Angeles in December is 10 am the next day in Manila, which is ordinary clinic time. The app should show every time in the user's own time zone and make that convenience visible.

## 3. From notes to decisions

**Table 3.1.** Each note, what it means for the prototype, and whether it is settled.

| Your note | What we will build | Status |
|---|---|---|
| An app like NowServing: a database of psychiatrists and therapeutic resources | A search directory, not a booking platform. Three kinds of record: providers (people), organizations (clinics, hospitals, groups) and resources (crisis lines, support groups, community help). Contact and booking happen on the provider's own channel. | Proposed |
| Build the database from all the repositories, deduplicate, convert into resources | A re-runnable pipeline: collect, normalize, match and merge duplicates, resolve each field, flag problems (Figure 1). | Decided |
| Search by specialty, link, availability, cost, description | Filters for all of these, plus language, type of help, location and accessibility. We read "link" as the booking or contact link. | Decided |
| OFWs, immigrants and others in the US should talk to these providers | US-based users first. Most collected providers are licensed in the Philippines, which raises the licensing question in Chapter 9. | Open |
| A validator for which languages providers speak, including accessibility for deaf and mute people | Every language is stored with its evidence and source (Section 5.4). Accessibility gets its own fields: sign language (Filipino Sign Language and American Sign Language), text-based sessions, captions, step-free access. In the app's wording we suggest "Deaf, hard of hearing and non-speaking". | Decided; verification method open |
| Local doctors: placeholders for now | We read "local" as US-based providers. The prototype has about 15 sample listings with obviously fake names, a "Sample listing" badge, and no real people. Chapter 4 lists where real US data could come from later. | Please confirm |
| Also create a list of other resources, including... | The note stops mid-sentence. We propose crisis lines, support groups, community organizations, government offices and help for family in the Philippines, and seed the ones we could verify (Section 4.4). | Please finish the list |
| Can we include people who have not consented? | Set aside for the prototype, as you decided, and the goal is to collect as many doctors as possible. Every collected record carries a listing status of "unclaimed", a consent status of "not obtained", and a consent note naming the public source and date. Revisit before any public launch. | Deferred, tracked in data |
| Sources: MentalHealthPH, PMHA, NowServing, PAP | MentalHealthPH by export or its public interface; the Philippine Mental Health Association (PMHA) as one organization record; NowServing by partnership or hand entry only; the Psychological Association of the Philippines (PAP) certified lists by scraping. We add the PPA, Break Your Stigma, TherapyRoute and Saya, and ask PSCAP for its list. | Decided |
| Tie each language to its source, verify source quality, store in Firebase | Field-level "claims" (Section 5.3) and a source-quality ranking per field (Section 6.2), stored in Firestore. | Decided |
| Cross-reference each individual; keep information accurate and current | Matching across sources, conflict flags, freshness rules, and team verification. Software cannot guarantee accuracy; it can show its evidence and its dates. | Decided |
| Flag therapists without a location tag | A "missing location" flag, plus a "missing coordinates" flag, because many MentalHealthPH entries store their coordinates as 0, 0. | Decided |
| Sort by location, as specifically as possible, with nested addresses | Country, then region or state, then province or county, then city, then barangay or neighborhood, each with an official code (Section 5.2). | Decided |
| A field for whether a language is spoken, and its source | Part of the language claim model (Section 5.4). | Decided |
| Times available, and which other fields we are neglecting | An availability model tied to time zones, and the list of missing fields in Section 5.5. | Decided |
| Therapy specialties | One controlled list of specialties and concerns; each source's terms are mapped onto it. | Decided |
| A placeholder filter to narrow by language | Built now, with labels that say how sure we are (Figure 3). | Decided |
| People are overwhelmed; add a human or AI layer first | "Help me choose": a short rules-based guide now, a "talk to a person" request that is switched off by default, and AI only later and with guardrails (Chapter 8). | Proposed |

### Three people we are designing for

These are illustrative composites, not research findings, and they should be replaced with real interviews.

- **Lourdes, 61, a caregiver in Daly City, California.** She is most comfortable in Ilocano and Tagalog, uses Facebook on her phone, has no insurance that covers therapy, and can only talk on Sundays or late evenings. She needs low-cost help in her language, and she needs the first step to feel safe and simple.
- **Paolo, 29, an intensive care nurse in Houston on a work visa.** He speaks English fluently but wants a therapist who understands family pressure and the duty to send money home. He wants online sessions in the evening and can pay a moderate fee.
- **Grace, 35, a Deaf Filipino American in Las Vegas.** She uses American Sign Language and some Filipino Sign Language. She needs a provider who signs, works with an interpreter, or offers text-based sessions.

## 4. Data sources

### 4.1 The sources in your notes, and five more

**Table 4.1.** What each source offers and how the prototype gets it.

| Source | What it contains | How to get it | Main limits |
|---|---|---|---|
| MentalHealthPH directory | 637 listings of facilities, hospitals, hotlines and support groups, with services, payment, delivery mode, MHPSS level, address, phones, emails and inclusivity tags. | Best: an export from Yves. Otherwise: the site's public WordPress interface lists every listing with its categories and last-modified date, and each listing page carries a structured record with contacts and address. | Mostly organizations, not individual clinicians. No languages. Many coordinates missing. |
| Philippine Psychiatric Association (PPA) | 468 psychiatrists with membership tier, training institution, and for many, clinic and hospital affiliations, addresses and phones. | Public WordPress interface plus profile pages. | Not every profile has a location. No languages, fees or availability. |
| Psychological Association of the Philippines (PAP), certified specialists | Names of psychologists certified in assessment, clinical, counseling, developmental and other specialties, by certification period. | Plain HTML tables on one page. | Names only, sometimes with emails on older lists. Duplicates within lists. |
| NowServing | Psychologists and psychiatrists with credentials, specialties, fees and schedules; it reports more than 310 psychology specialists.[3] | Not scraped. Partnership or data feed through Yves's network; for the demo, a small hand-entered file. | Terms forbid robots and scripts; bot protection blocks automated browsers. |
| Philippine Mental Health Association (PMHA) | One national nonprofit that provides mental health services through education, advocacy, intervention and research.[23] | One hand-written organization record with its source link. | Not a directory of individuals. |
| Philippine Society for Child and Adolescent Psychiatry (PSCAP) | Child and adolescent psychiatrists. Search-engine copies of its directory show clinic addresses, phone numbers and clinic hours. | Ask PSCAP for its list. On November 27 its directory page showed an unfinished placeholder instead of listings. | Size unknown. Many members are probably also in the PPA. |
| Break Your Stigma | 131 listings: 69 psychiatrists and 33 psychologists in individual practice, 14 psychology groups and 12 psychiatric hospitals, with phones, emails and addresses (our count). | Public WordPress interface, the same kind as MentalHealthPH's. | 130 of 131 listings were last updated in 2021, so contacts may be stale. |
| TherapyRoute | 23 therapists in the Philippines, with profession, format, specialties, languages and city.[26] | Public listing pages, after a terms check. | Small. A commercial platform whose terms we have not read. |
| Saya | 29 Philippine psychologists, all licensed, each with specialties and languages in machine-readable form.[27] | Public listing page, after a terms check; a partnership would be better. | Small. A commercial platform whose terms we have not read. |

The MentalHealthPH directory describes itself honestly: its entries "are compiled through the help of volunteers, partner organizations, and government agencies", and each listing records an MHPSS level (the mental health and psychosocial support level, from basic support to specialized care) and a mode of payment.[7] In the sitemap we downloaded, 35 listings were last modified in 2023, 404 in 2024, 134 in 2025 and 64 in 2026 (our count), so the last-modified date is a useful first signal of freshness. The PPA's psychiatrist listings show membership tier and institution,[11] and some profiles add clinic and hospital affiliations.[24]

We checked each site's robots.txt file on November 22 and 27, 2026. All of these sites allow crawling of their public pages in robots.txt, but we did not review the terms of use of any of them except NowServing, whose terms forbid scripts. Because of that, we recommend a short terms check before collecting from the two commercial platforms, TherapyRoute and Saya; the build prompt builds their collectors but leaves them switched off until someone records that the terms were checked. Break Your Stigma also gives a warning that matters for US users: "If you are seeking help outside of the Philippines, please consider reaching out to a professional in your area."[25]

### 4.2 How many doctors we can expect

**Table 4.2.** Records available from each source, counted on November 22 and 27, 2026 (our counts).

| Source | Records | Individual clinicians | Notes |
|---|---|---|---|
| PPA | 468 | 468 psychiatrists | Tiers: 261 fellows, 80 life fellows, 61 associates, 38 diplomates, 25 regular members. 389 have a location tag. 23 names repeat. |
| MentalHealthPH | 637 | Few | Mostly organizations. 127 likely internal duplicates. Only 59 carry a region tag in the data interface, so location must come from each listing's address. |
| Break Your Stigma | 131 | 102 | 41 of its 69 psychiatrists match a PPA name. |
| PAP certified lists | 85 rows | About 69 distinct names | 41 rows include an email. |
| Saya | 29 | 29 psychologists | All with languages. |
| TherapyRoute | 23 | 23 | With languages. |
| NowServing | More than 310 psychology specialists[3] | Not collected | Partnership or hand entry only. |
| PSCAP | Unknown | Unknown | Ask PSCAP. |

Adding the clinicians and subtracting the overlaps we measured, we roughly estimate 550 to 650 distinct clinicians and about 500 distinct organizations for the first database, before NowServing or PSCAP. The real number will come from the pipeline's data report. It is a useful start, but it is small next to the 2.0 million Tagalog speakers in the US,[15] and almost all of these clinicians are licensed in the Philippines, which is why Section 4.3 and Chapter 9 matter.

### 4.3 Where real US providers could come from later

The prototype uses placeholders for US-based providers, but real sources exist. The Asian Mental Health Collective says its directory features more than 3,000 Asian therapists.[21] Inclusive Therapists has a Tagalog and Filipino filter.[22] Therapinay lists therapists and healers for Filipino people,[20] and it shows why we need a profession and license field: next to licensed marriage and family therapists, it lists a psychic medium and a chiropractor.[20] Each of these should be approached as a partner, or have its terms checked, before any data is collected.

### 4.4 Resources we can seed now

**Table 4.3.** Verified resources for the first seed file.

| Resource | Who it is for | What we verified |
|---|---|---|
| 988 Suicide and Crisis Lifeline | Anyone in the US in crisis | Call, text and chat in English and Spanish; calls with interpreters in more than 240 languages; Deaf and hard of hearing callers can dial 988 on a videophone to reach counselors who sign in American Sign Language.[14] Its Tagalog page explains that interpretation is available 24 hours a day by voice call only.[13] |
| National Center for Mental Health (NCMH) crisis hotline | Family members in the Philippines | Listed by MentalHealthPH as the DOH-NCMH 24/7 crisis hotline, 0917-899-8727,[7] for people in crisis or at risk of suicide.[8] The same page lists 1553 and (02) 7-989-8727. |
| MentalHealthPH crisis hotlines and support groups | People in the Philippines, and families | Imported from the directory's own categories.[6] |
| 911 | Immediate danger in the US | Standard emergency number. |

Your note about other resources stopped mid-sentence. We propose adding Filipino American community organizations, Philippine consulates in the US, legal aid for workers on visas, and grief and caregiver support groups, once you tell us which ones you had in mind.

## 5. What we store

### 5.1 Three kinds of record

**Providers** are individual people: psychiatrists, psychologists, counselors, social workers and others. **Organizations** are clinics, hospitals, government health offices, nonprofits and support groups; a provider can be linked to several. **Resources** are things people use without booking a professional: crisis lines, support groups, community organizations and information pages.

Behind these, the database keeps four supporting kinds of record. **Sources** describe where data comes from and how much we trust each source for each kind of field. **Source records** are the raw pages or files we collected, saved with their dates, so any value can be traced back. **Claims** are individual statements such as "this provider's city is Quezon City, according to the PPA, as of November 22". **Flags** are problems the pipeline or the team has found.

### 5.2 Location, nested and sortable

Every address is broken into levels: country; region or state; province or county; city or municipality; barangay or neighborhood; then the street address and postal code. Each level carries an official code where one exists: for the Philippines, the Philippine Standard Geographic Code (PSGC) published by the Philippine Statistics Authority; for the US, state and county codes. Storing both the names and the codes lets the app sort and filter at any level, and lets two differently spelled addresses be recognized as the same place. A record that offers only online sessions is marked as online-only rather than flagged as missing a location. Coordinates are kept only when they are real; the pair 0, 0 counts as missing.

### 5.3 Every value remembers where it came from

Your note asked us to tie each language to its source. We extend that to every field. Each value is stored as a claim with five parts: the value, the source record it came from, the date it was observed, the kind of evidence, and the tool or person that extracted it. When two sources disagree, both claims are kept; the app shows the best-supported one and the profile's "How we know this" panel shows the rest. When a team member confirms something by phone, that becomes a new claim with the strongest kind of evidence, without erasing the old ones.

### 5.4 Languages and accessibility

Each language a provider may speak is stored as a claim with an evidence level. The app shows these levels, from strongest to weakest:

1. **Verified:** a team member confirmed it, for example by speaking with the provider in that language.
2. **Self-reported:** the provider said so after claiming their profile (a later feature).
3. **Stated by source:** a source lists the language for that specific provider, as Saya and TherapyRoute do.
4. **Likely:** inferred, for example English and Filipino for a clinician practicing in the Philippines, or Kapampangan as a possibility for one practicing in Pampanga. These are hints, never facts.
5. **Unknown.**

Languages use standard ISO 639-3 codes, so the same model works for Vietnamese or Spanish later. Taglish is stored as comfort with mixing Tagalog and English rather than as a separate language. Sign languages are languages in this model: Filipino Sign Language and American Sign Language. Accessibility adds text-based sessions, captioned video, working with interpreters, step-free physical access, and support for people with visual impairment, together with MentalHealthPH's inclusivity tags where they exist.

Because almost no language data is verified yet, the prototype's language filter includes "likely" matches by default and says so plainly, as Figure 3 shows. Once enough verified data exists, the default should switch to verified and stated languages only.

### 5.5 Fields we were neglecting

Your note asked which fields besides availability we were missing. These are the ones we recommend, in rough order of importance for Filipinos in the US.

1. **Time zone and evening availability**, stored in the provider's time zone and shown in the user's, including the change of date.
2. **Licensing:** where the provider is licensed, the license type and number, its status, and whether they may legally see a client in the user's state (unknown for now).
3. **Profession**, separate from specialty: psychiatrist, psychologist, psychometrician, guidance counselor, licensed therapist, social worker, and others. Only psychiatrists prescribe medication, so this matters to the guide.
4. **Session format:** video, phone, text or chat, in person.
5. **Accessibility,** as in Section 5.4.
6. **Populations served:** children, teenagers, adults, older adults, couples and families, migrants and OFWs, LGBTQ+ people, people living with HIV.
7. **Approaches,** such as cognitive behavioral therapy (CBT).
8. **Cost:** amount, currency and type of session; sliding scale or free; payment methods that work from the US; insurance for US providers. NowServing says most psychologists on its platform charge 1,000 to 3,500 pesos per consultation.[3]
9. **Accepting new clients,** and waitlist.
10. **Provider gender,** self-reported only, because some users have a preference.
11. **Booking link and contact channels,** including the preferred one.
12. **Affiliations** with organizations.
13. **Years of experience.**
14. **Record information:** sources, first and last seen, last verified, completeness, flags, and whether it is a placeholder.
15. **Listing and consent status,** as you asked: a listing status ("unclaimed" for everything we collect), a consent status ("not obtained"), and a consent note such as "Listed from the PPA public directory on November 27, 2026 without the provider's consent. Prototype only; review before any public launch." Placeholder records say "sample, not a real person" instead.

For organizations we also keep classification (government, private, nonprofit), services, MHPSS level, delivery mode, payment options and inclusivity tags, which MentalHealthPH already records.

## 6. How the data is checked

### 6.1 The pipeline

![Figure 1](figures/fig01.png)

*Figure 1. How data flows from sources to the app. Each source feeds a five-step pipeline that runs on our own machine and can be re-run at any time. The results go to Firestore. The public app shows only published records, and the team review console works through the flag and merge queues and sends verified claims back into the field-resolution step.*

The pipeline has five steps.

1. **Collect.** Each source has its own small adapter. Adapters fetch politely, at about one request per second, identify our project in the request, respect robots.txt, and save each raw page or file with its date.
2. **Normalize.** Names lose titles and credentials and are put in one order. The PPA writes some names as "Dela Cruz, Juan Santos",[24] while other sources write first names first, so this step matters. Phone numbers become international format; addresses are split into the nested levels of Section 5.2.
3. **Match and merge.** Records that describe the same person or organization are linked. The PAP's own list contains the same name twice in a row,[12] and the same psychologist appears as "Ana Liza S. Bautista" on one list and "Ana Liza Bautista" on another.[12] Filipino naming customs make this harder than in many countries. The middle name is usually the mother's maiden surname and is often shortened to an initial; married women may keep their maiden name, take their husband's, or join both with a hyphen; "Ma." stands for "Maria"; and many people go by a nickname. The matcher therefore compares first names, every surname a person might use, middle initials, credentials, emails, phone numbers and affiliations, not just the full name. Matches that share an email or phone number, or whose names agree closely and share a city or affiliation, merge automatically. Weaker matches go to a review queue, and every merge can be undone.
4. **Resolve each field.** For each field, the app picks the claim with the strongest evidence, from the most trusted source for that field, observed most recently. Ties and disagreements raise a flag.
5. **Flag.** The flags in Table 6.2 are attached to records for the review console.

### 6.2 Which source to trust for which field

A source can be strong for one field and weak for another. A professional association is a good authority on who its members are, but a booking platform is better on fees and schedules, because providers update those themselves. The prototype therefore ranks sources per field rather than overall.

**Table 6.1.** Source ranking by field (higher in the list wins).

| Field | Ranking, strongest first |
|---|---|
| Identity and profession | Regulator (manual license check), then professional association (PPA, PAP), then booking platform, then curated directory (MentalHealthPH), then community directory |
| Contact and address | Team verification, then booking platform, then curated directory, then professional association |
| Fees and availability | Booking platform (partner or hand-entered), then the provider's own website, then team verification |
| Services, payment and inclusivity for organizations | Curated directory, then the organization's own website |
| Languages | Team verification, then self-report, then a source that names the language for that provider, then inference |

**Table 6.2.** Flags the pipeline raises.

| Flag | Meaning |
|---|---|
| Missing location | No city or region, and not marked online-only (from your notes) |
| Missing coordinates | Coordinates absent or 0, 0 |
| No contact | No phone, email, website or booking link |
| Possible duplicate | A weaker match waiting for review |
| Conflicting values | Two sources disagree on a field such as phone or city |
| Stale | Not seen or verified for more than 18 months |
| Language unverified | No verified or stated language yet |
| License not verified | Profession or license not checked against a regulator |
| Licensed elsewhere | Licensed outside the user's state; legal status unknown |
| Non-clinical listing | A listing that is not a licensed mental health professional |
| Invalid phone or email | Fails format checks |
| Sample listing | A placeholder, never counted as real data |
| Unclaimed, no consent | Collected from a public source without the provider's consent (informational) |

## 7. What the visitor sees

![Figure 2](figures/fig02.png)

*Figure 2. What a visitor can do. A crisis message appears on every page. From the home page, an overwhelmed visitor can take the short guide, which asks about safety first; anyone can also browse directly. Both paths lead to filtered results and to profiles that explain where each fact came from. People contact providers on the providers' own channels and can tell us whether a listing worked.*

**Home page.** Two doors, "Help me choose" and "Browse", in plain English with a Tagalog toggle. The Tagalog text must be reviewed by a native speaker before anyone outside the team sees it.

**Search and filters.** Language, type of help, what is going on, format, nested location, cost, "available in my evening", and accessibility (Figure 3). Fees appear in their original currency with an approximate dollar amount labeled as approximate. Times appear in the visitor's time zone.

![Figure 3](figures/fig03.png)

*Figure 3. Wireframe of the search page. The language filter exists from day one and says how much of the data is verified. Each result shows its language evidence, licensing location and sources. Placeholder providers carry a "Sample listing" badge. Names and numbers in the wireframe are illustrative.*

**Profiles.** Every field shows a small "How we know this" link that opens the source, the date, and whether a person verified it. Profiles of Philippine-licensed providers state where they are licensed and that their ability to see clients in the visitor's state is unknown.

**Resources.** Crisis lines, support groups, community organizations and help for family in the Philippines, from Section 4.4.

**Quick feedback.** After someone views a profile, a small prompt asks whether the listing worked and whether the provider spoke their language. Answers go to the review console. In the prototype these are stored without any identifying information.

**Review console.** A password-protected page for the team, with queues for flags and possible duplicates, side-by-side comparison of records, and a form to record what a call or email confirmed.

## 8. The guidance layer: "Help me choose"

Your notes raised the idea of a human or AI step before the directory, because people are overwhelmed. We recommend building it in three stages.

**Stage 1, in the prototype: a short rules-based guide.** It asks about five questions in plain language. The first is always about safety: "Are you thinking about ending your life, or are you in danger right now?" A "yes" goes straight to the crisis page. The rest ask which language the person wants to talk in, what is going on (stress, sadness, worry, family problems, grief, trauma, alcohol or drugs, confusing thoughts, or "I just want to talk to someone"), whether they want talk therapy, medication, both or are unsure, whether they prefer online or in person and which state they are in, and their budget. Fixed rules turn the answers into a recommendation such as "a psychologist who speaks Tagalog, online, in your evening", explain in one or two sentences what that kind of professional does, and open the matching search. Someone who wants medication or describes confusing thoughts is pointed toward a psychiatrist; someone who mostly wants to talk and has no budget is shown support groups and low-cost options alongside professionals. Because the rules are written down, Yves and clinicians can review every path before anyone uses it.

**Stage 2: a person.** A "Talk to a person" option lets someone request a short call with a trained navigator, perhaps from MentalHealthPH's volunteer network. In the prototype it is a placeholder, switched off by default, because collecting contact details from people in distress needs a staffing plan and privacy safeguards first.

**Stage 3, later: AI with guardrails.** An AI model could let people describe their situation in their own words, in any language, and translate that into the same structured answers, while the written rules still make the recommendation. It must say clearly that it is an AI, must not diagnose or counsel, and must send anyone at risk to the crisis page. As of July 2026, four states (Illinois, Nevada, Rhode Island and Maine) ban AI from delivering therapy to the public, and New York, California and Nebraska add crisis-referral rules.[18] Nevada has 103,661 Tagalog speakers,[15] so this is a practical constraint, not a distant one.

## 9. Open questions and risks

1. **Licensing across borders.** If Philippine-licensed providers cannot legally treat clients located in California, Texas or Nevada,[16][17] the product's value for US users shifts toward US-licensed Filipino and Tagalog-speaking clinicians, toward community and free resources, and toward helping families in the Philippines. The prototype handles this honestly by showing where each provider is licensed and marking "can serve clients in your state" as unknown. This needs advice from a lawyer who knows telehealth law before any public launch.
2. **Terms of use of other platforms.** NowServing's terms forbid scripts,[2] and we have not read the terms of TherapyRoute or Saya. Collecting from them without checking could create legal exposure that has nothing to do with provider consent.
3. **NowServing: partner or competitor.** A data partnership would solve the hardest data problem (fees, schedules and specialties), and NowServing already wants to reach Filipinos abroad.[1] The question is what we offer them in return.
4. **Accuracy and liability.** A wrong phone number on a mental health directory is more than an inconvenience. The flags, dates and "How we know this" panels reduce the risk; a clear disclaimer and a fast correction process are also needed.
5. **Consent,** deferred by decision and tracked in every record.
6. **Paying across borders.** A person in the US may not be able to use the payment methods a Philippine clinic accepts. The cost fields record payment methods so this can be checked.
7. **Safety.** The product is not a crisis service. Every page carries the crisis message, and the guide asks about safety first.
8. **Language verification takes people.** Confirming languages for hundreds of providers means calls and emails. A volunteer script and a target, such as the 100 most relevant providers first, will make it manageable.

## 10. Build plan

### Milestones

**Table 10.1.** Milestones for the prototype, each ending with something we can check.

| Milestone | What gets built | How we check it |
|---|---|---|
| 0. Setup | Code repository, the Firebase emulator (a local copy of Firebase that needs no account), tests, and a decision log | The empty app and the emulator both start |
| 1. Data model and seeds | The record types and lists of this document; resources; PMHA; 15 sample US providers | A seed command loads everything and prints counts |
| 2. Source adapters | MentalHealthPH, PPA, PAP and Break Your Stigma collectors; TherapyRoute and Saya collectors switched off until their terms are checked; a file importer for NowServing, PSCAP and other hand-entered data | A short run per source, then a full run, with a data report |
| 3. Cleaning and matching | Normalizing, matching, field resolution and flags | A report with merge counts, flag counts and 20 sample merges to spot-check |
| 4. Public app | Home, search, filters, profiles, resources, crisis message, time zones, Tagalog toggle | Our checklist plus an automated accessibility score |
| 5. Guide | "Help me choose", with the safety path and the switched-off request form | Tests for every path, including the crisis path |
| 6. Review console | Flag and merge queues, record comparison, verification form | A team member fixes a flag and confirms a language end to end |
| 7. Deployment | Only after we ask: putting it online | Decided later |

### A five-minute demo for Yves

1. Open the home page and read the crisis message aloud.
2. Take "Help me choose" as Lourdes: Ilocano or Tagalog, family stress, talk therapy, online, Sundays, low cost. Read the recommendation.
3. In the results, show which languages are "likely" and which are verified, and the evening times shown in California time.
4. Open a profile and its "How we know this" panel.
5. Open Resources and show 988's Tagalog interpretation and videophone access.
6. Open the review console: merge the duplicate PAP entry, fix a "missing location" flag, and record a verified language.
7. Close with the data report: how many records, from which sources, how many merged, and how many still need checking.

## 11. Questions for Yves

1. Can MentalHealthPH share an export of its directory, and could updates flow both ways?
2. Can you introduce us to SeriousMD or NowServing about a data partnership or referral arrangement?
3. Would the PPA, PAP or PSCAP share member information directly, including languages spoken, or help us ask members to claim their profiles?
4. Would Saya, which already records languages for each psychologist, be open to a partnership?
5. Who could advise us on whether Philippine-licensed clinicians can see clients in US states, and in which forms?
6. Which US organizations would be good partners: Filipino American community groups, Philippine consulates, or directories such as the Asian Mental Health Collective?
7. Could MentalHealthPH volunteers help verify languages by phone, and later serve as navigators?
8. Which US cities should the first version focus on? California holds 41.3 percent of Tagalog speakers,[15] so the San Francisco Bay Area and Los Angeles are natural starting points.
9. What did you have in mind for the unfinished list of other resources?

## 12. How to use the companion prompt

The folder also contains **Claude Code Prompt - Kausap Prototype.md**. To use it, create an empty folder, copy the prompt into it as PROMPT.md, copy this document's markdown version into a docs folder as docs/PRODUCT_SPEC.md, open Claude Code in that folder, and say: "Read PROMPT.md and do Milestone 0, then stop." The prompt tells Claude to work one milestone at a time, to stop after each so we can check the result, and to ask before installing paid services or putting anything online. Everything through Milestone 6 runs on the Firebase emulator, so no Firebase account or billing is needed until we choose to deploy.

### Glossary

- **Claim:** one statement about one field of one record, with its source, date and kind of evidence.
- **Deduplication (entity resolution):** recognizing that several records describe the same person or organization.
- **Firebase emulator:** a copy of Firebase that runs on our own computer for building and testing.
- **Firestore:** Firebase's database, where the records live.
- **ISO 639-3:** the international list of three-letter language codes.
- **MHPSS level:** the mental health and psychosocial support level, from basic community support (level 1) to specialized mental health care (level 4).
- **PSGC:** the Philippine Standard Geographic Code, the official codes for regions, provinces, cities and barangays.
- **Provenance:** the record of where a piece of information came from.

## Sources

[1] https://nowserving.ph/filipino-therapist-online — NowServing: Filipino Therapist Online (accessed November 2026)  
[2] https://nowserving.seriousmd.com/terms-of-use — NowServing Terms and Conditions  
[3] https://nowserving.ph/psychology — NowServing: Psychology specialty page  
[4] https://mentalhealthph.org/listings_dir_ltg-sitemap.xml — MentalHealthPH: directory listing sitemap  
[5] https://mentalhealthph.org/listings_dct_tags-sitemap.xml — MentalHealthPH: directory tags sitemap (deaf-inclusive and other inclusivity tags)  
[6] https://mentalhealthph.org/listings_dir_cat-sitemap.xml — MentalHealthPH: directory categories sitemap  
[7] https://mentalhealthph.org/directory/listing/exalt-psychological-clinic-and-consultancy — MentalHealthPH: example directory listing (Exalt Psychological Clinic and Consultancy)  
[8] https://mentalhealthph.org/help — MentalHealthPH: Emergency Help (NCMH crisis hotline)  
[9] https://unitedgmh.org/about/who-we-are — United for Global Mental Health: Who We Are  
[10] https://philippinepsychiatricassociation.org/all-listings — Philippine Psychiatric Association: All Listings (Find a Psychiatrist)  
[11] https://philippinepsychiatricassociation.org/ — Philippine Psychiatric Association: an example psychiatrist listing (profile link withheld in this public copy)  
[12] https://www.pap.ph/certified — Psychological Association of the Philippines: Certified Specialists  
[13] https://988lifeline.org/interpretation-services/tagalog — 988 Lifeline: Mga Serbisyo para sa mga nagsasalita ng Tagalog  
[14] https://www.samhsa.gov/mental-health/988/faqs — SAMHSA: 988 Frequently Asked Questions  
[15] https://usafacts.org/explainers/how-many-people-speak-a-language-other-than-english-at-home/language/tagalog — USAFacts: How many people speak Tagalog (incl. Filipino) at home? (US Census Bureau data)  
[16] https://www.apaservices.org/practice/business/technology/tech-101/role-technology-telehealth — APA Services: Making patient privacy and data security a priority in telehealth delivery  
[17] https://www.bbs.ca.gov/pdf/publications/provide_mh_svs.pdf — California Board of Behavioral Sciences: Are You Going to Provide Telehealth Services in California?  
[18] https://psychology.com/ai-therapy/state-bans — Psychology.com: Which States Ban AI Therapy? The Full 2026 Map  
[19] https://theglobalfilipinomagazine.com/there-are-10-8-million-filipinos-abroad-and-most-of-them-arent-ofws — The Global Filipino Magazine: There are 10.8 million Filipinos abroad, and most of them aren't OFWs (2026)  
[20] https://therapinay.com/listings — Therapinay.com: Directory of therapists and healers for Filipino people  
[21] https://www.asianmhc.org/find-support — Asian Mental Health Collective: Find Support (Asian Therapist Directory)  
[22] https://www.inclusivetherapists.com/tagalog-filipino — Inclusive Therapists: Tagalog/Filipino mental health professionals  
[23] https://www.pmha.org.ph — Philippine Mental Health Association, Inc.  
[24] https://philippinepsychiatricassociation.org/ — Philippine Psychiatric Association: an example listing with clinic and hospital affiliations (profile link withheld in this public copy)  
[25] https://www.breakyourstigma.com/directory — Break Your Stigma: directory of mental health practitioners in the Philippines  
[26] https://www.therapyroute.com/therapists/philippines — TherapyRoute: therapist directory for the Philippines  
[27] https://talksaya.com/online-psychologist-philippines — Saya: online psychologists in the Philippines  
