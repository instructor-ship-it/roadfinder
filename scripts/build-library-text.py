#!/usr/bin/env python3
"""
Build page-by-page text for the AI Q&A Assistant.

Reads public/library/registry.json, extracts the text of every library PDF
(one entry per PDF page) with `pdftotext` (poppler-utils) and writes
data/library-text/<docId>.json, plus data/library-text/index.json.

The /api/ai/chat route searches these pages to find the parts of the
documents that answer a question, and sends only those pages to Claude.

Run again whenever documents are added to or replaced in the library:

    python3 scripts/build-library-text.py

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


def main() -> int:
    if subprocess.run(['which', 'pdftotext'], capture_output=True).returncode != 0:
        print('pdftotext not found – install poppler-utils first', file=sys.stderr)
        return 1

    with open(REGISTRY, encoding='utf-8') as f:
        registry = json.load(f)

    os.makedirs(OUT_DIR, exist_ok=True)
    index = []

    for doc in registry.get('documents', []):
        file = doc.get('file')
        if not file:
            continue
        pdf_path = os.path.join(ROOT, 'public', file.lstrip('/'))
        if not os.path.exists(pdf_path) or not pdf_path.lower().endswith('.pdf'):
            continue

        pages = extract_pages(pdf_path)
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

    with open(os.path.join(OUT_DIR, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump({'documents': index}, f, ensure_ascii=False, indent=1)

    print(f'Done: {len(index)} documents written to data/library-text/')
    return 0


if __name__ == '__main__':
    sys.exit(main())
