# Course Caddie marketplace

Claude plugin marketplace for **Course Caddie**.

## Install (auto-updating)

1. In Claude: **Customize > Plugins > Add > Add marketplace**, enter this repository (`jtchiu/course-caddie`).
2. Turn on **Sync automatically**, then install **course-caddie**.
3. Make sure the **Claude Artifacts** connector is on, and in a new chat say "Set up Course Caddie for me".

## Releasing an update

Edit `plugins/course-caddie/`, bump `version` in `plugins/course-caddie/.claude-plugin/plugin.json`, and push. Installs only pick up a change when that version string changes.
