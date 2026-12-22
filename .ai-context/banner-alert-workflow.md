# Banner alert workflow

## What banner alerts are

MRWA safety notices, emailed to Main Roads personnel and contracting organisations. They are
**not** the live traffic alerts from the Travel Map (those are in
`docs/MRWA_Banner_Alerts_Library.md`).

| Colour       | Notice                 | When                                                                               |
| ------------ | ---------------------- | ---------------------------------------------------------------------------------- |
| Red          | Preliminary            | Serious incident, LTI, or near miss with high potential                            |
| Amber        | Preliminary            | Significant incident or near miss                                                  |
| Grey         | Final                  | After the ICAM investigation – contributing factors, corrective actions, learnings |
| Blue, Purple | General / local advice | Safety advice with no incident (e.g. total fire ban rules, excavation signage)     |

Red/Amber and the later Grey for the same incident share an incident number:

- **EQSafe number** (5 digits, e.g. 36179) – alerts up to early 2026
- **INC number** (e.g. INC-0279) – the newer system from 2026. Filenames write it many ways
  (`INC0076`, `INC -0000174`); the script stores it as `INC-0076`.

A few incidents changed numbering mid-investigation (Red has an EQSafe number, Grey an INC
number). The script pairs these by matching descriptions; pairs it can't match are listed by
hand in `MANUAL_PAIRS` in `scripts/banner_alerts.py`.

## Where they live

- `public/library/alerts-data/index.json` – the index the app reads (Alerts page and SWMS builder)
- `public/library/alerts-data/{red,amber,grey,notice}/` – the PDFs, named
  `YYYY-MM-DD_<number>_<Colour>-<Preliminary|Final|Notice>_<Description>.pdf`
- `data/banner_alerts/inbox/` – new PDFs waiting to be filed

## Adding new alerts

1. Put the PDFs in `data/banner_alerts/inbox/`, keeping MRWA's file names (the script reads
   the colour, number and date from them).
2. `python3 scripts/banner_alerts.py add` – reads each PDF, files it, adds it to the index,
   links Red ↔ Grey, and removes it from the inbox. It leaves a file in the inbox and says why
   when it has no incident number, or when it's a _different_ file for an incident already filed
   (compare the two and keep the corrected one).
3. `python3 scripts/banner_alerts.py review` – lists new alerts whose TC relevance is only a
   keyword guess. **Read each one** and set `alert.tc_relevance` in the index:
   `{ "classification": "direct" | "indirect", "subcategory": "...", "reasoning": "one line" }`
   (remove `"reviewed": false`).
   The subcategory also decides which SWMS builder work activities show the alert
   (`alertHazardTypes` in `public/data/swms-data.json`), so pick it carefully.
4. `python3 scripts/build-library-text.py --alerts` – rebuilds the alert text the AI Q&A
   searches (`data/library-text/mrwa-banner-alerts.json`) so it has the new TC relevance.
   (`add` and `reparse` already run this, but step 3 changes the index afterwards.)
5. Commit the index, the new PDFs, `data/library-text/` and the emptied inbox together.

`python3 scripts/banner_alerts.py reparse` re-reads every filed PDF (after improving the
parser). Hand-set `tc_relevance` is kept; links, statuses and dates are rebuilt.

## TC relevance

**Direct** – about the traffic control function itself:
`tc_injured` (TC hurt on duty, incl. traffic escort wardens), `tm_breach` (1.2 m rule, working
in a live lane, wrong or no TGS, TC in the live lane), `mop_breach` (member of public breaching
or hitting the TC setup, running a stop/PTCD), `tm_setup` (setting up or removing TM under
traffic), `tc_equipment` (TMA, follow-me / pilot vehicle, AWV, TC vehicle).

**Indirect** – other road work safety incidents:
`journey`, `vehicle_incident`, `manual_handling`, `slip_trip`, `equipment_tool`, `mechanical`,
`environmental`, `fitness_for_duty`, `construction`, `utility_strike`, `road_furniture`,
`security`.

Advice notices (Blue/Purple) have no TC relevance and show under **Notices** in the app.

## Fields the script extracts

From the table: date and time of incident, directorate/region, Main Roads or contractor,
event type, actual and potential consequence, short description. From the body: "What
happened" / "Executive summary" paragraphs (`key_details`), contributing factors, corrective
actions, additional learnings. Also: critical risk profile, LTI/MTI, WorkSafe notified, ICAM
type, distribution reference and date, first road named, and a keyword-based "3+1 pillars"
score. When a PDF has no incident date the script uses the paired alert's date, or the date
in the text, and marks it `date_estimated: true`.

## Library at a glance (Dec 2026)

225 incident alerts (152 Red, 73 Grey; 63 direct, 162 indirect), 2 advice notices, 41
Red ↔ Grey pairs. Incidents from March 2022 to November 2026.

One notice can cover more than one incident (INC-0648 also covers INC-0666, same
intersection): it is filed under the first number. Filenames from phone uploads may have
underscores in place of spaces – put the spaces back before running `add`.
An entry's optional `received` (e.g. "MRWA email, 1 December 2026") records where it came
from; it is set by hand, kept by `reparse`, and shown in the alert's details in the app.
