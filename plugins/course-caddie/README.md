# Course Caddie plugin

Adds Course Caddie to Claude. Each golfer gets their own private copy of the Course Caddie app in their own Claude account, can load their data from any chat, and can ask caddie questions answered from their own shots.

## Install

1. In Claude (web or desktop): **Customize > Plugins > Add > Add marketplace**, enter `jtchiu/course-caddie`, turn on **Sync automatically**, and install **course-caddie**. (Claude Code: `/plugin install course-caddie --marketplace jtchiu/course-caddie`.)
2. Make sure the **Claude Artifacts** connector is on (Customize > Connectors).
3. In a new chat: "Set up Course Caddie for me". The first setup publishes the app into your account. If your web chat refuses to send the app files, run that first message once in the Claude desktop app (Cowork) or Claude Code.

## Skills

| Skill | Does |
|---|---|
| `caddie-setup` | Finds your Course Caddie, or publishes a private copy into your account and turns on its private storage |
| `caddie-import` | TrackMan CSVs, 18Birdies archive, or a course scorecard -> your private data (skips shots you already have) |
| `caddie-ask` | Club and aim for a yardage (wind, lie, elevation), bag gaps and misses, strokes gained from your rounds |
| `caddie-swing` | Send a swing clip: pulls address, top, impact and finish as stills, reads them against your TrackMan face and path, saves a note with one fix and one drill to My game (needs ffmpeg, which Claude's code sandbox has) |

## Privacy

- Your data is stored under `data/users/<your id>/` in **your** copy of the app. No one else, including the person who shared the plugin, can read it.
- The plugin ships no golfer's data: only the app, built-in course maps, and an invented sample golfer.

## Maintainer notes

`skills/caddie-setup/app/` is a snapshot of the live Course Caddie artifact's files. Refresh it when the app changes, bump `version` in `.claude-plugin/plugin.json`, and push. Marketplace installs only update when the version changes. Golfers who already have a copy keep their version; re-publishing an updated app into an existing copy is not automatic yet.
