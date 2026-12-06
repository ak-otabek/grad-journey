# Working on Graduate Journey

Claude and ChatGPT use this file as their shared development instructions. Write issues, implementation notes and handoffs in English. The graduate-facing demo is Arabic and right-to-left.

The organizer PDFs are the source of truth for event requirements. Start with the [English implementation brief](docs/HACKATHON-BRIEF.md) and its page references. Use the ZIP for mock data and reference assets. If the data or an earlier plan conflicts with a PDF, record the file, page and discrepancy on the issue and implement the PDF requirement. If two PDFs conflict, use the documented interpretation in the source notes or brief. Escalate an unresolved conflict that would change what a graduate sees.

## Start or resume

Read [the roadmap](docs/ROADMAP.md) and [source notes](docs/SOURCES.md). Check the current branch, working tree and open pull requests before editing. Read the linked issue and its latest handoff. Pick the first ready task in the current milestone if no task has been assigned. Claim it on the issue when you have repository access.

Use one branch and one pull request for a change that can be demonstrated on its own. Put the acceptance checks and dependencies in the issue. Keep the original product ideas in [plan.md](plan.md) available when scoping later work.

When switching between Claude and ChatGPT, resume from the issue, branch and latest commit. Include the PDF page behind each acceptance check drawn from the event requirements. Use separate branches for simultaneous changes and put the exact test command in the handoff so the next contributor can reproduce the result.

## Review and merge

Either Claude or ChatGPT may merge after an independent review and passing checks on the final commit. Ask a second AI reviewer with fresh context to inspect the complete change against the issue and relevant PDF requirements. Record the reviewed commit, findings, fixes and verification in the pull request. If a fix changes the commit, have the reviewer check the updated diff and wait for CI again. Respect any GitHub review or branch rules that also apply.

## Make and verify a change

- For station content, profile selection, dates or seating, inspect the organizer data contract first. Use the sample timezone and mock profile key documented in the source notes.
- Add unit coverage for the behavior being implemented. From the repository root run `python -m unittest discover -s tests -v`. This covers the organizer-pack check. Once application tests exist, run the commands recorded in the README for the affected application as well.
- When the app shell lands, add its install, dev, build and test commands to the README and run build and tests in CI. For journey UI changes, check Arabic RTL layout, keyboard navigation, and phone, tablet and desktop sizes. Record what you verified in the pull request.
- Keep original downloads and screenshots outside the repository. Use invented records for public test examples.

## Leave a handoff

Link the issue in the pull request. Record the commit or branch, what works, exact checks and outcomes, and the next unfinished step. If interrupted, leave the same information on the issue along with any blocker. Update the roadmap when dependencies, scope or the next milestone change. Close a task after its acceptance checks pass and its change lands.
