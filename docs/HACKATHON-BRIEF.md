# Graduate journey · English implementation brief

The organizer PDFs define the hackathon deliverable. This English working summary gives the team and its coding assistants the page to check for each requirement. Page numbers count the cover as page 1. **Track brief** means `ملف المسار - رحلة الخريج الرقمية.pdf`. **Technical guide** means the standalone `دليل_المسار_التقني.pdf`. The [source index](SOURCES.md) identifies the other materials and differences between revisions.

## What the judges should see

A graduate opens one Arabic, right-to-left journey on their phone. After entering gender, college and degree once, they land on the station for today's date in Riyadh. They can immediately identify their next action, what to bring and the next deadline. A date control lets the judges explore another day. Show the graduate's name and college at each station, their progress through the journey, and the countdown to the ceremony. Support swipe or scroll and a direct jump to any station. Use motion to explain transitions and celebrate completion. **Track brief pp. 3–4, 7. Technical guide pp. 5–7, 16–17.**

The assessed part of the university portal is the guided graduate journey. The separate graduate account area, visitor journey and dean's administration tools are outside the competition scope. A graduate sharing useful information with their family is one example of an optional creative addition. The team's broader platform ideas remain on the [roadmap](ROADMAP.md). **Track brief pp. 2, 4, 7.**

## What each station must answer

| # | Station | What the graduate needs to know |
| --- | --- | --- |
| 1 | Graduation status | How to check inclusion and confirm attendance. |
| 2 | Gown appointment | Which pickup day applies to this graduate. |
| 3 | Gown collection | Where to collect the gown and which dress instructions apply. |
| 4 | Invitations | How many invitations apply and what guests need for entry. |
| 5 | Rehearsal | When to attend and where to assemble. |
| 6 | Parking | Where to park for the relevant category and what accessible options exist. |
| 7 | Buses | Where and when to board the appropriate shuttle. |
| 8 | Walk to the gate | Where to assemble and which stadium entrance to use. |
| 9 | Seating | How to reach the assigned college zone, row and seat. |
| 10 | Certificate | Where the graduate's group falls in the procession and how it reaches the stage. |
| 11 | After the ceremony | Which exit applies and what happens next. |

The order follows **track brief p. 3**. The station content and schedule are in **technical guide pp. 16–18**. Read the mock profiles and station content through a data layer so a data update changes the interface without editing the page.

## Stadium acceptance

The minimum is a clear, interactive 2D stadium plan. Highlight the graduate's assigned college area. Show the route from entry to assembly and seating, then animate the procession to the stage. The graduate can zoom and rotate the map. An explorable 3D stadium is an enhancement. Use Three.js for any 3D implementation and provide a lighter experience on slower phones. Test the experience on phone, tablet and desktop. **Track brief pp. 4–7. Technical guide pp. 4–6, 8–13.**

The track brief describes returning to the seat after receiving the certificate (p. 5). The technical guide's course diagram continues to an exit (p. 10). The certificate station offers an animated return-to-seat preview in its stage instructions. The main tour continues from the certificate to Station 11, which shows the graduate's assigned departure. The stage and return routes are schematic. Keep this interpretation visible in the stadium issue for review.

## Submission and scoring

Deliver a working live URL and a GitHub repository that another developer can run from the README. Next.js and Django are suggested frameworks. The organizers leave the choice between them to the team. **Track brief pp. 7–8. Technical guide pp. 4–7.**

| Criterion | Weight | What to check in the demo |
| --- | --- | --- |
| User experience | 30% | Can a first-time graduate tell what to do now and what comes next? |
| Interface and motion | 20% | Do transitions and the stadium view help the graduate understand the journey? |
| Device compatibility and performance | 15% | Does it load and respond well on a mid-range phone as well as a tablet and computer? |
| Creativity | 15% | Can the team demonstrate one extra idea with a clear benefit to a graduate? |
| System design | 10% | Can the mock data be updated or replaced without rewriting pages? |
| Code quality and documentation | 10% | Can a new contributor run, understand and modify the project? |
