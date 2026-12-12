# MMS Frame Layout Logic for Australian TGS Diagrams

# Generated: 2026-04-22

# Purpose: Self-contained reference so any AI session can understand MMS framing rules

# without retraining. Read this file first when working with TGS/MMS layouts.

===============================================================================
SECTION 1: WHAT IS AN MMS (MULTI-MESSAGE SIGN)?
===============================================================================

- An MMS is a modular sign frame that holds interchangeable sign plates
- Plates slide/clip into the frame in vertical slots
- A single frame can hold 1, 2, or 3 plates stacked vertically
- On reversible flow setups, frames can be double-sided (approach + departure)
- MMS codes (e.g. MMS-ADV-11, MMS-REG-1) identify standard plate types:
  - ADV = Advisory (warning, no legal speed change)
  - REG = Regulatory (legally enforceable)
  - TER = Termination (ending a zone)

===============================================================================
SECTION 2: PLATE COUNT RULES
===============================================================================

RULE 2.1: A frame may hold 1, 2, or 3 plates — NEVER more than 3
RULE 2.2: 2 plates per frame is the most common and preferred configuration
RULE 2.3: 3 plates is the maximum — beyond that readability suffers at speed
RULE 2.4: On high-speed roads (>=100 km/h), 2 plates is preferred for readability
RULE 2.5: NO BLANK PLATES — never leave an empty slot in a frame

- Use a single-plate frame for 1 plate, double for 2, triple for 3
- Never use a larger frame with a blank/empty plate slot
  RULE 2.6: "ROAD WORK AHEAD" is ONE plate, not two separate words

===============================================================================
SECTION 3: APPROACH SIDE — SPEED REDUCTION FRAMES
===============================================================================

Checked against the Wheatbelt TMP Rev 7 drawings RF-046 (TMP page 335) and RF-047
(page 336), July 2026. (Corrected Dec 2026 – earlier versions of this section put
DRIVE SLOWLY on the 80 frame, the worker symbolic on the 60 frame and the control
device on the 40 frame, and had several MMS codes swapped.)

RULE 3.1: SPEED STEP SEQUENCE

- Speed reduces in steps: Posted -> 80 -> 60 -> 40 (as needed), one frame per step
- The 80 step is used only on posted speeds >= 100 km/h (300 m before the next frame)
- On RF-046 the 60 step is used only on posted speeds >= 80 km/h (200 m before the 40)

RULE 3.2: FRAMES AS DRAWN ON RF-046 (40 km/h worksite, work within 1.2 m)

F1 | 80 (MMS-REG-1) | ROAD WORK AHEAD (MMS-ADV-38) [posted >= 100 only]
F2 | 60 (MMS-REG-1) | ROAD WORK AHEAD (MMS-ADV-38) | DRIVE SLOWLY (MMS-ADV-11) [posted >= 80 only]
F3 | 40 (MMS-REG-1) | WORKERS symbolic (MMS-ADV-52A) | REDUCE SPEED (MMS-ADV-28) <- lowest speed frame

RULE 3.3: FRAMES AS DRAWN ON RF-047 (60 km/h worksite, work 1.2 m – 3.0 m)

F1 | 80 (MMS-REG-1) | ROAD WORK AHEAD (MMS-ADV-38) [posted >= 100 only]
F2 | 60 (MMS-REG-1) | WORKERS symbolic (MMS-ADV-52A) | REDUCE SPEED (MMS-ADV-28) <- lowest speed frame

RULE 3.4: PATTERN

- The first speed frame carries ROAD WORK AHEAD
- On RF-046 the middle (60) frame adds DRIVE SLOWLY
- The LOWEST speed frame always carries the WORKERS symbolic and REDUCE SPEED
- NOTE: on both drawings the 80 frame's third slot is a plain yellow panel. Rev 7
  replaced the DRIVE SLOWLY plate there with a blank yellow panel (confirmed by John,
  Dec 2026) – an exception to RULE 2.5 as drawn by Main Roads

RULE 3.5: SPEED REDUCTION IS REGULATORY

- A speed sign in a red circle is REGULATORY — it legally changes the limit
- An "XX AHEAD" sign is ADVISORY — it warns of a speed zone coming
- "XX AHEAD" always appears BEFORE the actual "XX" regulatory sign
- RF-046/047: on default speed roads the 80 sign may be replaced with 60 AHEAD (MMS-ADV-3)

===============================================================================
SECTION 4: APPROACH SIDE — TRAFFIC CONTROL FRAMES
===============================================================================

RULE 4.1: PREPARE TO STOP FRAME (second-to-last approach frame), triple
Plate 1: PREPARE TO STOP (MMS-ADV-27)
Plate 2: SYMBOLIC CONTROL DEVICE – the symbol for the control actually used:
traffic controller (MMS-ADV-47), portaboom/PTCD (MMS-ADV-79) or
temporary signals (MMS-ADV-48) ("refer to traffic control procedures")
Plate 3: DO NOT OVERTAKE (MMS-ADV-10)
Placed 'D' m after the lowest speed frame.

RULE 4.2: STOP HERE WHEN DIRECTED (MMS-ADV-82), single frame, last approach frame
Placed 'D' m (minimum 30 m) after the PREPARE TO STOP frame, 6 m before the
control point. With temporary signals: STOP HERE ON RED SIGNAL (R6-6).

RULE 4.3: These two frames always appear together and in this order

===============================================================================
SECTION 5: DEPARTURE SIDE — REVERSE OF LOWEST SPEED FRAME
===============================================================================

RULE 5.1: THE LOWEST SPEED FRAME CARRIES DEPARTURE MESSAGING ON ITS REVERSE

- This is the ONLY frame that needs a reverse side in most cases
- It marks the boundary between worksite speed and return to normal

RULE 5.2: DEPARTURE SIDE CONTENT (RF-046/047 Rev 7)
END ROAD WORK (MMS-TER-4) | DRIVE SAFELY (MMS-TER-1) | speed sign (MMS-REG-1):
"reinstate existing speed limit, or END 40 / END 60 (MMS-REG-2) for default speed roads"

RULE 5.3: WHY THE LOWEST SPEED FRAME?

- On the approach: it's the last instruction before entering the worksite
- On departure: it's the first sign a driver sees LEAVING the worksite
- Same physical location = natural transition point in both directions

RULE 5.4: OTHER FRAMES ARE APPROACH-ONLY (single-sided)

- F1 (80 frame) — no reverse needed
- Traffic control frames (PREPARE TO STOP, STOP HERE) — no reverse needed
- Only the lowest speed frame needs departure messaging

===============================================================================
SECTION 6: SIGN SPACING (AGTTM PART 3 TABLE 2.2)
===============================================================================

RULE 6.1: 'D' VALUES BY SPEED OF TRAFFIC (AGTTM Part 3 Table 2.2, as printed on the
Wheatbelt TMP Rev 7 drawings, e.g. RF-046)

| Speed (km/h)                                                                  | D (metres)                                                  |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 55 or less                                                                    | 15m                                                         |
| 56 to 65                                                                      | 45m                                                         |
| greater than 65                                                               | equal to the speed in km/h (70 → 70m, 80 → 80m, 110 → 110m) |
| (Corrected Dec 2026: earlier versions of this file listed 110→200m, 100→175m, |
| 80→150m, 70→120m, 65→100m, 60→80m, which is not what Table 2.2 says.)         |

RULE 6.2: FRAME SPACING — APPROACH SIDE (RF-046/047 Rev 7)
RF-046: 80 --300 m-- 60 --200 m-- 40 --D-- PREPARE TO STOP --D (min 30 m)-- STOP HERE --6 m-- control
RF-047: 80 --300 m-- 60 --D-- PREPARE TO STOP --D (min 30 m)-- STOP HERE --6 m-- control
(the 300 m step only on posted >= 100 km/h; on RF-046 the 200 m step only on posted >= 80)
then TC taper, 30 m buffer, work area.

RULE 6.3: TOLERANCES

- Position of signs: minimum 10% less, maximum 25% more than given distance
- Spacing of delineating devices: maximum 10% more than given spacing

RULE 6.4: DECELERATION REFERENCE

- 80 km/h to 60 km/h: ~2.8 seconds, ~54m at comfortable deceleration (2.0 m/s^2)
- D-spacing is about WARNING TIME, not deceleration distance
- Drivers need time to see, read, and react — not just physically slow down

===============================================================================
SECTION 7: SPEED-CONDITIONAL RULES
===============================================================================

RULE 7.1: ON POSTED SPEED >= 100 km/h

- 80 frame used, 300 m before the 60 frame

RULE 7.2: ON POSTED SPEED >= 80 km/h

- End of queue protection MUST be implemented (RF-046/047 note: "must be implemented on
  all roads with a posted speed of 80 km/h or greater", refer RF-022, 023 and 044)
- RF-046: 60 frame used, 200 m before the 40 frame

RULE 7.3: NOT VERIFIED

- Earlier versions said "PREPARE TO STOP 300 m from the control point" on >= 100 km/h and
  "no REDUCE SPEED below 80 km/h". Neither is shown on RF-046/047 – check the drawing for
  the setup before relying on them.

RULE 7.4: "XX AHEAD" SIGNS

- Only required on roads with posted speed >= 100 km/h
- They are ADVISORY — they do not change the speed limit
- They always appear BEFORE the actual regulatory speed sign they reference
- On default speed roads, may replace the 80 sign with "60 AHEAD"

===============================================================================
SECTION 8: REVERSIBLE FLOW SPECIFICS
===============================================================================

RULE 8.1: DOUBLE-SIDED FRAMES

- In reversible flow, traffic alternates direction through a single lane
- Only the lowest speed frame needs to be double-sided
- Approach side shows speed reduction + warning
- Departure side shows speed restoration + end of worksite

RULE 8.2: MIRROR LAYOUT

- Both approaches have the SAME sign sequence (symmetrical)
- The traffic controller/bat person serves both directions
- When flow direction reverses, the same frames serve the other approach

RULE 8.3: TRAFFIC CONTROL OPTIONS

- Manual traffic controller (accredited person with stop/slow bat)
- Portaboom (automated boom gate)
- Temporary traffic signals
- PTCD (Portable Traffic Control Device) required on high-volume/high-speed roads
- Manual control NOT permitted on Main Roads network except per Section 4.1.7

===============================================================================
SECTION 9: WORKSITE SPEED DETERMINATION
===============================================================================

RULE 9.1: WORKSITE SPEED BASED ON DISTANCE FROM TRAFFIC LANE

| Distance from lane    | Worksite speed                     |
| --------------------- | ---------------------------------- |
| Greater than 3.0m     | May retain posted speed or 60 km/h |
| Between 1.2m and 3.0m | 60 km/h                            |
| Within 1.2m           | 40 km/h                            |

RULE 9.2: MAXIMUM LENGTH OF 40 km/h SPEED ZONE = 500m

RULE 9.3: SPEED FEEDBACK SIGNAGE

- Mandatory use per Section 4.1.8 of the TMP

===============================================================================
SECTION 10: COMPLETE FRAME TEMPLATES BY SCENARIO
===============================================================================

--- SCENARIO A: 110 km/h posted, 60 km/h worksite, between 1.2m and 3.0m ---
Reference: RF-047 (TMP Rev 7 page 336)

F1 | 80 | ROAD WORK AHEAD | Double
F2 | 60 | WORKERS symbolic | REDUCE SPEED | Triple <-- reverse: END ROAD WORK | DRIVE SAFELY | speed
F3 | PREPARE TO STOP | SYMBOLIC CONTROL DEVICE | DO NOT OVERTAKE | Triple
F4 | STOP HERE WHEN DIRECTED | Single

SPACING: F1--300m--F2--D--F3--D(min30m)--F4--6m--control point

--- SCENARIO B: 110 km/h posted, 40 km/h worksite, within 1.2m ---
Reference: RF-046 (TMP Rev 7 page 335)

F1 | 80 | ROAD WORK AHEAD | Double
F2 | 60 | ROAD WORK AHEAD | DRIVE SLOWLY | Triple
F3 | 40 | WORKERS symbolic | REDUCE SPEED | Triple <-- reverse: END ROAD WORK | DRIVE SAFELY | speed
F4 | PREPARE TO STOP | SYMBOLIC CONTROL DEVICE | DO NOT OVERTAKE | Triple
F5 | STOP HERE WHEN DIRECTED | Single

SPACING: F1--300m--F2--200m--F3--D--F4--D(min30m)--F5--6m--control point

(Earlier versions had a Scenario C for <= 60 km/h roads citing RF-001/RF-005 – not
checked against Rev 7, removed.)

===============================================================================
SECTION 11: QUICK REFERENCE — MMS CODES
===============================================================================

| CODE        | DESCRIPTION (as labelled on RF-046/047 Rev 7) |
| ----------- | --------------------------------------------- |
| MMS-REG-1   | Regulatory speed sign (speed in red circle)   |
| MMS-REG-2   | END speed sign (END 40 / END 60)              |
| MMS-ADV-3   | "60 AHEAD" advisory                           |
| MMS-ADV-10  | DO NOT OVERTAKE                               |
| MMS-ADV-11  | DRIVE SLOWLY                                  |
| MMS-ADV-27  | PREPARE TO STOP                               |
| MMS-ADV-28  | REDUCE SPEED                                  |
| MMS-ADV-38  | ROAD WORK AHEAD                               |
| MMS-ADV-47  | Symbolic traffic controller (manual control)  |
| MMS-ADV-48  | Symbolic traffic signals (temporary signals)  |
| MMS-ADV-52A | Symbolic workers                              |
| MMS-ADV-79  | Symbolic portaboom / PTCD                     |
| MMS-ADV-82  | STOP HERE WHEN DIRECTED                       |
| MMS-TER-1   | DRIVE SAFELY                                  |
| MMS-TER-4   | END ROAD WORK                                 |

===============================================================================
SECTION 12: PICTOGRAPHIC / SYMBOLIC SIGNS
===============================================================================

WORKERS SYMBOLIC (MMS-ADV-52A):

- Pictograph of a worker with shovel
- On the LOWEST speed frame, with REDUCE SPEED (40 frame on RF-046, 60 frame on RF-047)

SYMBOLIC CONTROL DEVICE:

- The symbol for the control in use: traffic controller (MMS-ADV-47), portaboom/PTCD
  (MMS-ADV-79) or temporary signals (MMS-ADV-48)
- On the PREPARE TO STOP frame

===============================================================================
SECTION 13: COMMON MISTAKES TO AVOID
===============================================================================

MISTAKE 1: Splitting "ROAD WORK AHEAD" into two plates
CORRECT: One plate saying "ROAD WORK AHEAD"
WRONG: Two plates "ROAD WORK" + "AHEAD"

MISTAKE 2: Putting DO NOT OVERTAKE on its own frame
CORRECT: DO NOT OVERTAKE is plate 3 of the PREPARE TO STOP frame; STOP HERE WHEN DIRECTED
is a separate single frame D m (min 30 m) further on

MISTAKE 3: Placing the regulatory 60 sign BEFORE the "60 AHEAD" advisory
CORRECT: "60 AHEAD" comes first (advisory), then the regulatory 60 sign
WRONG: 60 regulatory sign, then "60 AHEAD" after it

MISTAKE 4: Adding departure messaging to frames other than the lowest speed
CORRECT: Only the lowest speed frame gets departure messaging on reverse
WRONG: Every frame has reverse-side messaging

MISTAKE 5: Leaving blank plates in a frame
CORRECT: Match frame size to plate count (single/double/triple)
WRONG: Triple frame with only 2 plates and 1 blank slot

MISTAKE 6: Forgetting REDUCE SPEED on the lowest speed frame
CORRECT: The lowest speed frame has WORKERS symbolic + REDUCE SPEED (RF-046/047)
WRONG: REDUCE SPEED on the 80 frame, or missing from the lowest frame

MISTAKE 7: Spacing two separate frames at the same position
CORRECT: Combine signs at the same position into one multi-plate frame
WRONG: Two separate single-plate frames side by side

===============================================================================
SECTION 14: LOGIC FLOWCHART FOR DETERMINING MMS LAYOUT
===============================================================================

START
|
v
[1] What is the posted speed? → Determines D-spacing (Section 6)
|
v
[2] How close is the worksite to the traffic lane? > 3.0m → worksite speed = 60 km/h
1.2m–3.0m → worksite speed = 60 km/h
< 1.2m → worksite speed = 40 km/h
|
v
[3] Build speed reduction frames (Section 3, as RF-046/047)
80 | ROAD WORK AHEAD (posted >= 100 only)
60 | ROAD WORK AHEAD | DRIVE SLOWLY (40 km/h worksite, posted >= 80)
lowest | WORKERS symbolic | REDUCE SPEED
|
v
[4] Add traffic control frames (Section 4)
PREPARE TO STOP | SYMBOLIC CONTROL DEVICE | DO NOT OVERTAKE (triple)
STOP HERE WHEN DIRECTED (single)
|
v
[5] Add departure messaging (Section 5)
Reverse of lowest speed frame: END ROAD WORK | DRIVE SAFELY | speed (reinstate / END xx)
|
v
[6] Apply spacing rules (Section 6-7) >= 100 km/h: 300m between first two frames >= 80 km/h: 200m between first two frames
Remaining: D-spacing per Table 2.2
|
v
[7] Apply conditional rules (Section 7): >= 80 km/h: end of queue protection (RF-022/023/044)
|
v
DONE — Frame layout complete

===============================================================================
END OF DOCUMENT
===============================================================================
