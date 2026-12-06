# Ceremony capacity, live agenda and arrival experience

This is the implementation plan for the graduate demo. Product development starts when the team opens the implementation phase. The organizer PDFs still define the 11-station journey. Arrival detection and schedule updates are proposed enhancements.

## Decisions and order of work

| Work | Lead role | Evidence for review |
| --- | --- | --- |
| G1 and G2 · Web shell and data | One AI implements. The other can prepare test cases against the agreed data shape. | A static Next.js/TypeScript build serves the Arabic RTL shell and a replaceable mock agenda. Use npm and lock dependencies in the application when G1 starts. |
| G3 and G4 · Journey and stadium | Once G2 lands, Claude and ChatGPT can take one issue each on separate branches. | One graduate can navigate all 11 stations. Two graduates can identify different assigned seats and follow their procession on a phone. |
| P1 · Performance | Set a quiet baseline at G1. Repeat with the release build, map and any selected live feature. | Save client measurements, offered and achieved server load, and injector health. Obtain the all-in forecast before claiming above-attendance coverage. |
| [Arrival and live agenda](https://github.com/ak-otabek/grad-journey/issues/8) | After G3 and G4 work, compare the arrival welcome with the pocket card as the creative addition. | Verify an opt-in welcome at the venue and a reproducible judge demo, or ship the manual arrival flow. |
| G5 · Release | A fresh reviewer checks the exact commit and release evidence. | Walk through the live URL on a real mid-range Android phone and iPhone, plus tablet and desktop. |

## Size the load test above attendance

The standalone technical guide, PDF p. 8, reports **2,986 graduates** for the historical seating model. Page 16 describes two standard invitations per graduate plus extras. That gives **8,958** people if every graduate and both guests attend. The 151 mock records include two, three and four guest tickets. Assigning four guests to every graduate gives **14,930** people as a high-side scenario. Neither calculation establishes the coming ceremony's attendance. Staff, volunteers, officials, extra invitations and cohort changes all affect the total.

Use a provisional floor of **20,000 simultaneous simulated sessions**. Once the organizer supplies the all-in forecast or attendance ceiling `A`, use the greater of 20,000 and `1,000 × ceil(1.25 × A / 1,000)`. For example, a forecast of 18,000 raises the target to 23,000. Record the forecast, source, date and target on P1. Keep the provisional result labeled when the count is unknown.

- Run the capacity test against the team-controlled staging release. Ramp to the target in steps and hold it for five minutes with realistic pauses between actions. Exercise entry, reading a station, opening the lightweight map once, and checking for agenda changes when enabled. Count active sessions separately from HTTP requests per second.
- Include a short arrival burst with fresh devices and a reconnect after an agenda change. Use the expected arrival window to set the session-start rate and report the achieved rate, dropped iterations, cache hits, errors and HTTP p95. Keep origin and CDN results separate. An injector that saturates or misses the target makes the result inconclusive.
- The release gates are fewer than 1% failed requests and HTTP p95 under one second at target. Keep the separate weak-phone gate of four seconds to usable content on at least four of five cold visits. Record a lightweight browser journey under load as well as the protocol test. Set the staging traffic budget and generator capacity before the full run. [k6 load models](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/) · [k6 large-test guidance](https://grafana.com/docs/k6/latest/testing-guides/running-large-tests/)

## What “live” means for the demo

Ship the core journey and initial agenda as static assets. For a simulated or organizer-published change, serve a small same-origin schedule snapshot with a revision, publication time, stable item IDs and effective times. While the agenda is visible, check about every 30 seconds with jitter and conditional HTTP caching. Refresh on return to the page or reconnection, and back off on repeated failures. At 20,000 visible clients a 30-second interval averages about 667 checks per second before retries. Most can be served at the edge. Measure the actual origin traffic.

Keep the last good revision and show its update time. Preserve the current station and focus when a revision arrives. Announce the change accessibly and let the graduate inspect it. Demonstrate one changed time, a repeated or older revision, and reconnection after a missed update. Aim to show a published revision within 45 seconds on a visible page with a healthy connection. Use clearly labeled fixture updates until an organizer can own a real feed. [pretalx published schedules](https://github.com/pretalx/pretalx) · [HTTP conditional caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/ETag) · [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports)

## Venue welcome and agenda

1. A graduate taps **Enable arrival welcome** on the HTTPS site. Explain that the open page uses the device location to recognize proximity. Evaluate fresh positions on the device. Stop the watch after the welcome, on opt-out, or when the page is hidden. Resume only while the page is visible and the feature is enabled. Keep raw coordinates off the server and out of analytics.
2. Define an outdoor arrival zone from verified coordinates and an on-site walk. Stadium seating plans use diagram coordinates. Keep those separate from geographic coordinates. Require repeated fresh readings with a usable accuracy radius clearly inside the zone before triggering. Treat a reading whose uncertainty overlaps the boundary as inconclusive. Check a neighboring building and a pass-by route when tuning the zone. [W3C Geolocation](https://www.w3.org/TR/geolocation/) · [GPS accuracy near buildings](https://www.gps.gov/gps-accuracy)
3. At the first confident arrival, show a brief Arabic welcome and reveal today's agenda and next action. Respect reduced motion, preserve any in-progress form and suppress repeat welcomes for the same event on that device. If someone opens the page already inside, offer the same welcome once. The phone can indicate that someone is near a venue. An exact doorway crossing or a locked-screen trigger is outside the reliability of this web flow.
4. Place a venue-specific QR link at the entrance if the organizer approves placement. A manual **I’m here** button and a labeled **Simulate arrival** control for judges use the same welcome. A QR scan or a tap provides a user-initiated arrival signal. Treat all three as guidance, independent of admission or attendance records.
5. Test arrival, noisy boundary readings, an old fix, denied permission, hidden and reopened page, repeated entry, offline with cached guidance, and loss of signal before the agenda has loaded. In the last case show the manual path and retry. Use Playwright for deterministic location cases, then walk the route with an iPhone and a mid-range Android device. Ship automatic welcome only after it succeeds on both and a nearby pass-by produces zero false welcomes in the recorded trial. [Playwright geolocation tests](https://github.com/microsoft/playwright/blob/main/tests/library/geolocation.spec.ts)

## Tools and open-source references

| Selection | Reason |
| --- | --- |
| Next.js, React, TypeScript and npm | The track suggests Next.js or Django. A static export serves the same core content efficiently to a crowd and permits a separate live JSON feed. [Next.js](https://github.com/vercel/next.js) |
| OpenSeadragon | Supports a normal image with touch zoom and rotation. Load the optimized local 2D stadium plan only at its station. Keep seat and procession overlays in plan coordinates. Three.js is reserved for an optional 3D enhancement. [Image source](https://openseadragon.github.io/examples/tilesource-image/) · [Rotation example](https://openseadragon.github.io/examples/ui-rotation/) |
| Playwright Test, axe-core and browser developer tools | Verify RTL, permissions, offline paths, accessible announcements and reduced motion. Use phone measurements for radio and GPS behavior. [Playwright emulation](https://playwright.dev/docs/emulation) · [axe-core integration](https://github.com/dequelabs/axe-core-npm) |
| Grafana k6 | Use protocol-level sessions for attendance-scale load and a small separate browser sample for user-visible latency. [k6 repository](https://github.com/grafana/k6) |
| Git and GitHub CLI | Coordinate issues, branches, review and CI. The same handoff applies to Claude and ChatGPT. [GitHub CLI](https://github.com/cli/cli) |
| pretalx | Its versioned, released schedules are a useful reference for publishing agenda changes. The demo needs only a small read-only projection of the agenda. [pretalx repository](https://github.com/pretalx/pretalx) |

On the prepared Windows workstation, the separate tool cache is under `%LOCALAPPDATA%\GradJourney\toolkit`. Standalone commands live in `bin`, npm packages and their lockfile in `packages`, and downloaded Playwright browsers in `browsers`. Set `PLAYWRIGHT_BROWSERS_PATH` to that browsers directory when using this cache. Use Playwright's `msedge` channel for installed Chromium-based Edge and its WebKit engine for a second browser. Run the existing organizer checks with Python 3.10 or newer. Create the application's own lockfile when implementation starts.

Before a live event launch, the remaining organizer inputs are an all-in attendance forecast, a verified arrival zone, and a named publisher for authoritative agenda changes. The hackathon demo can use labeled simulated inputs for all three.
