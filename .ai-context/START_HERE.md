# Domain reference – start here

`CLAUDE.md` in the project folder covers how to work on the app. This folder holds the
domain knowledge Claude needs for traffic management questions and data work. Load the
file that fits the task rather than all of them.

## Quick-load phrases

| Say                                               | Claude reads                                              | For                                         |
| ------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------- |
| "Load the MMS frame logic" / "Load the TGS logic" | `docs/MMS_Frame_Logic.md` + `docs/MMS_Frame_Layouts.json` | MMS sign frame and TGS layout rules         |
| "Load the GIS datasets"                           | `.ai-context/mrwa-gis-datasets.md`                        | MRWA GIS services, layer IDs, drainage data |
| "Load the banner alert workflow"                  | `.ai-context/banner-alert-workflow.md`                    | Filing and tagging MRWA banner alert PDFs   |
| "Read the .ai-context folder"                     | everything in this folder                                 | Full domain context                         |

## Files

| File                       | Contents                                                                       |
| -------------------------- | ------------------------------------------------------------------------------ |
| `mms-tgs-logic.md`         | Summary of the MMS frame rules, RF-046/047 layouts and the TGS diagram index   |
| `banner-alert-workflow.md` | Banner alert types, the processing script, fields, and how to tag TC relevance |
| `mrwa-gis-datasets.md`     | MRWA ArcGIS services and layers, record counts, drainage datasets              |

## Rules that apply everywhere

1. **Don't guess MMS frame layouts** – the rules are in `docs/MMS_Frame_Logic.md`.
2. **Standards:** AGTTM Part 3, AS 1742.3, MRWA Code of Practice, MRWA TMP/TGS diagrams
   (RF series). On WA roads give the MRWA requirement first.
3. **No blank MMS plates** – match frame size to plate count.
4. **ROAD WORK AHEAD is one plate**, not two.
5. **The lowest speed frame** gets REDUCE SPEED on plate 3 and departure messaging on the reverse.
6. **XX AHEAD comes before the regulatory XX sign** – advisory first, then regulatory.
7. **Check known MRWA GIS endpoints** in `mrwa-gis-datasets.md` before searching for new ones.

## Where the reference data lives

- TGS diagram index: `public/library/mrwa/tmp/tgs-index.json` (200+ diagrams, 13 categories)
- Banner alerts: `public/library/alerts-data/index.json` (201 incident alerts Mar 2022 – Sep 2026, plus 2 advice notices)
- Library page text for searching documents: `data/library-text/`
- Speed overrides: `public/data/speed-overrides.json`
