#!/usr/bin/env python3
"""
Main Roads WA Banner Alert library – processing script.

Banner alerts are MRWA safety notices (PDF):
  Red / Amber  – preliminary notice of an incident (EQSafe number)
  Grey         – final notice after the ICAM investigation (same EQSafe number)
  Blue/Purple  – general safety advice notices (no EQSafe number)

The app shows the alerts from public/library/alerts-data/ (index.json + PDFs in
red/ amber/ grey/ notice/). This script is the only thing that should write there.

Usage (run from the project folder):

  python3 scripts/banner_alerts.py add [FILES or FOLDERS ...]
      Process new PDFs (default: everything in data/banner_alerts/inbox/).
      Each PDF is read, renamed  YYYY-MM-DD_EQSafe_Colour-Type_Description.pdf,
      filed into public/library/alerts-data/<folder>/ and added to index.json.
      Processed files are removed from the inbox. Duplicates (same EQSafe number
      and colour) are skipped.

  python3 scripts/banner_alerts.py reparse
      Re-read every filed PDF and refresh the extracted fields. Hand-set fields
      (tc_relevance) are kept. Red <-> Grey links and statuses are rebuilt.

  python3 scripts/banner_alerts.py review
      List alerts whose Traffic Control relevance hasn't been checked by a
      person yet (tc_relevance.reviewed is false).

Requires: pdftotext (poppler-utils).
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LIB_DIR = ROOT / "public" / "library" / "alerts-data"
INDEX_PATH = LIB_DIR / "index.json"
INBOX = ROOT / "data" / "banner_alerts" / "inbox"
FOLDERS = ("red", "amber", "grey", "notice")

MONTHS = {
    m: i
    for i, names in enumerate(
        [
            ("jan", "january"), ("feb", "february"), ("mar", "march"), ("apr", "april"),
            ("may",), ("jun", "june"), ("jul", "july"), ("aug", "august"),
            ("sep", "sept", "september"), ("oct", "october"), ("nov", "november"),
            ("dec", "december"),
        ],
        start=1,
    )
    for m in names
}

CONSEQUENCES = ("Insignificant", "Minor", "Moderate", "Major", "Extreme", "Catastrophic", "Severe")

# Section headings found in the body of the alerts (lower case, without ':')
SECTION_HEADINGS = {
    "what happened": "key_details",
    "executive summary": "key_details",
    "details": "key_details",
    "summary statement": "key_details",
    "contributing factors": "contributing_factors",
    "contributing factor": "contributing_factors",
    "causal factors": "contributing_factors",
    "corrective actions": "corrective_actions",
    "corrective action": "corrective_actions",
    "actions taken": "corrective_actions",
    "action(s) required": "corrective_actions",
    "actions required": "corrective_actions",
    "recommendations": "corrective_actions",
    "additional issues/learnings": "additional_learnings",
    "additional learnings": "additional_learnings",
    "additional issues": "additional_learnings",
    "lessons learnt": "additional_learnings",
    "lessons learned": "additional_learnings",
    "key learnings": "additional_learnings",
    "learnings": "additional_learnings",
    "incident photos": None,
    "photos": None,
    "critical risk": None,
}

# Lines that are never content
NOISE = re.compile(
    r"^(OFFICIAL|D\d{2}#\d+.*|Page \d+ of \d+|.*Page \d+ of \d+\s*$|"
    r"Distribution of.*|Notice:?|Main Roads Personnel and Contracting Organisations|"
    r"All Main Roads WA|This serious potential incident aligns.*|Main Roads Critical Risk Profile.*|"
    r"A formal ICAM.*|communicated/shared through.*|An ICAM.*has commenced.*)$",
    re.IGNORECASE,
)
BULLET = re.compile(r"^[•●▪◦‣⁃\-\*o➢✓]\s+")


# ─── Text helpers ─────────────────────────────────────────────────────────────


def pdf_text(path: Path, layout: bool = True) -> str:
    args = ["pdftotext", "-enc", "UTF-8"] + (["-layout"] if layout else []) + [str(path), "-"]
    r = subprocess.run(args, capture_output=True, text=True, errors="ignore")
    return r.stdout if r.returncode == 0 else ""


def clean(s: str | None) -> str | None:
    if s is None:
        return None
    s = re.sub(r"\s+", " ", s.replace("­", "")).strip(" :-–\t")
    return s or None


def parse_date(s: str | None) -> str | None:
    """'12 December 2023', '12th September 2022', '22 Feb 2024', '12/09/2022' -> '2023-12-12'"""
    if not s:
        return None
    s = re.sub(r"(\d)([A-Za-z])", r"\1 \2", re.sub(r"([A-Za-z])(\d)", r"\1 \2", s.strip()))
    m = re.search(r"(\d{1,2})\s*(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})", s)
    if m and m.group(2).lower() in MONTHS:
        try:
            return date(int(m.group(3)), MONTHS[m.group(2).lower()], int(m.group(1))).isoformat()
        except ValueError:
            return None
    m = re.search(r"(\d{1,2})[/. ](\d{1,2})[/. ](\d{4}|\d{2})(?!\d)", s)
    if m:
        y = int(m.group(3))
        y = y + 2000 if y < 100 else y
        try:
            return date(y, int(m.group(2)), int(m.group(1))).isoformat()
        except ValueError:
            return None
    return None


# ─── Filename ─────────────────────────────────────────────────────────────────


def parse_filename(name: str) -> dict:
    stem = Path(name).stem
    low = stem.lower()
    colour = next((c for c in ("Red", "Amber", "Grey", "Blue", "Purple") if f"{c.lower()} banner" in low), None)
    inc = re.search(r"\bINC\s*-?\s*0*(\d{1,7})\b", stem, re.IGNORECASE)
    eq = None if inc else re.search(r"(?<!\d)(\d{5})(?!\d)", stem)
    when = parse_date(stem)
    # Description: the part between the EQSafe number (or notice word) and the date
    desc = stem
    if inc:
        desc = stem[inc.end():]
    elif eq:
        desc = stem[eq.end():]
    else:
        desc = re.sub(r"^.*?(Notice|Alert)\s*-\s*", "", stem, flags=re.IGNORECASE)
    desc = re.sub(
        r"\s*-?\s*(\d{1,2}(?:st|nd|rd|th)?\s*[A-Za-z]+\s*\d{4}|\d{1,2}[ ./]\d{1,2}[ ./]\d{2,4})\s*$", "", desc
    )
    desc = re.sub(r"^\s*-\s*", "", desc)
    return {
        "colour": colour,
        "eqsafe_number": int(eq.group(1)) if eq else None,
        "incident_number": f"INC-{int(inc.group(1)):04d}" if inc else None,
        "date": when,
        "description": clean(desc),
    }


# ─── Body text ────────────────────────────────────────────────────────────────


def field(text: str, label: str, value: str = r"(.+?)") -> str | None:
    """Value to the right of a label on the same line (layout text)."""
    m = re.search(label + r"\s*:?\s{1,}" + value + r"(?:\s{2,}|$)", text, re.IGNORECASE | re.MULTILINE)
    return clean(m.group(1)) if m else None


def parse_table(text: str) -> dict:
    out: dict = {}
    out["date_of_incident"] = parse_date(field(text, r"Date of Incident"))
    t = field(text, r"Time of Incident", r"([0-9][0-9:.]*\s*(?:am|pm|hrs|hours)?)")
    out["time_of_incident"] = t
    region = field(text, r"(?:Directorate\s*/\s*Region|Region\s*/\s*Directorate|Directorate|Region)")
    if region and re.match(r"(?i)main roads or", region):
        region = None
    out["directorates"] = region

    mrc = None
    m = re.search(r"Main Roads or\s*(?:Contractor:?)?\s+(Main Roads(?: and Contractor)?|Contractor|Both|MRWA)\b", text, re.I)
    if m:
        mrc = m.group(1)
    else:
        # Split label ("Main Roads or" / value / "Contractor:") – value sits on the line between
        m = re.search(r"Main Roads or[^\n]*\n([^\n]*)\n[^\n]*Contractor:?", text, re.I)
        if m:
            v = re.findall(r"(Main Roads|Contractor|Both)", m.group(1))
            mrc = v[-1] if v else None
    out["main_roads_or_contractor"] = mrc

    ev = field(text, r"EQSafe Event Type")
    if ev:
        ev = re.split(r"\s{2,}|EQSafe Incident", ev)[0]
    out["event_type"] = clean(ev)
    out["actual_consequence"] = field(text, r"Actual Consequence", r"(" + "|".join(CONSEQUENCES) + r")")
    out["potential_consequence"] = field(text, r"Potential Consequence", r"(" + "|".join(CONSEQUENCES) + r")")

    # Short description – may wrap onto the next line(s) between "Incident Short" and "Description"
    m = re.search(
        r"Incident Short(?:\s+Description)?:?(.*?)(?:\n\s*Description:?(.*?))?\n\s*(?:What Happened|Executive Summary|Details)",
        text,
        re.S | re.I,
    )
    if m:
        parts = (m.group(1) or "") + " " + (m.group(2) or "")
        # Some layouts start the description on the line above the label
        before = re.sub(r"[ \t]*$", "", text[: m.start()]).rstrip("\n").split("\n")
        prev = before[-1] if before else ""
        starts_mid_sentence = (clean(re.sub(r"\bDescription:?\b", " ", parts)) or "A")[:1].islower()
        # or the line above stops mid-sentence ("..., resulting in" / "LTI" on the label line)
        prev_unfinished = bool(re.search(r"\b(in|of|to|and|with|while|whilst|from|on|at|after|by|for|a|an|the),?$", prev.strip()))
        if (starts_mid_sentence or prev_unfinished) and re.match(r"^\s{12,}\S", prev) and not re.search(r"(?i)consequence|eqsafe|number|contractor|region|directorate|time of|date of", prev):
            parts = prev + " " + parts
        out["short_description"] = clean(re.sub(r"\bDescription:?\b", " ", parts))
    return out


def parse_sections(text: str) -> dict:
    """Split the body into What Happened / Contributing Factors / Corrective Actions / Learnings."""
    out = {"key_details": [], "contributing_factors": [], "corrective_actions": [], "additional_learnings": []}
    current = None
    buf: list[str] = []

    def flush():
        nonlocal buf
        if current and buf:
            if current == "key_details":
                # paragraphs
                para, paras = [], []
                for ln in buf + [""]:
                    if ln == "":
                        if para:
                            paras.append(clean(" ".join(para)))
                        para = []
                    else:
                        para.append(ln)
                out[current].extend(p for p in paras if p and len(p) > 15)
            else:
                items: list[str] = []
                for ln in buf:
                    if ln == "":
                        continue
                    if BULLET.match(ln) or re.match(r"^\d+[.)]\s+", ln) or not items:
                        items.append(BULLET.sub("", re.sub(r"^\d+[.)]\s+", "", ln)))
                    else:
                        items[-1] += " " + ln
                items = [re.split(r"\s+Distribution of (?:Notice|this)", i)[0] for i in items]
                out[current].extend(c for c in (clean(i) for i in items) if c and len(c) > 3)
        buf = []

    for raw in text.split("\n"):
        line = raw.strip()
        if NOISE.match(line):
            continue
        heading = line.rstrip(":").strip().lower()
        if heading in SECTION_HEADINGS:
            flush()
            current = SECTION_HEADINGS[heading]
            continue
        # headings that sit at the start of a layout line with content after them
        m = re.match(r"^(What Happened|Executive Summary|Contributing Factors|Corrective Actions|Additional Issues/Learnings)\s*:?\s+(.+)$", line, re.I)
        if m and m.group(1).lower() in SECTION_HEADINGS:
            flush()
            current = SECTION_HEADINGS[m.group(1).lower()]
            line = m.group(2)
        if re.match(r"(?i)^(this serious potential incident|critical risk|the main roads critical risk)", line):
            flush()
            current = None
            continue
        if current is None:
            continue
        if parse_date(line) and len(line) < 25:
            continue  # a date on its own line
        if re.match(r"(?i)^(re-?enactment|position of|damage to|photo|image|figure)\b", line) and len(line) < 80:
            continue  # photo captions
        buf.append(line)
    flush()
    return out


def parse_pdf(path: Path) -> dict:
    layout = pdf_text(path, layout=True)
    flow = pdf_text(path, layout=False)
    info = parse_table(layout)
    sections = parse_sections(layout if layout.strip() else flow)
    info.update(sections)
    low = (layout or "").lower()

    m = re.search(r"Critical Risk Profile relating to\s*\n?\s*([^\n]+)", layout, re.I)
    info["critical_risk_profile"] = clean(m.group(1)) if m else None
    info["is_lti"] = bool(re.search(r"lost time injury|\bLTI\b", layout))
    info["is_mti"] = bool(re.search(r"medical treatment injury|\bMTI\b", layout))
    info["worksafe_notified"] = bool(re.search(r"worksafe[^.]{0,40}notif|notif[^.]{0,40}worksafe", low))
    info["investigation_type"] = "ICAM Lite" if "icam lite" in low else ("ICAM" if "icam" in low else None)
    m = re.search(r"(D\d{2}#\d+)\s*[–-]\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4}|[0-9/]+)", layout)
    info["distribution_reference"] = m.group(1) if m else None
    info["distribution_date"] = parse_date(m.group(2)) if m else None
    road = re.search(
        r"\b([A-Z][A-Za-z']+(?:[ -][A-Z][A-Za-z']+){0,3} (?:Highway|Hwy|Road|Rd|Freeway|Fwy|Drive|Dr|Street|St|Avenue|Ave|Way|Parade))\b",
        " ".join(info.get("key_details") or []),
    )
    info["road"] = road.group(1) if road else None
    info["_text_found"] = bool(layout.strip())
    return info


# ─── Three pillars (keyword scoring, same rules as the previous script) ──────


def three_pillars(text: str) -> dict:
    t = text.lower()
    kw = {
        "conditions_changed_mid_job": ["changed condition", "unforeseen", "unexpected", "conditions changed", "weather", "wet surface", "rain", "visibility", "road condition", "surface change", "unplanned", "deviation", "not anticipated"],
        "crew_competency_gaps": ["competency", "qualified", "training", "certification", "unlicensed", "learner", "inexperienced", "induction", "supervision", "competent person", "not trained", "fatigue", "excessive hours", "unaware", "lack of knowledge"],
        "plan_adequacy_failures": ["procedure breach", "swms", "risk assessment", "work method", "traffic management", "traffic guidance", "management plan", "procedure not followed", " inadequate plan", "plan inadequate", "within 1.2m", "1.2m of live", "breach of procedure", "incorrect scheme", "not in accordance", "non-compliance", "failed to follow", "no procedure"],
        "equipment_issues": ["equipment failure", "chain snapped", "mechanical failure", "equipment defect", "malfunction", "spring dislodge", "overhead power", "power line", "blade", "saw", "plant", "vehicle defect", "rollover", "tire", "tyre"],
        "paperwork_vs_reality_gap": ["swms did not", "swms not", "procedure in place", "paperwork", "documentation", "risk register did not", "work instruction not updated", "prestart form", "compliant but", "had procedure", "inspection completed", "signage present", "induction completed", "toolbox", "supervisor"],
    }
    pillars = {k: any(w in t for w in words) for k, words in kw.items()}
    return {"pillars": pillars, "relevance_score": sum(pillars.values())}


# ─── Filing ───────────────────────────────────────────────────────────────────


def slug(s: str, n: int = 60) -> str:
    s = re.sub(r"[^A-Za-z0-9]+", "-", s or "").strip("-")
    return s[:n].rstrip("-") or "Alert"


def colour_type(colour: str) -> tuple[str, str]:
    return {
        "Red": ("red", "Preliminary Notice"),
        "Amber": ("amber", "Preliminary Notice"),
        "Grey": ("grey", "Final Notice"),
        "Blue": ("notice", "General Safety Advice"),
        "Purple": ("notice", "Local Safety Alert"),
    }[colour]


def standard_name(colour: str, eq: int | None, when: str | None, desc: str | None) -> str:
    folder, ntype = colour_type(colour)
    kind = {"red": "Preliminary", "amber": "Preliminary", "grey": "Final"}.get(folder, "Notice")
    return f"{when or 'undated'}_{eq or 'notice'}_{colour}-{kind}_{slug(desc)}.pdf"


def build_entry(pdf: Path, original_name: str, existing: dict | None = None) -> dict:
    fn = parse_filename(original_name)
    colour = fn["colour"] or (existing or {}).get("alert", {}).get("banner_colour")
    if not colour:
        raise ValueError(f"can't tell the banner colour from the filename: {original_name}")
    folder, ntype = colour_type(colour)
    info = parse_pdf(pdf)
    keep = (existing or {}).get("alert", {})
    if folder == "notice":
        for k in ("time_of_incident", "directorates", "main_roads_or_contractor", "event_type", "actual_consequence", "potential_consequence"):
            info[k] = None
        info["date_of_incident"] = info.get("date_of_incident") or info.get("distribution_date")
        fn["description"] = re.sub(r"^(Notice|SHW Local Alert)\s*-\s*", "", fn["description"] or "", flags=re.I)
        info["short_description"] = None

    alert = {
        "banner_colour": colour,
        "notice_type": ntype,
        "eqsafe_number": fn["eqsafe_number"] or keep.get("eqsafe_number"),
        "incident_number": fn["incident_number"] or keep.get("incident_number"),
        "date_of_incident": info.get("date_of_incident") or fn["date"] or (None if keep.get("date_estimated") else keep.get("date_of_incident")),
        "time_of_incident": info.get("time_of_incident"),
        "directorates": info.get("directorates"),
        "main_roads_or_contractor": info.get("main_roads_or_contractor"),
        "event_type": info.get("event_type"),
        "actual_consequence": info.get("actual_consequence"),
        "potential_consequence": info.get("potential_consequence"),
        "short_description": info.get("short_description") or fn["description"] or keep.get("short_description"),
        "road": info.get("road"),
        "slk": keep.get("slk"),
        "work_activity": keep.get("work_activity"),
        "injury_type": keep.get("injury_type"),
        "is_lti": info["is_lti"],
        "is_mti": info["is_mti"],
        "worksafe_notified": info["worksafe_notified"],
        "critical_risk_profile": info.get("critical_risk_profile"),
        "investigation_type": info.get("investigation_type"),
        "investigation_status": "Completed" if folder == "grey" else ("Commenced" if info.get("investigation_type") else None),
        "key_details": info.get("key_details") or [],
        "contributing_factors": info.get("contributing_factors") or [],
        "corrective_actions": info.get("corrective_actions") or [],
        "additional_learnings": info.get("additional_learnings") or [],
        "distribution_reference": info.get("distribution_reference"),
        "distribution_date": info.get("distribution_date"),
    }
    if not info["_text_found"]:
        alert["_extraction_note"] = "No text in PDF (image only) – fields from filename"
    if keep.get("tc_relevance"):
        alert["tc_relevance"] = keep["tc_relevance"]

    text = " ".join(
        [alert["short_description"] or ""] + alert["key_details"] + alert["contributing_factors"] + alert["corrective_actions"]
    )
    return {
        "filename": (existing or {}).get("filename")
        or standard_name(colour, alert["eqsafe_number"] or alert["incident_number"], alert["date_of_incident"], alert["short_description"]),
        "folder": folder,
        "original_filename": (existing or {}).get("original_filename") or original_name,
        "upload_date": (existing or {}).get("upload_date") or date.today().isoformat(),
        # Where the alert came from, e.g. "MRWA email, 1 December 2026" (set by hand, kept on re-read)
        **({"received": existing["received"]} if (existing or {}).get("received") else {}),
        "alert": alert,
        "linked_grey_banner": None,
        "linked_red_banner": None,
        "status": "closed",
        "three_pillars_assessment": three_pillars(text),
    }


def incident_id(d: dict):
    a = d["alert"]
    return a.get("eqsafe_number") or a.get("incident_number")


# Red/Amber (EQSafe number) -> Grey (INC number) pairs confirmed by a person, for cases the
# automatic description match misses. 57445: the Red notice says 16 March 2025, the Grey
# says 16 March 2026 for the same arc flash during Western Power asset removal.
# 57872/INC-0003: TC shoulder injury on a roadside batter, 11 April 2026.
# 39234/39231: core tester within 1.2 m of 110 km/h traffic, 28 March 2024 (the Grey has its own EQSafe number).
MANUAL_PAIRS = {57445: "INC-0094", 57935: "INC-0002", 57937: "INC-0056", 57872: "INC-0003", 39234: 39231}


def cross_system_pairs(docs: list[dict]) -> dict:
    """Pair a Red (EQSafe number) with its Grey (INC number) when the numbering changed mid-investigation.
    Matched on near-identical description and opening paragraph."""
    from difflib import SequenceMatcher

    def text(d):
        a = d["alert"]
        return ((a.get("short_description") or "") + " " + " ".join((a.get("key_details") or [])[:1])).lower()

    pre = [d for d in docs if d["folder"] in ("red", "amber")]
    grey = [d for d in docs if d["folder"] == "grey"]
    ids = lambda ds: {incident_id(d) for d in ds}  # noqa: E731
    lonely_pre = [d for d in pre if incident_id(d) not in ids(grey)]
    lonely_grey = [d for d in grey if incident_id(d) not in ids(pre)]
    pairs = {}
    for red_id, grey_id in MANUAL_PAIRS.items():
        r = next((d for d in lonely_pre if incident_id(d) == red_id), None)
        g = next((d for d in lonely_grey if incident_id(d) == grey_id), None)
        if r and g:
            pairs[id(g)], pairs[id(r)] = r, g
            lonely_pre.remove(r)
            lonely_grey.remove(g)
    for g in lonely_grey:
        best, score = None, 0.0
        for r in lonely_pre:
            sc = SequenceMatcher(None, text(g)[:300], text(r)[:300]).ratio()
            if sc > score:
                best, score = r, sc
        if best is not None and score >= 0.75:
            pairs[id(g)] = best
            pairs[id(best)] = g
    return pairs


def link_and_status(docs: list[dict]) -> None:
    by_eq: dict = {}
    extra = cross_system_pairs(docs)
    for d in docs:
        eq = incident_id(d)
        if eq:
            by_eq.setdefault(eq, {})[d["folder"]] = d
    for d in docs:
        d["linked_grey_banner"] = None
        d["linked_red_banner"] = None
        eq = incident_id(d)
        pair = by_eq.get(eq, {}) if eq else {}
        if d["folder"] in ("red", "amber"):
            grey = pair.get("grey") or extra.get(id(d))
            d["linked_grey_banner"] = grey["filename"] if grey else None
            d["status"] = "closed" if grey else "active"
        elif d["folder"] == "grey":
            pre = pair.get("red") or pair.get("amber") or extra.get(id(d))
            d["linked_red_banner"] = pre["filename"] if pre else None
            d["status"] = "closed"
        else:
            d["status"] = "info"


def fill_missing_dates(docs: list[dict]) -> None:
    """Alerts with no 'Date of Incident': use the paired alert's date, else 'On 15th April' + notice year."""
    by_id = {}
    for d in docs:
        if incident_id(d) and d["alert"].get("date_of_incident"):
            by_id.setdefault(incident_id(d), d["alert"]["date_of_incident"])
    by_file = {d["filename"]: d for d in docs}
    for d in docs:
        a = d["alert"]
        if a.get("date_of_incident") and not a.get("date_estimated"):
            continue
        partner = by_file.get(d.get("linked_red_banner") or d.get("linked_grey_banner") or "")
        when = by_id.get(incident_id(d)) or (partner or {}).get("alert", {}).get("date_of_incident")
        if not when:
            year = (a.get("distribution_date") or "")[:4]
            m = re.search(r"\b(?:On\s+)?(?:\w+day\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([A-Za-z]{3,9})\b", " ".join(a.get("key_details") or []))
            if m and year and m.group(2).lower() in MONTHS:
                when = parse_date(f"{m.group(1)} {m.group(2)} {year}")
        when = when or a.get("distribution_date")
        if when:
            a["date_of_incident"] = when
            a["date_estimated"] = True


def load_index() -> dict:
    return json.loads(INDEX_PATH.read_text(encoding="utf-8"))


def save_index(idx: dict) -> None:
    link_and_status(idx["documents"])
    fill_missing_dates(idx["documents"])
    idx["documents"].sort(key=lambda d: (d["alert"].get("date_of_incident") or "", d["filename"]), reverse=True)
    idx["last_updated"] = date.today().isoformat()
    idx["alert_types"]["notice"] = "Blue / Purple Banner – general safety advice notices (no EQSafe incident)"
    idx["alert_types"].pop("archive", None)
    idx["banner_workflow"]["step_4"] = "Red/Amber entry is marked closed and linked to its Grey final notice (same EQSafe number)"
    INDEX_PATH.write_text(json.dumps(idx, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def suggest_tc(alert: dict) -> dict:
    """First guess at Traffic Control relevance – a person should check it (reviewed: false)."""
    t = " ".join([alert.get("short_description") or ""] + alert.get("key_details", [])).lower()
    rules = [
        ("direct", "tc_injured", ["traffic controller injured", "tc was struck", "tc injured", "traffic controller was struck", "traffic controller struck"]),
        ("direct", "tm_breach", ["1.2m", "1.2 m", "traffic management breach", "tgs", "without traffic management", "traffic controller sitting", "no traffic management"]),
        ("direct", "tc_equipment", ["tma", "truck mounted attenuator", "follow me", "pilot vehicle", "awv", "advance warning vehicle", "ptcd", "portable traffic"]),
        ("direct", "mop_breach", ["member of public", "mop ", "motorist", "drove through", "breached the", "ignored the"]),
        ("direct", "tm_setup", ["placing signs", "signage", "cones", "setting up", "removing signs"]),
        ("indirect", "journey", ["journey", "travelling to site", "travelling from site", "kangaroo", "livestock", "rollover"]),
        ("indirect", "utility_strike", ["power line", "powerline", "service strike", "underground", "struck a service", "overhead"]),
        ("indirect", "fitness_for_duty", ["alcohol", "drug", "fatigue", "medical episode", "positive test"]),
        ("indirect", "environmental", ["heat", "thermal", "snake", "bee", "fire"]),
        ("indirect", "manual_handling", ["back", "lifting", "strain", "manual handling"]),
        ("indirect", "slip_trip", ["slip", "trip", "fell", "fall"]),
        ("indirect", "mechanical", ["mechanical", "brake", "leaf spring", "wheel"]),
        ("indirect", "equipment_tool", ["tool", "grinder", "saw", "hand"]),
    ]
    for cls, sub, words in rules:
        if any(w in t for w in words):
            return {"classification": cls, "subcategory": sub, "reasoning": "Suggested from keywords – not yet reviewed", "reviewed": False}
    return {"classification": "indirect", "subcategory": "construction", "reasoning": "Suggested from keywords – not yet reviewed", "reviewed": False}


# ─── Commands ─────────────────────────────────────────────────────────────────


def refresh_qa_text() -> None:
    """Rebuild the alert text the AI Q&A searches (data/library-text/)."""
    subprocess.run([sys.executable, str(ROOT / "scripts" / "build-library-text.py"), "--alerts"], check=False)


def cmd_add(paths: list[str]) -> None:
    sources: list[Path] = []
    for p in [Path(x) for x in paths] or [INBOX]:
        if p.is_dir():
            sources += sorted(q for q in p.iterdir() if q.suffix.lower() == ".pdf")
        elif p.suffix.lower() == ".pdf":
            sources.append(p)
    idx = load_index()
    import hashlib

    md5 = lambda p: hashlib.md5(p.read_bytes()).hexdigest()  # noqa: E731
    filed_hashes = {md5(LIB_DIR / d["folder"] / d["filename"]) for d in idx["documents"] if (LIB_DIR / d["folder"] / d["filename"]).exists()}
    key_of = lambda e: (incident_id(e), e["folder"], e["alert"].get("short_description") if e["folder"] == "notice" else None)  # noqa: E731
    seen = {key_of(d) for d in idx["documents"]}
    added = skipped = 0
    for src in sources:
        try:
            entry = build_entry(src, src.name)
        except ValueError as e:
            print(f"  SKIP {src.name}: {e}")
            skipped += 1
            continue
        a = entry["alert"]
        key = key_of(entry)
        if key[0] is None and entry["folder"] != "notice":
            print(f"  NO NUMBER  {src.name} – left in inbox")
            skipped += 1
            continue
        if key in seen:
            h = md5(src)
            if h in filed_hashes and INBOX in src.parents:
                print(f"  duplicate  {src.name} (identical copy – removed from inbox)")
                src.unlink()
            else:
                print(f"  DUPLICATE? {src.name} – same incident and colour as a filed alert but a different file; left in inbox")
            skipped += 1
            continue
        a["tc_relevance"] = suggest_tc(a) if entry["folder"] != "notice" else None
        dest = LIB_DIR / entry["folder"] / entry["filename"]
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)
        filed_hashes.add(md5(src))
        idx["documents"].append(entry)
        seen.add(key)
        added += 1
        print(f"  added      {entry['folder']:6} {entry['filename']}")
        if INBOX in src.parents:
            src.unlink()
    save_index(idx)
    refresh_qa_text()
    print(f"\nAdded {added}, skipped {skipped}. Run 'review' to check Traffic Control relevance of new alerts.")


def cmd_reparse() -> None:
    idx = load_index()
    out = []
    for d in idx["documents"]:
        pdf = LIB_DIR / d["folder"] / d["filename"]
        if not pdf.exists():
            print(f"  missing PDF, kept as is: {pdf.relative_to(ROOT)}")
            out.append(d)
            continue
        out.append(build_entry(pdf, d.get("original_filename") or d["filename"], existing=d))
    idx["documents"] = out
    save_index(idx)
    refresh_qa_text()
    print(f"Re-read {len(out)} alerts.")


def cmd_review() -> None:
    idx = load_index()
    todo = [d for d in idx["documents"] if (d["alert"].get("tc_relevance") or {}).get("reviewed") is False]
    for d in todo:
        a = d["alert"]
        print(f"{incident_id(d)} {d['folder']:5} {a['tc_relevance']['classification']}/{a['tc_relevance']['subcategory']}: {a.get('short_description')}")
    print(f"\n{len(todo)} alert(s) to review.")


if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in ("add", "reparse", "review"):
        print(__doc__)
        sys.exit(1)
    {"add": lambda: cmd_add(sys.argv[2:]), "reparse": cmd_reparse, "review": cmd_review}[sys.argv[1]]()
