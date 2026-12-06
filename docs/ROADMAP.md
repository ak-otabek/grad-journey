# Development roadmap

## Current handoff

The repository setup includes shared Claude and ChatGPT instructions, GitHub templates, and a tested check for the organizer pack. Start with [G1 on GitHub](https://github.com/ak-otabek/grad-journey/issues/2). Record the active branch, owner and latest test result on the issue. The [English implementation brief](HACKATHON-BRIEF.md) gives the PDF requirements for milestone 1. Milestone 2 collects the team's longer-term proposals.

## Milestone 1 · Graduate journey demo

The first release should let a mock graduate answer “What do I do now?” on a phone, then find their assigned area and understand the procession. The live demo and repository are both judging deliverables. The event dates are December 6–8, 2026.

| Task | Depends on | Done when |
| --- | --- | --- |
| [G1 · Runnable Arabic web shell](https://github.com/ak-otabek/grad-journey/issues/2) | Ready | A fresh checkout starts with documented commands, renders an Arabic page with `lang="ar"` and RTL direction, and builds and tests in CI. Record the framework choice and why it fits the team. |
| [G2 · Profile and station data](https://github.com/ak-otabek/grad-journey/issues/3) | G1 | A data adapter loads both JSON shapes, handles missing optional fields, and personalizes a station for a mock graduate. Test two profiles sharing a student ID, an absent gathering point, and a null next deadline. Document a reproducible demo data source. |
| [G3 · Eleven-station journey](https://github.com/ak-otabek/grad-journey/issues/4) | G2 | Select gender, college and degree once. Show a matching graduate's name, college, next action, what to bring and next deadline. Display progress and ceremony countdown. Support swipe or scroll, previous, next and direct navigation. Test Riyadh date boundaries and overlapping windows with a demo date control. |
| [G4 · Stadium and procession](https://github.com/ak-otabek/grad-journey/issues/5) | G2 | On a phone and desktop, a graduate can locate their assigned college area, zoom and rotate the plan, and follow the route to the stage and onward. Verify with two profiles from different seat zones. Begin with the organizer's 2D plan as a reference. If adding 3D, use Three.js and retain a lightweight fallback. |
| [P1 · Slow connections and load testing](https://github.com/ak-otabek/grad-journey/issues/6) | G1 for baseline, G3 and G4 for final run | Measure cold and repeat visits on a constrained mobile network and record concurrent-user test results for the release build using the targets below. |
| [G5 · Release rehearsal and live demo](https://github.com/ak-otabek/grad-journey/issues/7) | G3, G4, P1 | Open a live URL on phone, tablet and desktop. Walk through all 11 stations with a test profile and an overridden date. Verify RTL, useful motion, reduced-motion behavior, and a fresh-clone build. Record the URL, commands and tested devices in the README. |

Choose the framework in G1 before its first implementation commit. The guide suggests Next.js or Django. Choose the host when the build target is known.

The data contains overlapping station windows. In G3, record the rule that selects today's station and test the exact opening and closing minutes. Use the PDF's one-time profile questions as the default entry point. After the core journey works, Claude and ChatGPT can choose the creative feature. The current favorite is a pocket card with the next action, seat and countdown.

### Provisional performance targets

These are team planning targets. The guide calls for good performance on a mid-range phone and a slow connection (technical guide p. 6). The organizers give no simultaneous-user count.

- On a cold mobile visit at 1.6 Mbps down, 750 kbps up, 150 ms latency and 4× CPU slowdown, show usable profile questions or personalized instructions within four seconds on at least four of five runs. Rerun with a warm cache and report both sets of timings and transferred bytes. Load optional stadium assets when needed.
- After the current station loads, disconnect and check that its instructions remain visible. Show a recoverable retry state for an uncached view and verify navigation recovers when the connection returns. The PDFs leave full offline support unspecified.
- On a local or team-controlled release build, ramp up to 100 concurrent simulated graduates and hold for five minutes. Exercise opening the journey, reading a station, and loading the lightweight map with at least three seconds between each user's actions. Target fewer than 1% failed requests and p95 HTTP response time under one second. Record build, host, tool, commands, sampling and actual results on P1. Revisit the provisional numbers when real traffic estimates arrive.

## Milestone 2 · Family and operations platform

The [team plan](../plan.md) proposes the following extensions. Each needs a product decision before implementation.

| Area | Decision to settle | First acceptance check |
| --- | --- | --- |
| Family journey and identity | How a graduate invites or links a family member, who can revoke access, and which details are shared | With invented accounts, a linked family member sees the intended itinerary, and an unrelated account cannot access it. |
| Admin timelines and notifications | Which roles publish attendee types, timelines and actions, and when an email should be delivered | Publishing an action updates the intended group and produces one test notification per recipient, including after a retry. |
| Capacity, paths and staffed queues | Who owns capacity, when assignments are calculated, and what happens when arrivals change | With a synthetic map, simultaneous admissions respect capacity and repeated requests preserve queue order. Evaluate the family-proximity preference against the same data. |

Split an extension into implementation issues when its decision is settled. Revisit these priorities with the team after the graduate demo.
