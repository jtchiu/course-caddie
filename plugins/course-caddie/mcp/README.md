# Course Caddie MCP server

Swing video analysis against professional baselines (roadmap theme 1).

The model in your chat session watches the video. This server gives that session what it needs and keeps the result:

| Tool | Does |
|---|---|
| `get_analysis_guide` | The method (`analysis_guide.md`), the names to use and an example result. Call first. |
| `list_baselines`, `get_baseline` | Professional baselines for a club group and camera view |
| `get_club_delivery` | Your TrackMan delivery for the club, wrong-club shots and mishits left out |
| `save_swing_analysis` | Checks the drift analysis against the guide and stores it |
| `list_swing_analyses`, `get_swing_analysis` | Earlier analyses, with the worst drift per body segment and phase |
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

Videos are not stored by the server. A baseline may carry a `video` path or link so the session can open it.

## Proof run without the server

Paste `analysis_guide.md` into a session with a model that reads video, attach one professional clip and three of your own swings with the same club and view, and ask for the analysis as JSON in the shape of `analysis_example` (in `server.py`). Run each of your clips more than once: if the drift grades change between runs of the same clip, the grades are not yet reliable.

## Tests

`python3 -I tests/test_swing_mcp.py` from the repo root.
