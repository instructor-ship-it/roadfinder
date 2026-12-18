# Scripts

Run every script from the project folder (`roadfinder/`). None of them run as part of the
app or the build – they are tools for keeping the data and documents up to date.

## Used regularly

| Script                   | What it does                                                                                                                                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `banner_alerts.py`       | MRWA banner alert library: `add` files new PDFs from `data/banner_alerts/inbox/`, `reparse` re-reads them all, `review` lists alerts whose TC relevance needs checking                                   |
| `build-library-text.py`  | Extracts page-by-page text from the library PDFs and the banner alerts into `data/library-text/` for the AI Q&A. Re-run after adding or replacing library PDFs (`--alerts` for the alerts only)          |
| `bump-version.mjs`       | `bun run bump <patch\|minor> "Title" "Fixed: …"` – sets the new version in every file, adds the CHANGELOG and history entries, then runs the version check (`--dry-run` to preview)                      |
| `qa-accuracy.mjs`        | Asks the live AI Q&A the questions in `src/lib/qa-accuracy-cases.json` and checks the answers (needs `CLAUDE_API_KEY`; spends ~US$1 of Claude credit). Also on GitHub: Actions → "Q&A accuracy check"    |
| `build-road-regions.mjs` | Builds `data/road-regions.json` (road → region and local government by SLK) from `public/data/roads-*.json`. The server uses it when Main Roads' map server is down. Re-run after `bun run download:all` |
| `version-check.sh`       | Checks the version number matches in package.json, SettingsDrawer, README, PROJECT_CONTEXT, worklog and the test checklist                                                                               |
| `docs-sync-check.sh`     | Checks documentation is in step with the code (versions, TODOs, required doc files)                                                                                                                      |

Python scripts need `pdftotext` (poppler-utils). Node scripts need `bun install` first.

## Data downloads (run when MRWA or OpenStreetMap data needs refreshing)

| Script                        | What it does                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `build-data-manifest.mjs`     | Writes `public/data/manifest.json` (regions with road counts and file sizes) for the phone's region choice and download progress     |
| `check-data-refresh.mjs`      | Checks downloaded data against the committed copy (counts, size, points in WA); used by GitHub → Actions → "Refresh Main Roads data" |
| `download-roads.js`           | All roads from MRWA Layer 17, by region                                                                                              |
| `fix-multi-region-roads.js`   | Adds roads that cross region boundaries to each region's file                                                                        |
| `download-signage.mjs`        | Signage from the MRWA ArcGIS service                                                                                                 |
| `download-additional-data.js` | Other MRWA layers (rail crossings, regulatory signs, etc.)                                                                           |
| `download-amenities.js`       | Amenities from OpenStreetMap (Overpass API)                                                                                          |
| `download-whs-docs.js`        | WHS library documents                                                                                                                |
| `update-tgs-titles.js`        | Fills in TGS diagram titles in the TMP index                                                                                         |

## Library processing

| Script                            | What it does                                           |
| --------------------------------- | ------------------------------------------------------ |
| `process-agttm-pdfs.mjs`          | Splits/indexes the AGTTM PDFs for the page viewer      |
| `generate-extended-summaries.mjs` | Builds the extended AI summaries for library documents |
| `process-summaries.mjs`           | Batch processor for those summaries                    |
| `read-docx.mjs`                   | Prints the text of a Word document (for checking)      |

## Word / PDF document generators (older)

These write Word or PDF copies of the project documents to `download/` (git-ignored). The
Markdown files in `docs/` are the maintained versions; the `update-*.mjs` scripts contain
content frozen at RC 1.2.1 (March 2026).

| Script                                                                                                           | What it does                               |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `create-user-manual.js`, `generate-user-manual.mjs`                                                              | User Manual (Word)                         |
| `generate-rc-docs.js`, `generate-rc121-doc.mjs`, `generate-data-sources-doc.js`                                  | Release documentation (Word)               |
| `update-data-dict.mjs`, `update-docs.mjs`, `update-file-struct.mjs`, `update-glossary.mjs`, `update-rc1-doc.mjs` | RC 1.2.1 Word documents                    |
| `setup-pdf-skill.sh`                                                                                             | Installs `reportlab` for Python PDF output |
