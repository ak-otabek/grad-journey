# KFUPM Graduate Journey · رحلة الخريج

A graduate opens the journey and sees what to do today, where to go, and what comes next. The hackathon brief describes an Arabic, right-to-left experience personalized with mock graduate data. The team's [original plan](plan.md) extends this into a platform for families and event operations.

## Start a development session

1. Read the [English implementation brief](docs/HACKATHON-BRIEF.md) for the organizer requirements, all 11 stations, the stadium experience, and the judging rubric. Each section points to its Arabic PDF pages.
2. Use the [roadmap](docs/ROADMAP.md) for task order, the [ceremony plan](docs/CEREMONY-PLAN.md) for attendance, tooling and live features, and the [source notes](docs/SOURCES.md) for pack and PDF discrepancies.
3. Follow the [shared Claude and ChatGPT instructions](AGENTS.md) to claim a task, verify it, and leave a handoff.

The repository currently contains the development setup and a data check. The first application task establishes the web project and its run command.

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
