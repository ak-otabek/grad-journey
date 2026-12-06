# Development roadmap

## Current handoff

The repository setup includes contributor instructions, GitHub templates, and a tested check for the organizer pack. Application development starts at G1. Use the linked issue or pull request for the active branch, owner and latest test result. The milestones below are the proposed sequence based on the event brief and the team's original plan.

## Milestone 1 · Graduate journey demo

The first release should let a mock graduate answer “What do I do now?” on a phone, then find their assigned area and understand the procession. The live demo and repository are both judging deliverables. The event dates are December 6–8, 2026.

| Task | Depends on | Done when |
| --- | --- | --- |
| **G1 · Runnable Arabic web shell** | Ready | A fresh checkout starts with documented commands, renders an Arabic page with `lang="ar"` and RTL direction, and builds and tests in CI. Record the framework choice and why it fits the team. |
| **G2 · Profile and station data** | G1 | A data adapter loads both JSON shapes, handles missing optional fields, and personalizes a station for a mock graduate. Test two profiles sharing a student ID, an absent gathering point, and a null next deadline. Document a reproducible demo data source. |
| **G3 · Eleven-station journey** | G2 | Select gender, college and degree once. Show a matching graduate's name, college, next action, what to bring and next deadline. Display progress and ceremony countdown. Support previous, next and direct navigation. Test Riyadh date boundaries and overlapping windows with a demo date control. |
| **G4 · Stadium and procession** | G2 | On a phone and desktop, a graduate can locate their assigned college area, zoom or rotate the plan, and follow the route to the stage and onward. Verify with two profiles from different seat zones. Begin with the organizer's 2D plan as a reference. If adding 3D, use Three.js and retain a lightweight fallback. |
| **G5 · Release rehearsal and live demo** | G3, G4 | Open a live URL on phone, tablet and desktop. Walk through all 11 stations with a test profile and an overridden date. Verify RTL, useful motion, reduced-motion behavior, and a fresh-clone build. Record the URL, commands and tested devices in the README. |

**First issue to claim:** G1. Choose the framework in that issue before its first implementation commit. The guide suggests Next.js or Django. Choose the host when the build target is known.

**Demo decisions to record:** The data contains overlapping station windows. In G3, record the rule that selects today's station and test the exact opening and closing minutes. In G5, select one creative improvement that helps a graduate complete a task and demonstrate it during the walkthrough.

## Milestone 2 · Family and operations platform

The [team plan](../plan.md) proposes the following extensions. Each needs a product decision before implementation.

| Area | Decision to settle | First acceptance check |
| --- | --- | --- |
| Family journey and identity | How a graduate invites or links a family member, who can revoke access, and which details are shared | With invented accounts, a linked family member sees the intended itinerary, and an unrelated account cannot access it. |
| Admin timelines and notifications | Which roles publish attendee types, timelines and actions, and when an email should be delivered | Publishing an action updates the intended group and produces one test notification per recipient, including after a retry. |
| Capacity, paths and staffed queues | Who owns capacity, when assignments are calculated, and what happens when arrivals change | With a synthetic map, simultaneous admissions respect capacity and repeated requests preserve queue order. Evaluate the family-proximity preference against the same data. |

Split an extension into implementation issues when its decision is settled. Revisit these priorities with the team after the graduate demo.
