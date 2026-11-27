# Manual imports

Files placed here are read by `ugnay build`. Everything in this folder except this README and the two
templates is gitignored, because imports usually contain real people's details.

## Provider and organization rows

Copy `TEMPLATE_providers.csv` to a file named for its source and fill one row per provider or organization:

| File name | `source_id` to use |
|---|---|
| `nowserving_manual.csv` | `manual_nowserving` (typed in by hand; NowServing is never fetched by code) |
| `pscap_manual.csv` | `manual_pscap` |
| `other_manual.csv` | `manual_other` |

Multi-value cells use `;` between values (for example `Tagalog; English`). Weekly hours look like
`Mon 18:00-21:00; Sat 09:00-12:00`, in the provider's own time zone (`timezone`, for example `Asia/Manila`).
Languages from these rows count as "stated by source" unless `language_evidence` says otherwise.

## Verified facts

Copy `TEMPLATE_verifications.csv` to `verifications.csv`. Each row records something a team member confirmed
(by `call`, `email`, `in_person` or `website`). It becomes a claim with evidence "verified", exactly like a
fact recorded in the review console. Use the entity ID shown in the app or the CSV export.

Useful fields: `languages` (value: a language name or code, such as `Ilocano`), `contact.phones`,
`contact.emails`, `contact.website`, `location` (value: a free-text address), `profession`,
`acceptingNewClients` (`true` or `false`), `record.published` (`false` hides a record).

## MentalHealthPH export

If MentalHealthPH shares an export of its directory, put the CSV or JSON in `mentalhealthph/`. The
collector then uses it instead of the public website.
