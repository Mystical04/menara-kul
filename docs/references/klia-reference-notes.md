# KLIA reference notes

Phase 1 · Issue #9: Collect KLIA references.
Source files live outside the repo in `D:\Development 2\Phase 1\` because they are large and are reference material, not game assets.

## Sources

### Current charts (use these first)

AIP Malaysia, CAAM eAIP, effective issue AIP AMDT 03/26 (11 Aug 2026). Chart pages are dated 14–19 May 2026 (AMDT 02/26). Saved in `Phase 1\WMKK Chart\`.

| Page | Chart | Use it for |
|---|---|---|
| AD 2-WMKK-2-1 | Aerodrome/Heliport Chart (north up) | All 3 runways, both terminals, threshold coordinates |
| AD 2-WMKK-2-7 | Parking/Docking Chart, Terminal 1 | T1 stand layout and apron names |
| AD 2-WMKK-2-8 to 2-14 | T1 stand tables 1–7 | Every T1 stand: contact/remote, coordinates, largest aircraft |
| AD 2-WMKK-2-15 | Parking/Docking Chart, Terminal 2 | T2 stand layout (Phase 4 unlock) |
| AD 2-WMKK-2-16 to 2-18 | T2 stand tables 1–3 | Every T2 stand |
| AD 2-WMKK-2-21 | Aerodrome Ground Movement Chart (drawn with runways vertical) | Taxiway names; **best base for the game map** |
| AD 2-WMKK-2-22 to 2-27 | Taxiway width and strength tables | Full list of taxiway names and widths. These are **not** route tables. |
| AD 2-WMKK-2-28, 2-29 | Taxi route rules (text) | Holding rules, aircraft-size restrictions |

300-dpi PNG exports of 2-1, 2-21, 2-7 and 2-15 are in `Phase 1\extracted\current-*.png`.

### Older material (history only)

| File | Notes |
|---|---|
| `WMKK-Charts Related To KL International Sepang Airport.pdf` | AIP AMDT 1/2007. Shows only 2 runways and the old LCC Terminal (closed 2014). Its taxi route tables (pages 17–31) are still a useful example of how routes work. |
| `extracted/*-2005.png`, `*-2007.png` | Exports from the 2007 PDF |
| `Screenshot 2026-10-20 144015.png` | Satellite view, low resolution. Overall shape only. |

## Licence rules

- **AIP charts:** official reference. Use the facts (names, layout, positions). Do not put chart images in the game.
- **Google Maps imagery:** look at it, don't trace it or ship it.
- **OpenStreetMap:** if you trace from OSM, credit "© OpenStreetMap contributors".
- What ships is our own simplified redrawing in the 16-colour pixel style.

## Runways (current chart)

| Runway | Position | Threshold coordinates (from 2-1) | Tower / Ground (MHz) |
|---|---|---|---|
| 14L/32R | East | 14L 02°46'42.52"N 101°42'06.67"E · 32R 02°44'54.03"N 101°43'19.41"E | TWR 118.800 · GND 121.650 |
| 14R/32L | Middle | 14R 02°44'35.84"N 101°41'52.63"E · 32L 02°42'47.86"N 101°43'05.03"E | TWR 118.500 · GND 121.800 / 122.525 |
| 15/33 | West | 15 02°44'17.57"N 101°40'38.97"E · 33 02°42'30.67"N 101°41'50.65"E | TWR 119.800 · GND 118.050 |

- All three runways are parallel, at 146° / 326° magnetic, and each is about 4 km long.
- They are staggered: 14L/32R sits furthest north, 15/33 furthest south-west.
- Elevation: T1 side 21 m, T2 side 10 m.
- Other frequencies: Apron East (T1) 122.150 / 122.850 / 122.275 / 123.250 · Apron West (T2) 121.725 / 122.550 / 130.750 · Clearance Delivery 126.0 / 128.15.
- These frequencies are for radio-chatter flavour in Phase 5, not for real use.

## Layout in one paragraph

Terminal 1 ("East") sits between 14L/32R and 14R/32L, near the north end of 14R/32L. Tower East stands next to it. Satellite A, the X-shaped building with the C stands, lies south-east of the main building, and the two are linked by the Aerotrain. Cargo aprons (MAS Cargo, POS Aviation, KACT) and hangars are further south between the two eastern runways. Terminal 2 ("West", ex-klia2), with Tower West, sits between 14R/32L and 15/33. T2 has a main building and a satellite building, joined by a long bridge.

Chart 2-21 is drawn with the runways vertical (rotated about 34°). That view fits a game map well: three straight vertical runways, T2 on the left, T1 in the middle-right.

## Terminal 1 aprons and stands (current, from 2-7 and 2-8)

Apron codes: **E**ast **T**erminal **S**outh/**W**est/**N**orth/**E**ast (ETS, ETW, ETN, ETE), **E**ast **S**atellite (ESS, ESW, ESN, ESE), **E**ast **C**argo (ECN, ECW, ECE, ECS).

| Apron | Contact stands | Remote stands | Largest aircraft |
|---|---|---|---|
| ETS | A2, A4, A6, A8, A10 (+ L/R variants) | A12, A14, A51–A54, A61 | B747 (L/R variants B737 MAX) |
| **ETW** | **A3, A5, A7, A9, A11** | **A13** | **B737 / A321** |
| ETN / ETE | B stands (B2–B16, B51–B54) | B17–B23, B61–B63 | Mixed |
| Satellite (ES*) | C1–C39 (+ C51–C83) | — | Wide-body, up to A380 at C12R and C16R |

## Terminal 2 (Phase 4 unlock, from 2-15)

- Main terminal piers: **J** stands (WTN) and **K** stands (WTS / WTW). The satellite building holds **P** stands (WSE / WSN) and **Q** stands (WSS / WSW).
- Access taxiways: P1–P4 from Runway 14R/32L, and Y1–Y4 from Runway 15/33.
- Code D/E/F (wide-body) aircraft are banned from some T2 taxiways (U1, U2, U4, Q1–Q4). This is a natural "small aircraft only" rule for the game.

## MVP decisions (issue #10)

- **Runway:** 14R/32L, landing and departing on **14R**.
- **Gates:** ETW stands **A3, A5, A7, A9, A11, A13**, using the real names instead of G1–G6. Two apron holding spots: HOLD1 and HOLD2.
- **Map orientation:** horizontal. Runways run left to right, with 14 ends on the left. 14L/32R is at the top, 14R/32L in the middle and 15/33 at the bottom.
- **Scale:** 10 m per pixel for runway lengths and spacing, so runways are 400 px long. Terminal areas are enlarged so that 16 px aircraft fit.
- **Layout file:** `tools/map/klia-layout.json`. Run `node tools/map/generate-map.mjs` to rebuild `assets/map/klia-map.png` and `klia-map-mvp.png`.

## Taxi route rules worth copying into the game (from 2-28)

- Arrivals are handed to Ground after vacating the runway. Ground gives the stand and the taxi route. This matches our "Taxi to gate" command.
- Aircraft hold short of the runway at the holding position. This is our "holding point" node.
- Size rules: wide-body aircraft may only pass behind an aircraft waiting at some holding points. This can become a Phase 5–6 depth rule; it is not needed for the MVP.
- Standard route charts are pages 2-31 to 2-84 (one per runway direction, arrivals and departures). They are not downloaded yet; see below.

## Still to collect (optional)

1. Taxi route charts and tables for **one runway only**: "TAXI ROUTES ARRIVAL RWY 14R", "DEPARTURE RWY 14R" and their TABULAR pages (and 32L if you pick 32L). They are in the AD 2.24 list after 2-31. Only needed for issue #11 (the node graph).
2. Satellite screenshots with labels off, zoomed on T1 and the ETW stands, for shapes and colours.

## Done when

- [x] Current WMKK AD 2.24 charts downloaded (AIP AMDT 03/26)
- [x] Runway names confirmed: 14L/32R, 14R/32L, 15/33
- [x] Key charts exported to `Phase 1\extracted\`
- [x] T1 and T2 stand tables saved
- [x] MVP runway and gates proposed (confirm in #10)
