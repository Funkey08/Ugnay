"""Psychological Association of the Philippines, certified specialists (one static page of tables).

The page nests accordions: a specialty title ("PAP CERTIFIED CLINICAL PSYCHOLOGY"), then certification periods
("YEAR: 2024-2027"), each with a table of No, Name and Email."""

from __future__ import annotations

import re

from bs4 import BeautifulSoup

from ugnay.adapters.base import Adapter

URL = "https://www.pap.ph/certified"


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def parse_certified(page: str) -> list[dict]:
    soup = BeautifulSoup(page, "lxml")
    rows: list[dict] = []
    specialty: str | None = None
    period: str | None = None
    for el in soup.find_all(["a", "table"]):
        if el.name == "a" and "uk-accordion-title" in (el.get("class") or []):
            title = re.sub(r"\s+", " ", el.get_text(" ")).strip()
            if title.upper().startswith("PAP CERTIFIED"):
                specialty = title[len("PAP CERTIFIED"):].strip().upper()
                period = None
            elif title.upper().startswith("YEAR"):
                period = re.sub(r"^YEAR:?\s*", "", title, flags=re.I).replace("\u2013", "-").replace("\u2014", "-").strip()
            continue
        if el.name == "table" and specialty:
            for tr in el.find_all("tr"):
                cells = [re.sub(r"\s+", " ", td.get_text(" ")).strip() for td in tr.find_all("td")]
                if len(cells) < 2 or not cells[0].isdigit() or not cells[1]:
                    continue
                rows.append({"no": int(cells[0]), "name": cells[1], "email": cells[2] if len(cells) > 2 else "",
                             "specialty": specialty, "period": period})
    return rows


class PAP(Adapter):
    id = "pap"

    def collect(self):
        page, raw_path = self.fetch(URL, "certified.html")
        seen: dict[str, int] = {}
        count = 0
        for row in parse_certified(page):
            self.stats.discovered += 1
            if self.limit is not None and count >= self.limit:
                continue
            count += 1
            base = f"{slug(row['name'])}--{slug(row['specialty'])}--{slug(row['period'] or 'na')}"
            seen[base] = seen.get(base, 0) + 1
            ext = base if seen[base] == 1 else f"{base}-{seen[base]}"
            specialty_title = row["specialty"].title().replace("&", "and")
            draft = {
                "name": row["name"],
                "profession": "psychologist",
                "membership": [{"body": "Psychological Association of the Philippines",
                                "tier": f"Certified in {specialty_title}", "since": row["period"]}],
                "terms": {"specialty": [row["specialty"]]},
                "emails": [row["email"]] if row["email"] else [],
                "certificationPeriod": row["period"],
                "derivedFrom": "listing",
            }
            yield self.record(ext, "provider", URL, page, [raw_path], draft)
