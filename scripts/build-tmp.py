#!/usr/bin/env python3
"""
Build the Expanded Library's TMP section from a Main Roads non-complex TMP PDF.

    python3 scripts/build-tmp.py --pdf "TMP_0922-01531_Rev_7.pdf" --revision 7 \
        --effective "July 2026" --expiry "July 2027" [--skip-images]

Writes into public/library/mrwa/tmp/:
  pages/page-NNN.pdf      one PDF per page (what the TMP viewer and AI Q&A sources open)
  preview/page-NNN.webp   page images for the thumbnails
  tmp-<doc>-rev<N>-<region>-partK.pdf   the whole TMP in parts under 50 MB (GitHub limit 100 MB)
  catalog.json            document details + one entry per page (title, drawing number…)
  toc.json                contents (sections and appendices) from the TMP's contents pages
  index.json              short text of each page (for search)
  tgs-index.json          every TGS drawing, grouped by series, with posted/temporary speed
                          and implementation level from the TMP's approved drawing register
and prints a report of what changed against the previous tgs-index.json.

How the TGS index is built (and checked):
  * the drawing number, series and title come from each drawing's title block
    ("GENERIC TRAFFIC GUIDANCE SCHEME" … "DRAWING NO"), read with word positions
  * speeds, description and implementation level come from the register tables in
    section 7.1 ("TGS Number  TGS Category  Posted Speed  Temporary Speed …")
  * every drawing page must have exactly one drawing number, numbers must be unique, and
    differences between the register and the drawings are reported for a person to check
"""
import argparse
import html
import json
import os
import re
import subprocess
import sys
from collections import defaultdict, Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'library', 'mrwa', 'tmp')

SERIES = [
    ('IW', 'Setup and Guidance Drawings'),
    ('IS', 'Traffic Management Insets'),
    ('RF-Guide', 'End of Queue Protection Guidance'),
    ('EW', 'Emergency Response Setups'),
    ('AC', 'Aftercare Arrangements'),
    ('IN', 'Inspection Setups'),
    ('LC', 'Lane Closure Setups'),
    ('LS', 'Lateral Shift Setups'),
    ('MS2', 'Class 2 Mobile Scenarios'),
    ('MS3', 'Class 3 Mobile Scenarios'),
    ('RA', 'Rail Approach Setups'),
    ('RF', 'Reversible Flow Setups'),
    ('STLI', 'Short Term Low Impact'),
    ('TH', 'Traffic Hold Setups'),
    ('WR', 'Works off Road Setups'),
]
EOQ_GUIDES = {'RF-022', 'RF-023', 'RF-044'}
IMPLEMENTATION = [
    'Independent Works Crew',
    'TMI with BWTM',
    'TMI with 3 Months Experience',
    'Additional Planning & Approvals',
]


def run(cmd):
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout


def page_texts(pdf):
    return run(['pdftotext', '-layout', pdf, '-']).split('\f')


def parse_toc(texts):
    toc, current = [], None
    for page in texts[:12]:
        if 'CONTENTS' not in page and not toc:
            continue
        for line in page.split('\n'):
            m = re.match(r'^\s*(\d+(?:\.\d+)*)\.?\s+(.+?)\s*\.{3,}\s*(\d+)\s*$', line)
            if not m:
                continue
            section, title, pg = m.group(1), m.group(2).strip(), int(m.group(3))
            item = {'section': section, 'title': title, 'page': pg}
            if '.' not in section:
                current = {**item, 'children': []}
                toc.append(current)
            elif current is not None and section.count('.') == 1:
                current['children'].append(item)
    for t in toc:
        if not t['children']:
            del t['children']
    return toc


def find_appendices(texts):
    """Appendices and their sub-entries, from the contents pages."""
    out = []
    start = next(i for i, t in enumerate(texts[:12]) if 'CONTENTS' in t.upper())
    for page in texts[start:start + 4]:
        for line in page.split('\n'):
            m = re.match(r'^(\s*)(Appendix ([A-Z])\s*[–-]\s*)?(.+?)\s*\.{3,}\s*(\d+)\s*$', line)
            if not m:
                continue
            if m.group(3):
                out.append({'section': m.group(3), 'title': f"Appendix {m.group(3)} - {m.group(4).strip()}",
                            'page': int(m.group(5)), 'isAppendix': True, 'children': []})
            elif out and m.group(1) and not re.match(r'\d', m.group(4)):
                sub = out[-1]
                sub['children'].append({'section': f"{sub['section']}.{len(sub['children']) + 1}",
                                        'title': m.group(4).strip(), 'page': int(m.group(5))})
    for x in out:
        if not x['children']:
            del x['children']
    if out:
        out[-1]['isTgs'] = True  # the last appendix holds the TGS drawings
    return out


def parse_register(texts):
    rows = {}
    for n, page in enumerate(texts, start=1):
        for line in page.split('\n'):
            s = line.strip()
            if not re.match(r'^[A-Z]{2,4}\d?-\d{3}[A-Z]?\s', s):
                continue
            cols = re.split(r'\s{2,}', s)
            if len(cols) == 6 and cols[5] in IMPLEMENTATION:
                rows[cols[0]] = dict(category=cols[1], posted=cols[2], temp=cols[3],
                                     desc=cols[4], impl=cols[5])
            elif cols[0].startswith('IN-') and len(cols) >= 4:  # inspection setups: no description column
                rows[cols[0]] = dict(category=cols[1], posted=cols[2], temp=cols[3],
                                     desc='', impl=None)
        # Tables 45/46 (setup and guidance, emergency): "Description    IW-001".
        # IS rows only say "Side Road Inset Drawings" – the title blocks are more specific.
        for line in page.split('\n'):
            m = re.match(r'^\s*(\S.*?)\s{2,}((?:IW|EW)-\d{3}[A-Z]?)\s*$', line)
            if m and m.group(2) not in rows:
                desc = m.group(1).replace('TGS-IW-002 ', '')
                rows[m.group(2)] = dict(category='', posted='', temp='', desc=desc, impl=None)
    return rows


def title_blocks(pdf, first, last):
    """Drawing number, title lines and date from each drawing page's title block."""
    xml = run(['pdftotext', '-f', str(first), '-l', str(last), '-bbox', pdf, '-'])
    blocks = {}
    for i, pg in enumerate(re.split(r'<page ', xml)[1:]):
        n = first + i
        words = [(float(a), float(b), float(c), float(d), html.unescape(w)) for a, b, c, d, w in
                 re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', pg)]
        anchor = None
        for g in [w for w in words if w[4] == 'GENERIC']:
            line = sorted(w for w in words if abs(w[1] - g[1]) < 2 and g[0] - 1 <= w[0] < g[0] + 400)
            if 'SCHEME' in ' '.join(x[4] for x in line):
                anchor = (g, line[-1])
                break
        if not anchor:
            blocks[n] = None
            continue
        g, last_word = anchor
        ybot = min([w[1] for w in words if w[4] == 'DRAWING' and w[1] > g[1]], default=g[1] + 80)
        x0, x1 = g[0] - 80, last_word[2] + 80
        rows = defaultdict(list)
        for w in words:
            if g[1] + 3 < w[1] < ybot - 0.5 and x0 < w[0] < x1:
                rows[round(w[1])].append(w)
        lines = [' '.join(x[4] for x in sorted(v)) for _, v in sorted(rows.items())]
        lines = [l for l in lines if not re.fullmatch(r'[\d\s≤<>-]+', l)]
        # drop fragments of the drawing beside the title block ('IN PLACE', 'km/h', 'MMS-RC-5')
        lines = [l for l in lines if (len(l) >= 10 and not re.fullmatch(r'MMS-[A-Z0-9-]+', l))
                 or re.fullmatch(r'\d OF \d', l)]
        tail = ' '.join(x[4] for x in sorted((w for w in words if ybot - 1 < w[1] < ybot + 40
                                              and x0 - 120 < w[0] < x1 + 120),
                                             key=lambda w: (round(w[1]), w[0])))
        m = re.search(r'0922-0153[1I]-([A-Z]{2,4}\d?)-(\d{3,4})([A-Z]?)\b', tail)
        # Some title blocks have a 4-digit number ("MS2-0010") – normalise to 3 digits
        number = f'{m.group(1)}-{int(m.group(2)):03d}{m.group(3)}' if m else None
        date = re.search(r'(20\d\d\s+[A-Z]{3})', tail)
        blocks[n] = dict(id=number, lines=lines, date=date.group(1) if date else None)
    return blocks


ACRONYMS = {'VMB', 'VMS', 'TMA', 'TC', 'FAB', 'MMS', 'TGS', 'PTCD', 'RTM', 'TMP', 'EOQ', 'MRWA'}


def sentence(s):
    """'WORK AREA WITHIN 1.2m' → 'Work area within 1.2m' (keeps units and acronyms)."""
    s = s.strip()
    letters = [c for c in s if c.isalpha()]
    if not letters or sum(c.isupper() for c in letters) / len(letters) < 0.7:
        return s
    words = [w if w.strip('(),-') in ACRONYMS or re.fullmatch(r'[A-Z]+-[A-Z0-9-]+', w) else w.lower()
             for w in s.split(' ')]
    out = ' '.join(words)
    return out[:1].upper() + out[1:]


def series_of(drawing_id):
    if drawing_id in EOQ_GUIDES:
        return 'RF-Guide'
    return drawing_id.split('-')[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pdf', required=True)
    ap.add_argument('--revision', required=True)
    ap.add_argument('--doc-number', default='0922-01531')
    ap.add_argument('--region', default='wheatbelt')
    ap.add_argument('--region-name', default='Wheatbelt Region')
    ap.add_argument('--effective', required=True)
    ap.add_argument('--expiry', required=True)
    ap.add_argument('--skip-images', action='store_true')
    a = ap.parse_args()

    pdf = os.path.abspath(a.pdf)
    texts = page_texts(pdf)
    if texts and not texts[-1].strip():
        texts = texts[:-1]
    total = len(texts)
    print(f'{total} pages')

    # First drawing page: first page with a TGS title block after the checklist
    tgs_first = next(i + 1 for i, t in enumerate(texts)
                     if i > 100 and 'GENERIC TRAFFIC GUIDANCE SCHEME' in t and 'DRAWING NO' in t)
    blocks = title_blocks(pdf, tgs_first, total)
    register = parse_register(texts)

    problems = []
    missing = [n for n, b in blocks.items() if not b or not b['id']]
    if missing:
        problems.append(f'Drawing pages without a readable drawing number: {missing}')
    ids = Counter(b['id'] for b in blocks.values() if b and b['id'])
    dups = [i for i, c in ids.items() if c > 1]
    if dups:
        problems.append(f'Drawing numbers on more than one page: {dups}')
    in_register_only = sorted(set(register) - set(ids))
    if in_register_only:
        problems.append(f'In the drawing register but no drawing page: {in_register_only}')

    # ── TGS index ──
    entries = defaultdict(list)
    page_info = {}
    for n, b in sorted(blocks.items()):
        if not b or not b['id']:
            continue
        r = register.get(b['id'], {})
        detail = ' – '.join(sentence(l) for l in b['lines'][1:] if not re.fullmatch(r'\d OF \d', l))
        sheet = next((l for l in b['lines'] if re.fullmatch(r'\d OF \d', l)), None)
        if r.get('impl'):
            # Approved TGS register row: its description, plus what the title block adds
            title = r['desc'] or detail
            if r['desc'] and detail and detail.lower() != r['desc'].lower():
                title = f"{r['desc']} – {detail}"
        else:
            # Guide and emergency drawings: the title block names the drawing on the page
            # (tables 45/46 don't always line up with the drawings)
            # except emergency setups, whose table 46 names are fuller than their title blocks
            title = (r.get('desc') if b['id'].startswith('EW-') else None) or detail or r.get('desc') \
                or sentence(b['lines'][0] if b['lines'] else b['id'])
        if sheet:
            title += f' ({sheet.replace(" OF ", "/")})'
        impl = r.get('impl')
        s = series_of(b['id'])
        if not impl:
            impl = {'IW': 'Guide', 'IS': 'Guide', 'RF-Guide': 'Guide', 'EW': 'Emergency Only',
                    'IN': 'Inspection'}.get(s)
        entry = {'id': b['id'], 'title': title, 'page': n}
        if r.get('posted'):
            entry['postedSpeed'] = r['posted']
        if r.get('temp'):
            entry['tempSpeed'] = r['temp']
        if impl:
            entry['implementation'] = impl
        if b.get('date'):
            entry['drawingDate'] = b['date']
        entries[s].append(entry)
        page_info[n] = (s, entry)

    known = [k for k, _ in SERIES]
    for s in entries:
        if s not in known:
            problems.append(f'Unknown drawing series {s} – add it to SERIES')
    tgs_index = [{'category': k, 'categoryName': name,
                  'entries': sorted(entries[k], key=lambda e: e['id'])}
                 for k, name in SERIES if entries.get(k)]

    # ── Contents and page titles ──
    toc = parse_toc(texts) + find_appendices(texts)
    flat = []
    for t in toc:
        flat.append((t['page'], t['title']))
        for c in t.get('children', []):
            flat.append((c['page'], f"{c['section']} {c['title']}"))
    flat.sort()

    def page_title(n):
        if n == 1:
            return 'Cover Page'
        named = {2: 'Generic Drawing Register', 3: 'Revision Register'}
        if n in named:
            return named[n]
        if 4 <= n <= 6:
            return 'Contents'
        if n == 7:
            return 'Glossary'
        title = None
        for pg, t in flat:
            if pg <= n:
                title = t
        return title or f'Page {n}'

    doc_id = f'mrwa-tmp-{a.doc_number}-rev{a.revision}'
    manifest, index = [], []
    for n in range(1, total + 1):
        item = {'num': n, 'file': f'pages/page-{n:03d}.pdf', 'preview': f'preview/page-{n:03d}.webp',
                'title': page_title(n), 'has_tgs': n in page_info}
        if n in page_info:
            s, e = page_info[n]
            item.update(title=f"{e['id']}: {e['title']}", drawingId=e['id'], drawingTitle=e['title'],
                        category=s)
            for k in ('postedSpeed', 'tempSpeed', 'implementation'):
                if k in e:
                    item[k] = e[k]
        p = os.path.join(OUT, item['file'])
        if os.path.exists(p):
            item['size_kb'] = round(os.path.getsize(p) / 1024)
        manifest.append(item)
        snippet = re.sub(r'\s+', ' ', texts[n - 1]).strip()[:200]
        index.append({'n': n, 't': item['title'], 's': snippet, 'g': item['has_tgs']})

    catalog = {
        'document': {
            'id': doc_id,
            'title': 'Non-Complex Traffic Management Arrangements',
            'subtitle': f'{a.region_name} - {a.effective} to {a.expiry}',
            'category': 'MRWA', 'subcategory': 'TMP',
            'docNumber': a.doc_number,
            'author': 'Michael Reed', 'authority': 'Main Roads Western Australia',
            'region': a.region_name,
            'effective_date': a.effective, 'expiry_date': a.expiry,
            'revision': str(a.revision),
            'tags': ['TMP', 'Traffic Management', a.region_name.split()[0], 'Non-Complex', 'TGS'],
            'pages_total': total,
            'tgs_count': len(page_info),
            'tgs_first_page': tgs_first,
        },
        'manifest': manifest,
    }

    # ── Report changes against the previous index ──
    old_path = os.path.join(OUT, 'tgs-index.json')
    report = []
    if os.path.exists(old_path):
        old = {e['id']: e for c in json.load(open(old_path)) for e in c['entries']}
        new = {e['id']: e for c in tgs_index for e in c['entries']}
        added, removed = sorted(set(new) - set(old)), sorted(set(old) - set(new))
        speed = [f"{i}: {old[i].get('postedSpeed')}/{old[i].get('tempSpeed')} → "
                 f"{new[i].get('postedSpeed')}/{new[i].get('tempSpeed')}"
                 for i in sorted(set(old) & set(new))
                 if (old[i].get('postedSpeed'), old[i].get('tempSpeed')) !=
                    (new[i].get('postedSpeed'), new[i].get('tempSpeed'))]
        impl = [f"{i}: {old[i].get('implementation')} → {new[i].get('implementation')}"
                for i in sorted(set(old) & set(new))
                if old[i].get('implementation') != new[i].get('implementation')]
        report = [f'Drawings: {len(old)} → {len(new)}', f'Added ({len(added)}): {", ".join(added)}',
                  f'Removed ({len(removed)}): {", ".join(removed)}',
                  f'Speed changes ({len(speed)}):', *speed,
                  f'Implementation changes ({len(impl)}):', *impl]

    if not a.skip_images:
        os.makedirs(os.path.join(OUT, 'pages'), exist_ok=True)
        os.makedirs(os.path.join(OUT, 'preview'), exist_ok=True)
        run(['qpdf', '--split-pages=1', pdf, os.path.join(OUT, 'pages', 'page-%d.pdf')])
        for n in range(1, total + 1):
            png = os.path.join(OUT, 'preview', f'page-{n:03d}')
            run(['pdftoppm', '-r', '150', '-png', '-singlefile',
                 os.path.join(OUT, 'pages', f'page-{n:03d}.pdf'), png])
            from PIL import Image
            Image.open(png + '.png').convert('RGB').save(png + '.webp', 'WEBP', quality=72, method=4)
            os.remove(png + '.png')

    with open(os.path.join(OUT, 'catalog.json'), 'w') as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)
    with open(os.path.join(OUT, 'toc.json'), 'w') as f:
        json.dump(toc, f, ensure_ascii=False, indent=2)
    with open(os.path.join(OUT, 'index.json'), 'w') as f:
        json.dump(index, f, ensure_ascii=False)
    with open(os.path.join(OUT, 'tgs-index.json'), 'w') as f:
        json.dump(tgs_index, f, ensure_ascii=False, indent=2)

    print(f'{len(page_info)} TGS drawings from page {tgs_first}; {len(toc)} contents entries')
    if report:
        print('\nChanges against the previous TGS index:\n  ' + '\n  '.join(report))
    if problems:
        print('\nCHECK THESE:\n  ' + '\n  '.join(problems))


if __name__ == '__main__':
    sys.exit(main())
