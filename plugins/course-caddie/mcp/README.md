# Course Caddie MCP server

Swing video analysis against professional baselines, and putting stroke repeatability (roadmap theme 1).

The model in your chat session watches the video. This server gives that session what it needs and keeps the result:

| Tool | Does |
|---|---|
| `get_analysis_guide` | The method (`analysis_guide.md`), the names to use and an example result. Call first. |
| `list_baselines`, `get_baseline` | Professional baselines for a club group and camera view |
| `get_club_delivery` | Your TrackMan delivery for the club, wrong-club shots and mishits left out |
| `save_swing_analysis` | Checks the drift analysis against the guide and stores it. A putting analysis goes through the same tool |
| `list_swing_analyses`, `get_swing_analysis` | Earlier analyses, with the worst drift per body segment and phase; putting analyses with the spread per measure |
| `add_baseline` | Stores a professional baseline profile |

It calls no model, needs no API key and has no dependencies beyond Python 3.9.

## Connect it

Local (stdio) clients such as Devin Desktop, Claude Code or Claude Desktop: add an MCP server with

```json
{"command": "python3", "args": ["-I", "/path/to/course-caddie/plugins/course-caddie/mcp/server.py"]}
```

ChatGPT connectors need a server reachable over the internet; this one is local only for now.

## Data folder

`~/.course-caddie` (or set `COURSE_CADDIE_HOME`):

| Path | What |
|---|---|
| `trackman/*.csv` | Your TrackMan range exports, as downloaded |
| `sessions.json` | Or your Course Caddie session documents (`db_list` of `data/users/<id>/lists/sessions`) |
| `baselines/` | Professional baseline profiles, written by `add_baseline` |
| `analyses/` | Your swing analyses, written by `save_swing_analysis` |
| `putting/` | Your putting analyses, written by `save_swing_analysis` |

Videos are not stored by the server. A baseline may carry a `video` path or link so the session can open it.

## Putting

Film one clip of about 10 putts from the same spot and distance, tell the session how many went in and where the misses finished, and ask for a putting analysis. The stroke is compared with itself, not with a professional.

The session records each stroke (backstroke and forward-stroke time, backstroke length, head and lower-body movement, what the video shows of the face, the outcome you report). The server works out the spread of each measure across the strokes, grades it (`repeats`, `varies slightly`, `varies clearly`), names the least repeatable piece, and stores the analysis with one drill and a goal. The next clip from the same distance (within a foot) and view is compared with the last one: spread narrower or wider, make rate before and after.

A putting analysis is a document with a `strokes` list (`putting_example` in `server.py`, schema `course-caddie/putting-analysis/1`). It is kept in `putting/`, apart from `analyses/`, so swing analysis documents are unchanged.

Not yet checked on a real clip: whether a model times strokes steadily enough. Analyze the same clip twice; the second save reports `same_clip` (whether the grades agree, and the gap in stroke times). The grade limits in `swing_model.py` (`CV_LIMITS`, `FACE_LIMITS`) are starting values.

## Seeing an analysis in the app

The app shows a saved analysis as a drift timeline (My game, Practice, Swing drift): body segments down the side, the swing left to right, coloured by drift grade. The server does not write to the app's private storage, so the files are added to the app the same way as a TrackMan export:

1. In the app, open Swing drift and choose Add analysis (or Data, Import your data).
2. Pick one or more `.json` files from `~/.course-caddie/analyses`. On a phone, send the files to yourself first.

The app keeps each document unchanged at `data/users/<id>/lists/swingdrift/<analysis id>`; adding the same file again updates it. A chat session with the Claude Artifacts connector can write the same document there with `db_write` instead. Putting results and files in any other shape are skipped.

## Proof run without the server

Paste `analysis_guide.md` into a session with a model that reads video, attach one professional clip and three of your own swings with the same club and view, and ask for the analysis as JSON in the shape of `analysis_example` (in `server.py`). Run each of your clips more than once: if the drift grades change between runs of the same clip, the grades are not yet reliable.

## Tests

`python3 -I tests/test_swing_mcp.py` from the repo root. `python3 -I tests/test_swing_drift.py` (needs node) checks that the app reads the saved files and gives the same drift summary as the server.
