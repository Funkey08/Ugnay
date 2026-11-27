"""Phone numbers, emails and web links."""

from __future__ import annotations

import re

import phonenumbers

EXT_RE = re.compile(r"\b(?:loc(?:al)?|ext(?:ension)?|trunkline|tel\.?\s*loc)\.?\s*[:#]?\s*([0-9][0-9\s,/-]{0,15})", re.I)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
URL_RE = re.compile(r"(?:https?://|www\.)[^\s<>\"']+", re.I)
SOCIAL_HOSTS = ("facebook.com", "fb.com", "instagram.com", "twitter.com", "x.com", "linkedin.com", "tiktok.com", "m.me")


def _candidates(text: str) -> list[str]:
    """Split a free-text phone field into individual number strings."""
    text = text.replace("\u2013", "-").replace("\u2014", "-")
    pieces = re.split(r"[\n;|]|\s/\s|/(?=\s*[+\d(])|,(?=\s*[+\d(])|\bor\b|\band\b", text)
    out = []
    for p in pieces:
        p = p.strip(" ,.:")
        if not p:
            continue
        # Several numbers separated only by spaces ("0917 123 4567  (02) 8123 4567") are split on two or more spaces.
        out.extend(x for x in re.split(r"\s{2,}", p) if x.strip())
    return out


def normalize_phones(text: str | None, region: str = "PH") -> tuple[list[str], list[str], list[str]]:
    """Return (e164_numbers, notes, unparsed). Notes keep local extensions; unparsed keeps what we could not read."""
    if not text:
        return [], [], []
    numbers: list[str] = []
    notes: list[str] = []
    unparsed: list[str] = []
    for cand in _candidates(str(text)):
        ext = None
        m = EXT_RE.search(cand)
        if m:
            ext = re.sub(r"\s+", " ", m.group(1)).strip(" ,/-")
            cand = cand[: m.start()]
        cand = re.sub(r"(?i)\b(tel|telephone|phone|mobile|cell|landline|fax|clinic|hotline|globe|smart|sun)\b\.?:?", " ", cand)
        digits = re.sub(r"[^\d+]", "", cand)
        if len(re.sub(r"\D", "", digits)) < 7:
            if cand.strip():
                unparsed.append(cand.strip())
            continue
        if region == "PH":
            d = re.sub(r"\D", "", digits)
            if not digits.startswith("+") and not d.startswith("0") and not d.startswith("63"):
                if len(d) == 8 and d.startswith("8"):
                    digits = "02" + d  # Metro Manila landlines have 8 digits starting with 8 (since 2019)
                elif len(d) == 10 and d.startswith("9"):
                    digits = "0" + d  # mobile number missing its leading zero
                else:
                    unparsed.append(cand.strip())
                    continue
        try:
            num = phonenumbers.parse(digits, region)
        except phonenumbers.NumberParseException:
            unparsed.append(cand.strip())
            continue
        if not phonenumbers.is_possible_number(num):
            unparsed.append(cand.strip())
            continue
        e164 = phonenumbers.format_number(num, phonenumbers.PhoneNumberFormat.E164)
        if e164 not in numbers:
            numbers.append(e164)
        if ext:
            notes.append(f"{e164} local {ext}")
    return numbers, notes, unparsed


def format_phone(e164: str) -> str:
    try:
        return phonenumbers.format_number(phonenumbers.parse(e164, None), phonenumbers.PhoneNumberFormat.INTERNATIONAL)
    except phonenumbers.NumberParseException:
        return e164


def normalize_emails(text: str | None) -> list[str]:
    if not text:
        return []
    out = []
    for e in EMAIL_RE.findall(str(text)):
        e = e.lower().strip(".")
        if e not in out:
            out.append(e)
    return out


def normalize_url(url: str | None) -> str | None:
    if not url:
        return None
    u = str(url).strip()
    if not u or u in ("#", "/"):
        return None
    if u.startswith("www."):
        u = "https://" + u
    if not re.match(r"https?://", u, re.I):
        if "." in u and " " not in u:
            u = "https://" + u
        else:
            return None
    return u.rstrip("/") if u.count("/") > 3 else u


def is_social(url: str) -> bool:
    return any(h in url.lower() for h in SOCIAL_HOSTS)


def split_links(urls: list[str | None]) -> tuple[str | None, list[str]]:
    """Return (website, socials) from a list of links."""
    website = None
    socials: list[str] = []
    for raw in urls:
        u = normalize_url(raw)
        if not u:
            continue
        if is_social(u):
            if u not in socials:
                socials.append(u)
        elif website is None:
            website = u
    return website, socials
