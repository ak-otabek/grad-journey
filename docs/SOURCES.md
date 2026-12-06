# Organizer material

Use this index with your local copy of the event pack. The competition runs December 6–8, 2026. The ceremony and rehearsal dates inside the JSON are fictional demonstration inputs.

For requirements, follow the PDFs. Use the track brief for scope and the standalone technical guide for the detailed mock journey. Use the ceremony-day description for historical context. Where the bundled guide, the JSON or the original team plan differs, record the discrepancy and use the applicable PDF guidance in the demo. The [English implementation brief](HACKATHON-BRIEF.md) gives page references.

| Source | What a contributor should use it for |
| --- | --- |
| `ملف المسار - رحلة الخريج الرقمية.pdf`, pp. 2–8 | Official scope, 11-station sequence, interaction expectations, device support, and scoring. `هاكاثون حفل التخرج، رحلة الخريج.pdf` is a byte-identical copy. |
| `دليل_المسار_التقني.pdf`, pp. 4–7 and 14–18 | Judging rubric, submission expectations, profile fields and station behavior. The similarly named PDF inside the ZIP is a different revision. |
| `مرفقات المسار التقني.zip` | The two JSON files, seating plan, gate map, procession and lineup images, stadium reference image and video link, vehicle plans and bus plan. Use these as local development references. |
| `وصف_يوم_الحفل_ومحيط_الملعب.pdf` | Historical ceremony-day context for graduate and guest journeys. The forwarded organizer message cautions that the slides were illustrative and may contain inaccurate data. |
| [Original team plan](../plan.md) | Proposed family, admin, email, queue and routing features, plus typography and light/dark color tokens. |

## What the source files actually contain

- `stations.json` has a `meta` object and 11 ordered stations. Metadata supplies `Asia/Riyadh`, the mock ceremony date and the rehearsal. Stations have local opening and closing times, steps, what to bring, and optional profile-specific details. The final station has a null next deadline.
- `mock_graduates.json` is an array with 151 profiles across six colleges. All 151 `graduate_id` values are unique. Only 150 `student_id` values are distinct. Identify a profile by `graduate_id`; several profiles can also share a name.
- The standalone technical guide lists `gathering_point` on p. 14. The supplied profile JSON omits it. For the mock journey, its p. 18 assigns assembly by graduate group. Encode that PDF-backed fallback in the demo data layer and keep track of where the value came from.
- The ZIP's gate station says to arrive at 5 pm. The standalone technical guide, pp. 16 and 18, says to assemble **before** 5 pm. Use the latter wording in Arabic and keep the correction with the demo content. The organizer files themselves remain available for comparison.
- Several stations are open at once. The team needs a deterministic rule for “today” that also handles a date before the first station and after the last. Keep the date override and full journey navigation usable in each case.
- The map references come from previous cohorts. Treat itinerary times, gate assignments, and seating in the prototype as mock guidance. Use the ZIP as the executable input and record any change in organizer guidance alongside the affected task.

## Demo acceptance

The brief calls for a single Arabic RTL journey, one-time profile selection, an adjustable demo date, personal instructions at each station, and a stadium view showing the graduate's assigned area and procession. A clear 2D plan meets the minimum. A 3D version uses Three.js. Next.js and Django are suggested web frameworks.

Judges assess the repository and a live URL on phone, tablet and desktop. The rubric gives 30% to user experience, 20% to interface and motion, 15% each to device performance and creativity, and 10% each to system design and code quality/documentation. The roadmap uses these criteria for the demo milestone.
