KFUPM GRADUATE JOURNEY
Local review build · 8 December 2026

LAUNCH

Open http://127.0.0.1:4771/ while the Node preview is running. From the
campus-journey directory, run:

  node preview.cjs

The runtime needs Node.js 22 or later. Three.js, the fonts, the Earth image,
the lockup, the QR encoder and demo data are bundled. The preview has no
install step. On Windows, add --open to open the browser as well. For a
different port, set KFUPM_PREVIEW_PORT before starting the preview.

REVIEWER WALKTHROUGH

1. Use the sample profile, or enter s202077581 to use the fictional profile
   for رهف الخالدي. The introduction plays the supplied KFUPM lockup over a
   modeled Earth, turns the view toward Dhahran, and blends into the campus.
   Skip intro and the device's reduced-motion setting go directly to campus.
2. The dashboard shows today's next step in Riyadh time. Select Preview
   arrival day to set the demo clock to 15:30 on the fixture ceremony date.
   Settings offers a custom Riyadh demo date and time. The initial language
   is Arabic. English switches the direction and interface in place.
3. Check the stadium and the places directory. Drag, zoom, change the viewing
   angle, and recenter the 3D map. Use my location requests device permission.
   The blue position marker, pulse and accuracy disk appear when the coordinates are inside
   the modeled area. Denial, an unavailable fix and an off-campus fix leave
   the tour available. Plain LAN HTTP can show tours and sessions. Location
   on another device needs that device to open a secure origin.
4. Select Start Tour to fade in Gate 3. Each scroll or swipe completes
   one move to the next stop. Reverse it to retrace the route. Use the
   arrow keys or the station timeline to jump to a stop. At seating, the
   plan shows the assigned group, row and seat, and the 3D arrow guides you
   to the group aisle. The separately labeled practice view shows historic
   chairs. At the seat, keep stepping through Lineup, North Arch and Stage
   Approach. Open the presentation envelope on the stage, then continue
   to the assigned exit. The stage details offer an animated return-to-seat
   preview. Text tour offers the same eleven stations and instructions.
   Assemble at B54 for men and B60 for women before entering Stadium East
   Gate 3 as the organizers direct.

PRESENTER DEMO

Run:

  node preview.cjs --lan

Open the Wi-Fi URL printed by Node on the presenter device. If a preview
is already listening, use that instance or choose another port. Start a
session using Presenter mode. Judges open the same Wi-Fi URL and enter
the six-character code or scan the QR, then confirm joining. Use Preview
arrival day, Start Tour, Next and Previous, then select a place. On any
judge device, use Pause following to explore independently and Catch up
to return to the host's position. Both devices must be able to reach the
preview over the same local network. Network isolation can prevent
device-to-device access. Sessions are held in memory and end when the
host ends them or the server stops. The synchronized fields are the
phase, stop key and selected place. Profile details and GPS stay out of
the session.

EDIT THE DATA

- assets/stations.json contains organizer station windows in Riyadh wall
  time, deadlines and event metadata. If ceremony day moves, change
  meta.ceremony.date and the affected opens_at, closes_at and next_deadline.at
  values. Rehearsal uses meta.rehearsal and the graduate's rehearsal_date.
- assets/graduate-fixtures.json contains the fictional organizer profiles.
  Graduate names, college, gown pickup, group and seating come from these
  rows. Known college names already translate. Supply college_en when
  adding a new Arabic college label that needs its own English wording.
  Preserve matching college, formation and seat-zone data when preparing
  coherent samples. One organizer student ID matches two fictional profiles
  and sign-in offers both choices.
- Reload the preview after editing. The browser test substitutes temporary
  copies to move the ceremony from 15 April to 16 April 2027 and update one
  college from Engineering and Physics to Chemistry and Materials. It
  checks both languages and leaves the packaged fixtures intact.

REPRODUCE THE CHECKS

From campus-journey with the preview running:

  node --test tests/*.test.mjs
  node tests/route-probe.mjs
  npm install --no-save --no-package-lock playwright
  node tests/browser.cjs
  node tests/visual-timing.cjs
  node tools/verify-presenter.cjs

The browser checks use installed Microsoft Edge. Set PLAYWRIGHT_MODULE
to an existing Playwright installation to skip npm, or KFUPM_EDGE for the
Edge executable path. KFUPM_TEST_URL selects the preview origin. The
matched visual timing check expects the preserved baseline at
http://127.0.0.1:4762/ by default (KFUPM_BASELINE_URL overrides it).
For the LAN presenter regression, set KFUPM_TEST_URL to the Wi-Fi URL
printed by --lan. Generated browser and presenter evidence defaults to
the neighboring evidence and presenter-evidence directories.

FILES AND SOURCES

index.html, tour.mjs, arrival.mjs and arrival.css implement the interface.
globe.mjs and supplied KFUPM media implement the first-time entry.
campus-geo.mjs, approach.mjs, rail.mjs and world.mjs share the local campus
frame. presenter-server.cjs and presenter.mjs implement live sessions.
CAMPUS-SOURCES.md records the satellite and geometry sources, coordinates,
license, and the campus model's approximations.
../docs/SOURCES.md indexes the original brief, technical
guide, organizer ZIP and venue diagrams. The official Building 36
description is at https://pe.kfupm.edu.sa/home/building-36 .
OpenStreetMap footprint and road data attribution:
https://www.openstreetmap.org/copyright .
The Earth raster is from the Three.js example texture collection:
https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg .
The user supplied the globe showreel reference and KFUPM lockup.
