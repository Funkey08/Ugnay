"""Person-name parsing that understands common Filipino naming patterns.

- "Surname, Given Middle" (common in association rosters) and "Given M. Surname" are both handled.
- A Filipino middle name is usually the mother's maiden surname. It may appear in full, as an initial, or not at all.
- Married women may keep their maiden name, take their husband's, or join both with a hyphen.
- "Ma." is short for "Maria". Multi-word surnames such as "Dela Cruz" or "De los Santos" are kept together.
- Gender is never inferred from a name.
"""

from __future__ import annotations

import html
import re
from dataclasses import dataclass, field

from unidecode import unidecode

HONORIFICS = {"dr", "dra", "doc", "doctor", "prof", "professor", "mr", "mrs", "ms", "miss", "atty", "engr", "rev", "fr"}
CREDENTIALS = {
    "md", "phd", "psyd", "edd", "ma", "ms", "msc", "mscp", "mpsych", "mapsych", "macp", "mac", "mae", "maed",
    "rpsy", "rpm", "rgc", "rsw", "lpt", "rn", "bsn", "bpsych", "bs", "ab",
    "dsbpp", "dpbp", "fppa", "fpscap", "fpcpsych", "fpcp", "fpcam", "dfapa", "fapa", "dpbn", "dpbcam",
    "mph", "mba", "mhped", "mhpe", "mmha", "mpa", "frcpc", "facp", "faap", "dpps", "fpps", "dppa",
    "lmft", "lcsw", "lpc", "lpcc", "lcpc", "lmhc", "lpcs", "phdcp", "cht", "rchp", "cbt", "mft",
}
SUFFIXES = {"jr", "sr", "ii", "iii", "iv"}
CANONICAL_CREDENTIALS = {
    "md": "MD", "phd": "PhD", "psyd": "PsyD", "edd": "EdD", "rpsy": "RPsy", "rpm": "RPm", "rgc": "RGC", "rsw": "RSW",
    "fpcpsych": "FPCPsych", "mpsych": "MPsych", "mapsych": "MAPsych", "bpsych": "BPsych", "msc": "MSc", "mscp": "MSCP",
    "mhped": "MHPEd", "dfapa": "DFAPA",
}
PARTICLES = {"de", "del", "dela", "della", "delos", "san", "santa", "sta", "santo", "sto", "van", "von", "da", "di", "dos", "las", "los", "la"}


def _clean_token(t: str) -> str:
    return re.sub(r"[^a-z0-9]", "", unidecode(t).lower())


def is_credential(token: str) -> bool:
    return _clean_token(token) in CREDENTIALS


def looks_like_credential(token: str) -> bool:
    """Known credentials, plus short abbreviations with two or more capitals after a comma ("MP", "RPm", "CHRA")."""
    if is_credential(token):
        return True
    t = token.strip(".,")
    return 2 <= len(t) <= 6 and sum(ch.isupper() for ch in t) >= 2 and t.isalpha()


def _suffix(token: str) -> str:
    s = token.rstrip(".").capitalize()
    return s.upper() if s.lower() in ("ii", "iii", "iv") else s + "."


def canonical_credential(token: str) -> str:
    key = _clean_token(token)
    return CANONICAL_CREDENTIALS.get(key, key.upper())


def is_initial(token: str) -> bool:
    return bool(re.fullmatch(r"[A-Za-z]\.?", token.strip()))


@dataclass
class ParsedName:
    given: str | None = None
    middle: str | None = None
    middle_initial: str | None = None
    surname: str | None = None
    suffix: str | None = None
    nicknames: list[str] = field(default_factory=list)
    credentials: list[str] = field(default_factory=list)
    surname_first: bool = False

    @property
    def surnames(self) -> list[str]:
        if not self.surname:
            return []
        out = [self.surname]
        if "-" in self.surname:
            out += [p.strip() for p in self.surname.split("-") if p.strip()]
        return out

    def display(self) -> str:
        parts = [self.given or ""]
        if self.middle_initial:
            parts.append(f"{self.middle_initial}.")
        parts.append(self.surname or "")
        if self.suffix:
            parts.append(self.suffix)
        return re.sub(r"\s+", " ", " ".join(p for p in parts if p)).strip()

    def sort_name(self) -> str:
        if self.surname and self.given:
            return f"{self.surname}, {self.given}"
        return self.surname or self.given or ""


def _expand_given(tokens: list[str]) -> list[str]:
    out = []
    for i, t in enumerate(tokens):
        if _clean_token(t) == "ma" and (t.endswith(".") or (i == 0 and len(tokens) > 1)):
            out.append("Maria")
        else:
            out.append(t)
    return out


def _split_surname(tokens: list[str]) -> tuple[list[str], list[str]]:
    """Split tokens into (given-ish tokens, surname tokens). The surname takes the last token plus particles."""
    if len(tokens) <= 1:
        return [], tokens
    sur = [tokens[-1]]
    i = len(tokens) - 2
    while i >= 1 and _clean_token(tokens[i]) in PARTICLES:
        sur.insert(0, tokens[i])
        i -= 1
    return tokens[: i + 1], sur


def parse_person_name(raw: str) -> ParsedName:
    s = html.unescape(raw or "")
    s = s.replace("\u2019", "'").replace("\u201c", '"').replace("\u201d", '"')
    nicknames = re.findall(r'"([^"]+)"', s)
    s = re.sub(r'"[^"]*"', " ", s)
    s = re.sub(r"\([^)]*\)", " ", s)
    s = re.sub(r"\s*-\s*", "-", s)
    s = re.sub(r"\bM\.\s*D\b\.?", "MD", s)  # "M. D." and "M.D" are one credential
    s = re.sub(r"\s+", " ", s).strip(" ,;")
    pn = ParsedName(nicknames=[n.strip() for n in nicknames if n.strip()])

    parts = [p.strip() for p in s.split(",") if p.strip()]
    # Peel credentials and suffixes off the end (", MD, FPPA", ", Jr." or "... MD").
    while len(parts) > 1:
        last = parts[-1].split()
        if all(looks_like_credential(t) for t in last):
            pn.credentials = [c.strip() for c in last] + pn.credentials
            parts.pop()
        elif len(last) == 1 and _clean_token(last[0]) in SUFFIXES and not pn.suffix:
            pn.suffix = _suffix(last[0])
            parts.pop()
        else:
            break
    surname_part = None
    if len(parts) >= 2:
        first_tokens = parts[0].split()
        if 1 <= len(first_tokens) <= 3 and not any(is_credential(t) for t in first_tokens):
            surname_part = parts[0]
            rest = " ".join(parts[1:])
        else:
            rest = " ".join(parts)
    else:
        rest = parts[0] if parts else ""

    tokens = rest.split()
    # Honorifics at the start, credentials and suffixes at the end.
    while tokens and _clean_token(tokens[0]) in HONORIFICS:
        tokens.pop(0)
    while tokens and is_credential(tokens[-1]) and len(tokens) > 1:
        pn.credentials.insert(0, tokens.pop())
    if tokens and _clean_token(tokens[-1]) in SUFFIXES and len(tokens) > 2 and not pn.suffix:
        pn.suffix = _suffix(tokens.pop())
    # "Liwanag, Jr. Andres G.": a suffix right after the comma.
    if surname_part is not None and tokens and _clean_token(tokens[0]) in SUFFIXES and len(tokens) > 1 and not pn.suffix:
        pn.suffix = _suffix(tokens.pop(0))
    pn.credentials = [canonical_credential(c) for c in pn.credentials if c.strip(".,")]

    if surname_part is not None:
        pn.surname_first = True
        pn.surname = surname_part.strip()
        given_tokens = _expand_given(tokens)
        if given_tokens and is_initial(given_tokens[-1]) and len(given_tokens) > 1:
            pn.middle_initial = given_tokens.pop().rstrip(".").upper()
        elif len(given_tokens) >= 2:
            # In "Surname, Given Middle" rosters the last word is usually the full middle (maiden) name.
            pn.middle = given_tokens.pop()
            pn.middle_initial = pn.middle[0].upper()
        pn.given = " ".join(given_tokens) or None
        return pn

    given_tokens, sur_tokens = _split_surname(tokens)
    given_tokens = _expand_given(given_tokens)
    pn.surname = " ".join(sur_tokens) or None
    if given_tokens and is_initial(given_tokens[-1]) and len(given_tokens) > 1:
        pn.middle_initial = given_tokens.pop().rstrip(".").upper()
    pn.given = " ".join(given_tokens) or None
    return pn


# ----------------------------------------------------------------------------- comparison helpers
def norm_token(t: str) -> str:
    return _clean_token(t)


def given_tokens(pn: ParsedName) -> list[str]:
    return [norm_token(t) for t in (pn.given or "").split() if norm_token(t)]


def surname_keys(pn: ParsedName) -> set[str]:
    """Normalized surnames: the full surname with particles joined ("delacruz") and each hyphen part."""
    keys = set()
    for s in pn.surnames:
        k = re.sub(r"[^a-z]", "", unidecode(s).lower())
        if len(k) >= 2:
            keys.add(k)
    return keys


def initials_of_surnames(pn: ParsedName) -> set[str]:
    return {k[0] for k in surname_keys(pn)}


def org_name_key(name: str) -> str:
    """Normalized organization name for comparison only."""
    s = unidecode(html.unescape(name or "")).lower()
    s = re.sub(r"['`]", "", s)
    s = s.replace("&", " and ")
    s = re.sub(r"\b(st|sta|sto)\.?\s", lambda m: {"st": "saint ", "sta": "santa ", "sto": "santo "}[m.group(1)], s)
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    stop = {"inc", "incorporated", "corp", "corporation", "co", "ltd", "the", "of", "and", "llc", "opc"}
    toks = [t for t in s.split() if t not in stop]
    return " ".join(toks)
