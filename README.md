# KFUPM Graduate Journey · رحلة الخريج

A graduate opens the journey and sees what to do today, where to go, and what comes next. The hackathon brief describes an Arabic, right-to-left experience personalized with mock graduate data. The team's [original plan](plan.md) extends this into a platform for families and event operations.

## Start a development session

1. Read the [English implementation brief](docs/HACKATHON-BRIEF.md) for the organizer requirements, all 11 stations, the stadium experience, and the judging rubric. Each section points to its Arabic PDF pages.
2. Use the [roadmap](docs/ROADMAP.md) for task order, the [ceremony plan](docs/CEREMONY-PLAN.md) for attendance, tooling and live features, and the [source notes](docs/SOURCES.md) for pack and PDF discrepancies.
3. Follow the [shared Claude and ChatGPT instructions](AGENTS.md) to claim a task, verify it, and leave a handoff.

## Run the local tour

With Node.js 22 or newer, start the dependency-free preview from the checkout.

    npm --prefix app start

Open [the local preview](http://127.0.0.1:4771/) and enter demo ID s202077581 or select the sample profile. Sign-in lands on the personalized campus dashboard. Start Tour fades in the live Gate 3 view. Each wheel gesture or swipe completes one move and settles at the next stop. Reverse the gesture to retrace the walk or use the station timeline and keyboard controls to jump between stops. The main route goes from the assigned seating area to the celebration, then on to the group exit. The dashboard also offers a text tour and a Riyadh demo date. The preview serves the editable Three.js modules directly.

To host the public demo, build the static site and serve it with Caddy. See [deploy/README.md](deploy/README.md).

    node app/tools/build-static.cjs dist

Presenter sync is off by default. To try it, start the preview with the command below, open the Wi-Fi URL with `?presenter`, start a session, then share the code or QR. Device location outside loopback needs a secure origin. See the [app source notes](app/CAMPUS-SOURCES.md) and [cinematic reference index](references/cinematic-campus/README.md).

    npm --prefix app start -- --lan

Run the app checks from the root.

    npm --prefix app test
    npm --prefix app run check:routes
    npm --prefix app run check:clearance

The browser suite and presenter check use Playwright and an installed Microsoft Edge. Set PLAYWRIGHT_MODULE to a Playwright installation, start the preview, then run both commands below. KFUPM_EVIDENCE_DIR and KFUPM_PRESENTER_EVIDENCE select evidence directories outside the checkout.

    node app/tests/browser.cjs
    node app/tools/verify-presenter.cjs

## Run the checks

From the repository root, use Python 3.10 or newer. The checks use the standard library.

```sh
python -m unittest discover -s tests -v
```

To inspect your copy of the organizer ZIP, pass its path directly. The check reads the two JSON files inside the archive and prints aggregate counts. You can keep the ZIP in Downloads.

```sh
python tools/check_pack.py "/path/to/مرفقات المسار التقني.zip"
```

On the supplied pack the expected summary is **11 stations, 151 graduates, 6 colleges, 150 distinct student IDs**. Use `graduate_id` when identifying a mock profile. The same unit tests run on GitHub for a pull request and on pushes to the main branch.
