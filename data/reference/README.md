# Reference data

Generated files, committed because they are public data and small.

| File | Contents | Origin |
|---|---|---|
| `psgc_ph.json` | Philippine regions, provinces, cities and municipalities, and Manila's sub-municipalities, with official PSGC codes and matching aliases | https://psgc.gitlab.io/api, a public mirror of the Philippine Statistics Authority's Philippine Standard Geographic Code publication. psa.gov.ph blocks scripted requests, so the mirror is used. |
| `us_geo.json` | US states and counties with FIPS codes | US Census Bureau, https://www2.census.gov/geo/docs/reference/codes2020/national_county2020.txt |

Rebuild both with `ugnay reference --download`. Barangays are not included yet.
