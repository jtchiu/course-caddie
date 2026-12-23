---
name: caddie-import
description: Add a golfer's own data to their Course Caddie app from chat - TrackMan CSV exports, an 18Birdies data archive, a course scorecard, or a course lined up with satellite imagery so GPS works. Use when someone sends golf data files, asks to load, add or update their shots, rounds or a course, or wants GPS on a course that has none, or asks for the forecast (wind, temperature, rain) for a round so the picks allow for it.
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
3. It shows in the app's course list as a scorecard-only course with straight holes. For real hole shapes, the golfer can trace them in the app (Data tab, "Map a hole yourself"). For GPS, line it up with satellite imagery (next section).

## Line a course up with satellite imagery (GPS for any course)

GPS only works on a course that has an `origin` [lat, lon] and holes in its yard frame (x east, y north). Courses mapped from OpenStreetMap have one; scorecard-only courses, courses the golfer added, and courses traced from a plan (in the built-in list: Dunedin, Cabot Squeeze, Cabot Wedge, Mansion Ridge, Split Rock, Mountain View) do not, and the app then asks the golfer to tap where the ball is. This is the method used for Karoo, Cypress Links and Rocky Point. Script: `scripts/sat_map.py` (Python 3 with Pillow). Work in a new empty folder, `WORK` below.

1. **The course.** Built-in: `read_file` `data/courses.json` on their slug and save that course object as `course.json` (or pass the whole file with `--id`). Their own course: `db_get` it from `data/users/<id>/lists/courses/<course id>`. A course not in the app yet: `make_course.py` first and use its output.
2. **Where it is.** Find the course's latitude and longitude (course website, a map search, or ask the golfer to drop a pin). `python3 -I scripts/sat_map.py plan LAT LON --radius 900 --dir WORK` (radius in metres from that point; 900 covers most 18s, use 1200+ for spread-out courses; it warns above 120 tiles).
3. **The imagery.** Try `python3 -I scripts/sat_map.py fetch --dir WORK` first. If the tile server is not reachable from where the script runs (cloud sandboxes often block it), use a browser that can reach it: open `https://server.arcgisonline.com/ArcGIS/rest/services` (the snippet must run on that site, or the canvas is tainted and cannot be read), run `WORK/browser_mosaic.js` as page JavaScript, then `ccPart(1)`, `ccPart(2)` ... until a result ends in `done`. Each result is padded to the same length so the tool saves it to a file; pass those files to `python3 -I scripts/sat_map.py join --dir WORK FILES...`. Never fetch tiles through some other proxy or mirror to get round a block.
4. **Find each hole.** Get the course's own hole-by-hole map if there is one (website "course tour" or routing map, scorecard back): imagery shows greens and tees but not their numbers. `python3 -I scripts/sat_map.py grid --dir WORK` draws a labelled pixel grid over the whole mosaic; look at it, then zoom with `--crop X0,Y0,X1,Y1` (a crop under 900 px wide is drawn at 2x, grid every 50 px; `--step 20` for finer). Greens are smooth, lighter, round patches, usually with sand around them; tees are small mown rectangles, often several in a row. Labels are always whole-mosaic pixels, so read points straight off any crop.
5. **Picks.** Write `picks.json`: per hole `{"n", "tee": [x, y], "green": [x, y]}` with the BACK tee and the green centre, plus `"via": [[x, y]]` at the bend of each dogleg (tee to green order). Outlines are optional: `"features": {"water": [[[x, y], ...]], "bunker": [...], "green": [...], "fairway": [...]}`. Without a green outline the hole gets a 15 x 13 yd green.
6. **Fit.** `python3 -I scripts/sat_map.py fit course.json picks.json --dir WORK`. The back tee goes on the picked tee, the other tees forward of it by their card difference, the pin on the picked green; the course's existing hazards for each hole are turned and moved with it. It prints, per hole, the picked tee-to-green length against the card. A hole flagged `<- check the picks` is usually a dogleg without `via`, a wrong tee box, or the wrong green: fix the picks and fit again.
   For a course traced from a to-scale plan (all holes right relative to each other, only the scale and north are unknown), pick 6+ well spread green centres as control points instead, `"control": [{"xy": [course x, y], "px": [x, y]}]`, and add `--global`: one rotation, scale and shift for the whole course, with its rms in yards. A scale far from 1.00 means the old map was the wrong size (Karoo was 16% too big). An rms over ~10 yds means the plan is not to scale: use per-hole picks.
7. **Check by eye.** `python3 -I scripts/sat_map.py check WORK/course_geo.json --dir WORK` draws the result on the imagery (`--hole N` for a close-up). Red lines must run from the tee boxes to the greens, red rings sit on greens. Look at every hole; nudge picks and refit until they do.
8. **Save.** `fit` also writes `WORK/docs.json`: one document. Write it with `db_write` op `set` at `data/users/<id>/<path_suffix>`. A built-in course is saved as the golfer's own copy (`u-map-<course id>`, `from` = the built-in id, name ending "(my map)"), which the app uses in place of the built-in; their own course keeps its id. The course gets `origin`, `center`, `geo: "imagery"` and a note with the imagery credit (Esri, Maxar, Earthstar Geographics).
9. **Tell them** how far off to expect (about 10-15 yds on greens from picks at zoom 17), which holes were guessed, and to run **Check GPS** from the phone menu at the course: it shows the hole and yards the app thinks they are on. `python3 -I scripts/sat_map.py where WORK/course_geo.json LAT LON` does the same check here for any point.

## Real ground and tree heights for the 3D view

The 3D hole view (`js/hole-3d.js`) uses measured heights where `data/terrain/` has a file for the course, and draws the rest flat. `scripts/terrain.py` makes a file from public lidar for a US or Canadian course that has an `origin`; its header has the command. Find the 1 m ground tiles by listing `StagedProducts/Elevation/1m/Projects/` on `prd-tnm.s3.amazonaws.com`, and a point cloud for the tree tops on `s3-us-west-2.amazonaws.com/usgs-lidar-public`. Then add the course to `TERRAIN` in `js/hole-3d.js` and to the file list in caddie-setup. If the trees stand across a hole line or on a green, the course map is off there, not the survey. Check when the course was built or rebuilt against the survey's year: with a survey older than a rebuild, use `--bare` (ground only) and say so in `--flown`; with old trees only, use `--clear`.

**A US course nobody has drawn** (scorecard only, not in OpenStreetMap): `scripts/lidar_map.py` makes its map from the same point cloud. `points` fetches it, `picture` shows mown grass, greens, sand, paths and water almost like a photo, and you work out which hole is which: every line's length has to fit the card and each green has to sit by the next tee. `build` then makes the holes and outlines and prints both checks. Look at the picture again with `--routes` and `--features` before using it, and ask the golfer to confirm the hole numbers. With `--keep` it moves the lines, tees and trees of a course that is already drawn and leaves its other outlines alone.

## Forecast for a round (wind and weather)

The app turns a forecast into every pick: wind speed and direction for the hour each hole is played, turned against that shot's direction on the course map (into, helping or across changes hole by hole), plus temperature, and soft ground after rain. A page can't call a weather service itself, so you fetch the forecast and write it to their data. Courses need a map lined up with GPS (`origin` in the course); on others the wind is left out and the app says so.

1. Ask, or read from their trip plans, the course, date and tee time. Course id and lat/lon: the course's `origin` in the app's `data/courses.json` (or the club's address).
2. Fetch the hourly forecast from Open-Meteo (free, no key), the day before the round through the round day:
   `https://api.open-meteo.com/v1/forecast?latitude=LAT&longitude=LON&hourly=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation_probability,precipitation&wind_speed_unit=mph&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=America%2FNew_York&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD`
   (use the course's time zone; several courses at once with comma-separated latitude and longitude, which returns a list). If your web fetch is refused, open it in a browser tool and read the page text. Save the JSON to a file.
3. `python3 -I scripts/wx_doc.py forecast.json --course <courseId> --name "<course name>" --date YYYY-MM-DD --tee HH:MM [--index N]` prints the document.
4. `db_write` op `set` at `data/users/<id>/lists/weather/<courseId>` (read it first for `ifVersion` if it exists).
5. Tell them the headline: wind by hour across the round, temperature, rain chance, and whether rain the day before makes the ground soft. In the app, Play > Wind and conditions shows it hole by hole; they can switch the forecast off, change the tee time, or type a wind like 10 mph from NW (a compass direction is also turned for each shot).

Refresh the evening before and the morning of the round: forecasts change. Document: `{course, name, lat, lon, tz, utcOff, date, tee, source, fetched, rain24, hours:[{t, temp, mph, gust, from, pop, rain}]}`, `from` in compass degrees the wind blows from, `t` local wall time.

## Rules

- Only the golfer's own files and their own `data/users/<id>/`. Never write shared paths (`data/...` outside `users/<id>`) or anyone else's id.
- Tell them what was added, in a sentence or two, and how many shots or rounds they now have.
