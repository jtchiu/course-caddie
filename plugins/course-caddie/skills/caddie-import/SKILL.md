---
name: caddie-import
description: Add a golfer's own data to their Course Caddie app from chat - TrackMan CSV exports, an 18Birdies data archive, or a course scorecard. Use when someone sends golf data files or asks to load, add or update their shots, rounds or a course.
---

# Import golf data into Course Caddie

Everything goes into the golfer's **own** Course Caddie copy, under `data/users/<id>/`, which only they can read. The app picks it up the next time it opens.

The golfer can also do this themselves in one step: in the app, Data tab, **Import your data** takes TrackMan session CSVs, TrackMan course-round CSVs (from the app's own TrackMan export bookmark, below), the 18Birdies .json archive and a .zip of any of them together (or a drop anywhere on the page), recognises each file by its contents and skips what is already stored. Point them there when they would rather not send files through chat.

## 0. Find their app

`list_artifacts` with `query: "Course Caddie"`, entry marked `mine`. None? Run the `caddie-setup` skill first. Then `db_whoami` on that slug for `<id>`.

The scripts below are in this skill's `scripts/` folder. Run them with `python3 -I` on the files the golfer uploaded (in claude.ai chat, uploads are usually under `/mnt/user-data/uploads/`). Each prints a summary to stderr and writes a JSON list of `{path_suffix, data}`. Write each item with `db_write` op `set` at path `data/users/<id>/<path_suffix>`, at most 50 ops per call and one call at a time (wait ~2 s between big calls). A document that already exists needs `ifVersion` from a read first.

## TrackMan sessions (CSV)

One CSV per session, exported from TrackMan (Range, Performance Studio or the app). Any shots table with Club and Carry columns works.

1. Read what is stored: `db_list` collection `data/users/<id>/lists/sessions` (page through `nextCursor`). Save the documents as a JSON list to `existing.json` (skip if empty).
2. `python3 -I scripts/trackman_to_docs.py FILE1.csv FILE2.csv --existing existing.json --out docs.json`
   Shots already stored are skipped (same rule as the app), so re-sending a file is safe.
   It also runs the app's club check over old and new sessions together and prints how many new shots look like a different club than the one tagged (launch, spin and ball speed fit another club, usually because TrackMan was still on the last club picked). They are stored as they are; the caddie just leaves them out of distances.
3. Write each document. Report per file: shots added, date, surface (Mat or Grass), clubs, and the club-check count if there is one.
4. Tip to pass on: mat sessions overstate roll for irons and wedges; the app's My bag tab lets them enter on-course carries.

Each document: `{id, date, file, surface, columns, rows}`, 28 columns (date, session, club, shot, clubSpeed, ballSpeed, smash, attackAngle, clubPath, faceAngle, faceToPath, dynamicLoft, launchAngle, launchDir, spinRate, spinAxis, spinLoft, carry, total, carrySide, totalSide, curve, maxHeight, landingAngle, hangTime, lowPoint, impactHeight, impactOffset), null where missing. A CSV over ~1,000 shots is too big for one document: split it.

## TrackMan course rounds (shot by shot)

Rounds played in the TrackMan app (simulator or course play) are in the golfer's TrackMan account, not in a file. The app has a one-tap export for them: Data tab, **Get your TrackMan rounds**.

1. The golfer adds the **TrackMan → Caddie** bookmark once (drag it to the bookmarks bar; on iPhone, paste *Copy bookmark* as the address of a Safari bookmark).
2. They open `portal.trackmangolf.com`, sign in with the TrackMan app's account and tap the bookmark. It reads their finished rounds through their own signed-in page (it asks TrackMan's API which fields exist first, so it keeps working if fields are added) and downloads `TrackMan_course_rounds_<date>.csv`. Nothing leaves their device except the requests to TrackMan.
3. They drop that file on the Data tab. Rounds already imported (same day, holes and strokes, even under a different course name) are updated in place and keep their name, so re-running it after every session is safe.

Columns: `round, course, tee, hole, par, hole_yds, shot, club, dist_yds, result_lie, to_hole_after, auto_finish, ball_speed, carry, carry_side_ft, launch_dir, smash, spin_axis`. Putts TrackMan finished for the player are one `auto` row with the count in `auto_finish` (TrackMan's `shotsToAdd` on the last shot); penalties are a `penalty` row (`shotsToAdd` on an earlier shot, water or out of bounds, or strokes beyond the given putts on a hole with a drop). `to_hole_after` is the straight line from where the ball stopped to the pin (`pinPosition`), so it can be shorter than the TrackMan app's along-the-hole figure on doglegs. Do not run the export yourself with the golfer's TrackMan session: point them to the bookmark. If they send the CSV in chat, they can drop it in the app themselves, or you can hand it to them as is.

## 18Birdies history (archive JSON)

The golfer requests a copy of their data from 18Birdies (its privacy or data-download request) and receives a JSON archive. Use the main JSON file in it.

1. `python3 -I scripts/b18_to_docs.py ARCHIVE.json --out docs.json`
2. Write every round to `data/users/<id>/lists/rounds18b/<round id>`. Round ids are stable, so a newer archive overwrites the same documents. Read with `db_list` first so you have `ifVersion` for rounds already there.
3. Only golf fields are kept. Never store the archive's name, email, phone or location data anywhere.
4. Offer the quick read-out from `caddie-ask` (`caddie.py game`).

## A course from a scorecard

For a course not built into the app (built-ins: `read_file` `data/courses.json` on their slug). Get name, tee names and per hole par, handicap and yards per tee (from a photo of the card, the course website, or the golfer).

1. Write `card.json`: `{"name", "where", "tees": [...], "holes": [{"par", "hcp", "yds": [...]}]}`.
2. `python3 -I scripts/make_course.py card.json --out docs.json`, then write it under `data/users/<id>/`.
3. It shows in the app's course list as a scorecard-only course with straight holes. For real hole shapes, the golfer can trace them in the app (Data tab, "Map a hole yourself").

## Rules

- Only the golfer's own files and their own `data/users/<id>/`. Never write shared paths (`data/...` outside `users/<id>`) or anyone else's id.
- Tell them what was added, in a sentence or two, and how many shots or rounds they now have.
