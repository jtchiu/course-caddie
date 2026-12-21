---
name: caddie-setup
description: Set up Course Caddie for a golfer (first run), or find their existing copy. Use when someone asks to start using Course Caddie, set up their golf caddie, or when another Course Caddie skill cannot find their app.
---

# Set up Course Caddie

Course Caddie is a phone-friendly golf app (course maps, club and aim advice from your own shots, strokes gained, practice plan). Each golfer gets **their own private copy** in their own Claude account, and their data lives in that copy's private storage. Nobody else, including whoever shared this plugin, can see it.

## Needs

The **Claude Artifacts** connector (tools such as `list_artifacts`, `publish_files`, `declare_capabilities`, `db_whoami`, `db_write`). If those tools are missing, tell the golfer to turn it on in Settings > Connectors, then stop.

## Steps

1. **Look for an existing copy.** Call `list_artifacts` with `query: "Course Caddie"`. Use an entry marked `mine` whose title is "Course Caddie" (if several, ask which). Call `read_declaration` on it: it must declare `db` and `user` (and `sample` with `images: true` for the swing critique, the Ask tab and the Talk sheet, `assets` for swing videos and pictures, `tts` and `dictation` for the Talk sheet, `room` for friends joining a game by code: if only those are missing, add them with `declare_capabilities`, keeping `db` and `user`). If it does, skip to step 4.
2. **Create the copy.** Call `publish_files` with no slug, `title: "Course Caddie"`, `icon: "flag"`, and every file in this skill's `app/` folder, served at the same relative path:
<<<<<<< HEAD
   `index.html`, `data/README.md`, `data/courses.json`, `data/sample.json`, `js/course-editor.js`, `js/course-picker.js`, `js/course-rounds.js`, `js/grass-day.js`, `js/green-notes.js`, `js/mobile-round.js`, `js/practice-plan.js`, `js/putting-log.js`, `js/recap-progress.js`, `js/round-plan.js`, `js/round-review.js`, `js/shot-track.js`, `js/swing-notes.js`, `js/swing-coach.js`, `js/swing-overlay.js`, `js/swing-focus.js`, `js/swing-drift.js`, `js/data-import.js`, `js/layout.js`, `js/tm-export.js`, `js/offline.js`, `js/putt-warmup.js`, `js/sg-combined.js`, `js/short-game.js`, `js/onboarding.js`, `js/club-check.js`, `js/gps-check.js`, `js/welcome.js`, `js/profile.js`, `js/round-learn.js`, `js/hole-fix.js`, `js/caddie-talk.js`, `js/ready-check.js`, `js/finish-round.js`, `js/partner-games.js`, `js/day-recap.js`, `js/trip.js`, `js/par3-mode.js`, `js/research.js`, `js/handicap-path.js`, `js/practice-mode.js`, `js/weather.js`, `js/quick-pos.js`, `js/desktop.js`.
=======
   `index.html`, `data/README.md`, `data/courses.json`, `data/sample.json`, `js/course-editor.js`, `js/course-picker.js`, `js/course-rounds.js`, `js/grass-day.js`, `js/green-notes.js`, `js/mobile-round.js`, `js/practice-plan.js`, `js/putting-log.js`, `js/recap-progress.js`, `js/round-plan.js`, `js/round-review.js`, `js/shot-track.js`, `js/swing-notes.js`, `js/swing-coach.js`, `js/swing-drift.js`, `js/data-import.js`, `js/layout.js`, `js/tm-export.js`, `js/offline.js`, `js/putt-warmup.js`, `js/sg-combined.js`, `js/short-game.js`, `js/onboarding.js`, `js/club-check.js`, `js/gps-check.js`, `js/welcome.js`, `js/profile.js`, `js/round-learn.js`, `js/hole-fix.js`, `js/caddie-talk.js`, `js/ready-check.js`, `js/finish-round.js`, `js/partner-games.js`, `js/day-recap.js`, `js/trip.js`, `js/par3-mode.js`, `js/research.js`, `js/handicap-path.js`, `js/practice-mode.js`, `js/weather.js`, `js/quick-pos.js`, `js/desktop.js`.
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
   Give each file's absolute path on the machine where your file tools run (find this skill's folder first, e.g. with `find / -path '*caddie-setup/app/index.html' 2>/dev/null`).
   If the client refuses to send local files (some web chats do), tell the golfer to run this setup once from the Claude desktop app (Cowork) or Claude Code, where it works; everything after setup works from any chat.
3. **Turn on private storage and the Ask tab.** Call `declare_capabilities` on the new slug with `capabilities: {"db": {}, "user": {}, "sample": {"images": true}, "assets": {}, "tts": {}, "dictation": {}, "room": {}}` and `base_version` = the version `publish_files` returned. `sample` lets the app's Ask tab and Talk sheet chat with Claude about the golfer's own data, and with `images` lets Claude critique their swing videos in the app; `assets` stores those videos and pictures; `tts` reads the caddie's answers aloud and `dictation` adds a mic where the viewer supports it; `room` lets friends the golfer invites to the app by name send their own scores to the golfer's card with a game code (Partners and games). Do not add rules: the defaults keep `data/users/<id>/` private to the golfer.
4. **Get their id.** `db_whoami` with the slug gives `id`. Every document for this golfer lives under `data/users/<id>/`.
5. **Profile.** Ask for the name they want shown (optional). Read `data/users/<id>/prefs` with `db_get`; write it back with `db_write` `merge` `{ "name": "<name>" }` (pass `ifVersion` if it exists).
6. **Hand over.** Give the app's URL. Tell them:
   - Open it on their phone at the course; it is private to them unless they share it.
   - Load their data from the app's Data tab: *Load your data* lists TrackMan range sessions, TrackMan rounds and 18Birdies with a count for each. *Get all your TrackMan data* is a bookmark they run once on portal.trackmangolf.com (signed in) that saves every range session and round in one zip; they drop it on the page. 18Birdies: they download their account data at https://18birdies.com/download-account-data/ and drop the .json. Or they can send files here: use the `caddie-import` skill.
<<<<<<< HEAD
   - My game > Practice > Swing notes: they add a swing video or pictures and Claude critiques it against their TrackMan numbers, with drills. The video stops at each change and shows it on the picture, and "Work on this" keeps one or two swing thoughts and the drills on top.
=======
   - My game > Practice > Swing notes: they add a swing video or pictures and Claude critiques it against their TrackMan numbers, with drills.
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
   - The app's Ask tab is a chat with Claude that reads their bag, rounds and the hole on screen.
   - Ask questions any time ("what club from 155 into the wind?", "where am I losing strokes?"): the `caddie-ask` skill.

## Rules

- Never copy another golfer's data, and never write outside `data/users/<their id>/`.
- Do not change who the artifact is shared with (this server cannot, and the golfer decides).
- The app files in `app/` are a snapshot. Re-running setup on someone who already has a copy does not overwrite it.
