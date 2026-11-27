"""Source adapters. Each one turns a source into source records (see base.py)."""

from __future__ import annotations

from ugnay.adapters.breakyourstigma import BreakYourStigma
from ugnay.adapters.mentalhealthph import MentalHealthPH
from ugnay.adapters.pap import PAP
from ugnay.adapters.platforms import Saya, TherapyRoute
from ugnay.adapters.ppa import PPA

ADAPTERS = {a.id: a for a in (PPA, MentalHealthPH, PAP, BreakYourStigma, TherapyRoute, Saya)}
