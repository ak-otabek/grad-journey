# Working on Graduate Journey

## Start or resume

Read [the roadmap](docs/ROADMAP.md) and [source notes](docs/SOURCES.md). Check the current branch, working tree and open pull requests before editing. Read the linked issue and its latest handoff. Pick the first ready task in the current milestone if no task has been assigned. Claim it on the issue when you have repository access.

Use one branch and one pull request for a change that can be demonstrated on its own. Put the acceptance checks and dependencies in the issue. Keep the original product ideas in [plan.md](plan.md) available when scoping later work.

## Make and verify a change

- For station content, profile selection, dates or seating, inspect the organizer data contract first. Use the sample timezone and mock profile key documented in the source notes.
- Add unit coverage for the behavior being implemented. From the repository root run `python -m unittest discover -s tests -v`. This covers the organizer-pack check. Once application tests exist, run the commands recorded in the README for the affected application as well.
- When the app shell lands, add its install, dev, build and test commands to the README and run build and tests in CI. For journey UI changes, check Arabic RTL layout, keyboard navigation, and phone, tablet and desktop sizes. Record what you verified in the pull request.
- Keep original downloads and screenshots outside the repository. Use invented records for public test examples.

## Leave a handoff

Link the issue in the pull request. Record the commit or branch, what works, exact checks and outcomes, and the next unfinished step. If interrupted, leave the same information on the issue along with any blocker. Update the roadmap when dependencies, scope or the next milestone change. Close a task after its acceptance checks pass and its change lands.
