# Course Caddie plugin

Adds Course Caddie to Claude. Each golfer gets their own private copy of the Course Caddie app in their own Claude account, can load their data from any chat, and can ask caddie questions answered from their own shots.

## Install

1. In the Claude desktop app (plugins run in Cowork and Claude Code, not in web chat): **Customize > Plugins > Add marketplace**, enter `jtchiu/course-caddie`, turn on **Sync automatically**, and install **course-caddie**. (Claude Code: `/plugin install course-caddie --marketplace jtchiu/course-caddie`.)
2. Make sure the **Claude Artifacts** connector is on (Customize > Connectors).
3. In a new Cowork task: "Use the Course Caddie plugin to set up my own private Course Caddie app". Setup publishes the app into your account and gives you its link.
4. Open your copy, go to **Data**, and follow **Load your data** (TrackMan range sessions and rounds in one tap, plus 18Birdies). The **Ask** tab chats with Claude about your own data.

Someone shared their Course Caddie link with you? Its Data tab shows the same steps under **Get your own Course Caddie**.

## Skills

| Skill | Does |
|---|---|
| `caddie-setup` | Finds your Course Caddie, or publishes a private copy into your account and turns on its private storage |
| `caddie-import` | TrackMan CSVs, 18Birdies archive, or a course scorecard -> your private data (skips shots you already have); lines any course up with satellite imagery so GPS works on it |
| `caddie-ask` | Club and aim for a yardage (wind, lie, elevation), bag gaps and misses, strokes gained from your rounds |
| `caddie-talk` | Your caddie on the course, hole by hole (great in Claude Duet by voice): answers from your game plan and bag, and saves everything you say to that hole and round in your app |
| `caddie-swing` | Send a swing clip: pulls address, top, impact and finish as stills, reads them against your TrackMan face and path, saves a note with one fix and one drill to My game (needs ffmpeg, which Claude's code sandbox has) |

## Swing video MCP server

`mcp/server.py` is a local MCP server for swing video analysis against professional baselines: the model in your chat session watches the video, the server supplies the method, the baselines and your TrackMan delivery, and stores the result. See `mcp/README.md`. It replaces the still-frame approach of `caddie-swing` once baselines are loaded.

## Privacy

- Your data is stored under `data/users/<your id>/` in **your** copy of the app. No one else, including the person who shared the plugin, can read it.
- The plugin ships no golfer's data: only the app, built-in course maps, and an invented sample golfer.

## Maintainer notes

`scripts/club_check.py` is the Python port of the app's `js/club-check.js`. Identical copies sit in `caddie-ask`, `caddie-import` and `caddie-swing` (each skill folder must work on its own): change all three and the app file together. `tests/test_club_check.py` at the repo root checks the copies match and that the port gives the same answers as the app's JavaScript.

`skills/caddie-setup/app/` is a snapshot of the live Course Caddie artifact's files. Refresh it when the app changes, bump `version` in `.claude-plugin/plugin.json`, and push. Marketplace installs only update when the version changes. Golfers who already have a copy keep their version; re-publishing an updated app into an existing copy is not automatic yet.

`mcp/server.py` imports `swing_tm.py` and `club_check.py` from `skills/caddie-swing/scripts` and `trackman_to_docs.py` from `skills/caddie-import/scripts`; `tests/test_swing_mcp.py` covers it.
