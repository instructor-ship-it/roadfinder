#!/usr/bin/env python3
"""
Build page-by-page text for the AI Q&A Assistant.

Reads public/library/registry.json, extracts the text of every library PDF
(one entry per PDF page) with `pdftotext` (poppler-utils) and writes
data/library-text/<docId>.json, plus data/library-text/index.json.

The /api/ai/chat route searches these pages to find the parts of the
documents that answer a question, and sends only those pages to Claude.

It also writes data/library-text/mrwa-banner-alerts.json: the MRWA safety
(banner) alerts from public/library/alerts-data/, one entry per alert, so the
AI Q&A can answer questions about past incidents ("MRWA Safety Alerts" option).

Run again whenever documents are added to or replaced in the library:

    python3 scripts/build-library-text.py            # library + alerts
    python3 scripts/build-library-text.py --alerts   # alerts only
                                                     # (banner_alerts.py runs this)

Requires: pdftotext (apt install poppler-utils / brew install poppler)
"""

import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGISTRY = os.path.join(ROOT, 'public', 'library', 'registry.json')
OUT_DIR = os.path.join(ROOT, 'data', 'library-text')
ALERTS_DIR = os.path.join(ROOT, 'public', 'library', 'alerts-data')
ALERTS_GROUP = 'mrwa-banner-alerts'

MIN_PAGE_CHARS = 40  # skip blank / image-only pages


def clean(text: str) -> str:
    text = text.replace('­', '')  # soft hyphen
    text = re.sub(r'-\n(?=[a-z])', '', text)  # join hyphenated line breaks
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n\s*\n+', '\n', text)
    return text.strip()


def extract_pages(pdf_path: str) -> list[str]:
    result = subprocess.run(
        ['pdftotext', '-enc', 'UTF-8', pdf_path, '-'],
        capture_output=True,
        text=True,
        errors='ignore',
    )
    if result.returncode != 0:
        return []
    return [clean(p) for p in result.stdout.split('\f')]


def alert_doc_id(filename: str) -> str:
    """Id the PDF viewer and Q&A use for one alert (file name without .pdf)."""
    return 'alert-' + re.sub(r'\.pdf$', '', filename, flags=re.I)


def alert_label(d: dict) -> str:
    a = d['alert']
    if a.get('eqsafe_number'):
        return f"EQ#{a['eqsafe_number']}"
    return a.get('incident_number') or 'Notice'


def build_alerts() -> dict | None:
    """Write data/library-text/mrwa-banner-alerts.json; return its index entry."""
    try:
        with open(os.path.join(ALERTS_DIR, 'index.json'), encoding='utf-8') as f:
            alerts = json.load(f).get('documents', [])
    except FileNotFoundError:
        return None

    status_words = {'active': 'active', 'closed': 'closed', 'info': 'advice'}
    entries = []
    for d in alerts:
        a = d['alert']
        pdf = os.path.join(ALERTS_DIR, d['folder'], d['filename'])
        if not os.path.exists(pdf):
            continue
        body = '\n'.join(extract_pages(pdf))
        # Drop the document-number / page footer lines
        body = re.sub(r'^D\d{2}#\d+.*Page \d+ of \d+\s*$', '', body, flags=re.M).strip()
        label = alert_label(d)
        colour = a.get('banner_colour') or d['folder'].title()
        notice = a.get('notice_type') or ''
        desc = a.get('short_description') or ''
        tc = a.get('tc_relevance') or {}
        head = [
            f"MRWA safety alert {label} – {colour} {notice}: {desc}",
            f"Date of incident: {a.get('date_of_incident') or 'unknown'}"
            + (' (estimated)' if a.get('date_estimated') else '')
            + (f", time {a['time_of_incident']}" if a.get('time_of_incident') else ''),
        ]
        for key, name in (
            ('road', 'Road'),
            ('directorates', 'Region/directorate'),
            ('work_activity', 'Work activity'),
            ('event_type', 'Event type'),
            ('actual_consequence', 'Actual consequence'),
            ('potential_consequence', 'Potential consequence'),
        ):
            if a.get(key):
                head.append(f'{name}: {a[key]}')
        if tc.get('classification'):
            head.append(
                'Traffic control relevance: '
                + ('direct' if tc['classification'] == 'direct' else 'indirect')
                + (f" ({tc['subcategory'].replace('_', ' ')})" if tc.get('subcategory') else '')
            )
        head.append(f"Alert status: {status_words.get(d.get('status'), d.get('status') or '')}")
        text = '\n'.join(head) + '\n\n' + body
        if len(text) < MIN_PAGE_CHARS:
            continue
        date = a.get('date_of_incident') or ''
        entries.append(
            {
                'page': 1,
                'docId': alert_doc_id(d['filename']),
                'title': f"MRWA safety alert {label} ({colour} {notice.lower()}) – {desc}, {date}".strip(),
                'shortTitle': f'MRWA alert {label} ({colour})',
                'status': f"{colour} {notice.lower()}, {status_words.get(d.get('status'), '')}".strip(', '),
                'text': text,
            }
        )

    record = {
        'id': ALERTS_GROUP,
        'title': 'MRWA Safety Alerts (banner alerts)',
        'shortTitle': 'MRWA Safety Alerts',
        'agency': 'Main Roads WA',
        'category': 'safety-alerts',
        'type': 'safety-alert',
        'status': '',
        'pages': entries,
    }
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, f'{ALERTS_GROUP}.json'), 'w', encoding='utf-8') as f:
        json.dump(record, f, ensure_ascii=False, separators=(',', ':'))
    words = sum(len(e['text'].split()) for e in entries)
    print(f'  {ALERTS_GROUP}: {len(entries)} alerts, {words} words')
    return {'id': ALERTS_GROUP, 'shortTitle': record['shortTitle'], 'pages': len(entries), 'words': words}


def tgs_headings() -> dict[int, str]:
    """TMP page number → a heading naming the TGS drawing on that page.

    The text of a drawing page is scattered sign labels, so the AI search could not tell
    which drawing it was. The heading (from catalog.json, built by build-tmp.py) gives the
    drawing number, title, series, speeds and implementation level.
    """
    base = os.path.join(ROOT, 'public', 'library', 'mrwa', 'tmp')
    try:
        with open(os.path.join(base, 'catalog.json'), encoding='utf-8') as f:
            manifest = json.load(f)['manifest']
        with open(os.path.join(base, 'tgs-index.json'), encoding='utf-8') as f:
            series = {c['category']: c['categoryName'] for c in json.load(f)}
    except (FileNotFoundError, KeyError, ValueError):
        return {}
    out = {}
    for m in manifest:
        if not m.get('drawingId'):
            continue
        parts = [f"TGS drawing {m['drawingId']}: {m.get('drawingTitle', '')}"
                 f" ({series.get(m.get('category'), m.get('category', ''))})"]
        if m.get('postedSpeed') not in (None, '', '-'):
            parts.append(f"Posted speed {m['postedSpeed']}")
        if m.get('tempSpeed') not in (None, '', '-'):
            parts.append(f"temporary speed {m['tempSpeed']}")
        if m.get('implementation'):
            parts.append(f"implementation: {m['implementation']}")
        out[m['num']] = '. '.join(parts) + '.'
    return out


def write_index(entries: list[dict]) -> None:
    with open(os.path.join(OUT_DIR, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump({'documents': entries}, f, ensure_ascii=False, indent=1)


def main() -> int:
    if subprocess.run(['which', 'pdftotext'], capture_output=True).returncode != 0:
        print('pdftotext not found – install poppler-utils first', file=sys.stderr)
        return 1

    if '--alerts' in sys.argv[1:]:
        entry = build_alerts()
        index_path = os.path.join(OUT_DIR, 'index.json')
        try:
            with open(index_path, encoding='utf-8') as f:
                index = [e for e in json.load(f)['documents'] if e['id'] != ALERTS_GROUP]
        except (FileNotFoundError, KeyError, ValueError):
            index = []
        if entry:
            index.append(entry)
        write_index(index)
        return 0

    with open(REGISTRY, encoding='utf-8') as f:
        registry = json.load(f)

    os.makedirs(OUT_DIR, exist_ok=True)
    index = []
    headings = tgs_headings()

    for doc in registry.get('documents', []):
        file = doc.get('file')
        if not file:
            continue
        pdf_path = os.path.join(ROOT, 'public', file.lstrip('/'))
        if not os.path.exists(pdf_path) or not pdf_path.lower().endswith('.pdf'):
            continue

        pages = extract_pages(pdf_path)
        if doc.get('category') == 'mrwa-tmp' and headings:
            first = doc.get('firstPage', 1)
            pages = [
                f'{headings[first + i]}\n{text}' if first + i in headings and text else text
                for i, text in enumerate(pages)
            ]
        kept = [
            {'page': i + 1, 'text': text}
            for i, text in enumerate(pages)
            if len(text) >= MIN_PAGE_CHARS
        ]
        if not kept:
            print(f'  skip {doc["id"]}: no text (scanned/image PDF)')
            continue

        record = {
            'id': doc['id'],
            'title': doc.get('title', doc['id']),
            'shortTitle': doc.get('shortTitle', doc['id']),
            'agency': doc.get('agency', ''),
            'category': doc.get('category', ''),
            'type': doc.get('type', ''),
            'status': doc.get('status', ''),
            'pages': kept,
        }
        with open(os.path.join(OUT_DIR, f'{doc["id"]}.json'), 'w', encoding='utf-8') as f:
            json.dump(record, f, ensure_ascii=False, separators=(',', ':'))

        words = sum(len(p['text'].split()) for p in kept)
        index.append(
            {
                'id': doc['id'],
                'shortTitle': record['shortTitle'],
                'pages': len(kept),
                'words': words,
            }
        )
        print(f'  {doc["id"]}: {len(kept)} pages, {words} words')

    alerts_entry = build_alerts()
    if alerts_entry:
        index.append(alerts_entry)
    write_index(index)

    print(f'Done: {len(index)} documents written to data/library-text/')
    return 0


if __name__ == '__main__':
    sys.exit(main())
