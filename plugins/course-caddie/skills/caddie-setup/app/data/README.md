# Course Caddie data, for Claude

Course Caddie is a shareable app: each golfer imports their own TrackMan CSVs, and their shots are stored privately in their own Claude account. No golfer's shot data is kept in this artifact's files.

## Where the data is

| What | How to read it |
|---|---|
| Course scorecards and hole layouts | `read_file` path `data/courses.json` |
| Sample golfer (invented, for trying the app) | `read_file` path `data/sample.json` |
| A golfer's own sessions | as that golfer: `db_whoami`, then `db_list` collection `data/users/<id>/lists/sessions` |
| Their profile and switched-off sessions | `db_get` path `data/users/<id>/prefs` |
| Courses they added from a scorecard | `db_list` collection `data/users/<id>/lists/courses` |
| Their 18Birdies round history | `db_list` collection `data/users/<id>/lists/rounds18b` |
| Grass-day carries they logged | `db_list` collection `data/users/<id>/lists/grass` |
| Green-reading notes (slope, grain, speed, tricky pins per hole) | `db_list` collection `data/users/<id>/lists/greens` |
| On-course carry per club (course rounds or typed) | `db_get` path `data/users/<id>/oncourse` |
| Shots logged on the course (finish, miss tags) | `db_list` collection `data/users/<id>/lists/shots` |
| Putts logged per hole | `db_list` collection `data/users/<id>/lists/putts` |
| Rounds scored in the app or read from a scorecard photo | `db_list` collection `data/users/<id>/lists/liverounds` (finished ones have `done: true`) |
| What started each double bogey or worse | `db_list` collection `data/users/<id>/lists/dblcheck` |
| Their four-week focus and its scores | `db_list` collection `data/users/<id>/lists/focus` (the running one has `status: "on"`) |
| What their coach said | `db_list` collection `data/users/<id>/lists/lessons` |

## Session documents

One document per imported CSV: `id`, `date`, `file`, `surface` (Mat, Grass...), `columns`, `rows`.
`columns` is: date, session, club, shot, clubSpeed, ballSpeed, smash, attackAngle, clubPath, faceAngle, faceToPath, dynamicLoft, launchAngle, launchDir, spinRate, spinAxis, spinLoft, carry, total, carrySide, totalSide, curve, maxHeight, landingAngle, hangTime, lowPoint, impactHeight, impactOffset. Each row has one value per column; missing readings are null (a TrackMan Smash Factor of -1 is stored as null).

Units: mph, degrees, yards, rpm, seconds, mm (impact), inches (low point). Negative = left, positive = right.

Sessions imported since Dec 10 2026 also carry `swing`: one entry per row, null for non-wedges, else `full`, `3q`, `half` or `chip`. The tag compares the shot's club speed with the 90th percentile speed of all that golfer's shots with the same wedge (full >= 86%, 3q 72-86%, half 50-72%, chip below; carry against the 80th percentile carry when speed is missing). The app recomputes these tags from club speed every time it loads, so older sessions without `swing` are tagged the same way. The wedge matrix in My bag and the Play tab use the full, 3q and half groups as separate clubs; chips are left out.

## 18Birdies round documents

One document per round, id = the 18Birdies round id (re-importing a newer archive overwrites the same ids, so nothing duplicates). Fields: `id`, `ts` (ms), `date`, `course`, `clubId`, `strokes`, `toPar` (over par for the holes played), `holes` (18 hole scores, 0 = not played), `n` (holes played), `hcp` (18Birdies round differential, null if none), `drives` (GPS-measured tee shots: hole, club, yds, tee) and `st`: fairway hits `fm`, misses `fl` left, `fr` right, `fs` short, `fg` long, of `fh` driving holes; greens `gir`, misses `gl`, `gr`, `gs` short, `gg` long, `gn` no chance, of `gh`; `putts`; `eag`, `bir`, `par`, `bog`, `dbl` (double bogey or worse). There is no per-shot or per-hole par data in the export. The My game view estimates strokes gained per 18 against a handicap benchmark: tee = fairway % gap x 14 x 0.3, approach = GIR gap x 0.65, putting = putts gap, around the green = the remainder.

## Grass-day documents

One document per day, place and ball, id `g-<date>-<range|course>-<own|range>`: `id`, `date`, `where` (`range` = range grass, `course`), `ball` (`own` or `range`), `shots` = list of `[club, carry, total or null]` in yards, full swings only, `updated`. The app (js/grass-day.js) takes each club's median carry (own ball first; range balls only when there are fewer than 3 own-ball shots, scaled up by the golfer's range-ball % kept in the browser), drops shots under 75% or over 120% of it, and blends it with `oncourse.clubs[club]` by shot count (an entry with `src: "typed"` always wins). Every mat shot with that club is then scaled to the blended carry; roll comes from whichever source logged totals. Clubs with neither get the median measured/mat carry ratio of the other clubs, eased toward 1 by m/(m+2) for m measured clubs; driver is never fitted. TrackMan sessions with surface Grass count as grass shots too.

## Logged shot documents

One document per shot played on the Play tab, id `<date>_<courseId>_<hole>_<n>`: `hk` (date_course_hole), `date`, `course`, `courseName`, `hole`, `par`, `n` (shot number on the hole), `lie` (tee, fairway, rough, sand, trees), `d` (yards to the pin from the start), `at` (start point in course yards, null when typed), `club`, `clubId`, `aim` (caddie, mine, pin, left, right), `cad` {club, id, e, a} (the caddie's pick and its expected strokes), `ep` (expected strokes of what was played), `v0`, `pen` (penalty strokes), `tags` and `end` {lie, d, v, at} where it finished (`end.holed: true` if holed; `end.at` set when the golfer tapped the finish on the map, said or typed it, or confirmed the auto-placed spot; `end.said` keeps the words when it was said or typed, e.g. "152, right rough"). `auto` {at, f}: where the app guessed the ball finished right after Log this shot (the club's most likely finish from the golfer's own shots) and the shot direction; comparing `auto.at` with `end.at` per club is how the app learns the golfer's on-course miss. A missing `end` means the next shot's start is the finish. `tags` is a list from: good, fat, thin, top, pull, push, hook, slice, shank, short, long, penalty. Strokes gained for a shot = E(start lie, d) - 1 - pen - E(finish lie, d), with E from the PGA Tour (Broadie) or average amateur table (green distances in feet = yards x 3; water = 1 + rough). Putts are separate documents in `lists/putts` {id = hk, first (ft), putts (4 = 4+), leave}. Off the tee = shot 1 on par 4/5; short game = 30 yds and in.

## Green-reading notes

One document per course and hole, id `<courseId>_<hole>` (a private map copy uses its `from` course id): `id`, `course`, `courseName`, `hole`, `updated`, `reads` = one entry per day `{date, slope, speed, grain, zone, text}`. `slope` (high side to low side) and `grain` are relative to walking onto the green from the approach: slope `btf` back to front, `ftb`, `ltr` left to right, `rtl`, `flat`; grain `tof` runs to the front, `tob`, `tor`, `tol`, `none`. `speed` 1 slow, 2 medium, 3 fast, 4 very fast. `zone` says which pin the `text` is about: `all`, `F`, `B`, `L`, `R`, `M`. The app (js/green-notes.js) shows slope and grain by majority of reads and speed from the latest read, and turns them into putt advice (uphill/downhill, break, grain) and an approach leave (the low side of the pin).

## Coaching notes

- Mat sessions hide fat contact. Treat low point and attack angle with that in mind.
- The app first drops shots logged under the wrong club (js/club-check.js: launch angle, spin per mph and ball speed fit another club far better than the tagged one; the plugin's `club_check.py` is the same test in Python). The rows stay stored as they are.
- The app drops mishits per club (carry under 60% of the median, or far outside the carry/side spread) before it builds dispersion.

## data/users/<id>/lists/swing

One document per swing, written by the app (js/swing-notes.js, critique by js/swing-coach.js) or by the caddie-swing skill: `date`, `club`, `view` (`dtl`, `fo` or text), `say` (the golfer's own words), `summary`, `media` = list of `{id, type: video|image, name}` where the file is the artifact asset `/_blob/<id>`, `tm` (TrackMan medians for the club: `shots, face, path, f2p, attack, miss`), `thoughts` = one or two `{say, pos, why}` (short feels; js/swing-focus.js merges them across clubs), `strengths` and `findings` = lists of `{pos, t, text, better, conf, cue, box, marks}` (`cue` = a few words shown on the video at `t`; `box` = `[x0,y0,x1,y1]` to zoom to; `marks` = list of `{k: line|arrow|ring, p: [x0,y0,x1,y1], want}` drawn on that frozen frame by js/swing-overlay.js, all fractions of the whole frame, `want` = the goal; `t` = seconds into the video, `conf` = `likely` when TrackMan backs it, else `watch`), `fix`, `drills` = list of `{name, how, goal, for}`, `drill` (the first of them), `next`, `limits`, `clip` (id of the video that was read), `by`, `ts`. Swings waiting for a critique have `media` but no `fix` or `findings`.

## data/users/<id>/lists/swing3d

The 3D swing (js/swing3d.js). `<swing note id>` = the body in that note's video, read on the golfer's own device by js/swing3d-track.js: `v`, `hand`, `flip` (left-handed or mirrored clip, stored turned round), `club`, `clip` (the video's asset id), `times` {address, top, impact, finish} in seconds, `views` {fo, dtl} with one row of body points per frame (format at the top of js/swing3d-core.js). About 120 KB each, so the app reads one at a time. `goal-<club>` = the swing and the change that new swings with that club are held against: `club`, `note`, `move` (an id from MOVES in js/swing3d-core.js), `ts`. In a swing note, `move` on a finding or a thought names the change the 3D model shows for it.

## data/users/<id>/lists/swingdrift

One swing analysis per document, unchanged from the Course Caddie MCP server (`save_swing_analysis`), read by js/swing-drift.js. Main fields: `id`, `date`, `club`, `view` (`dtl` or `fo`), `segments` = list of `{segment, phase, observed, baseline, direction, drift (0 to 3), confidence, t, tm_link}`, `priority`, `fix`, `drill`.

A putting document (`lists/putts`) can also carry `pre` (`app`, `chip` or `sand`): what the first putt came after. js/short-game.js counts up-and-downs from it.

## data/users/<id>/lists/dblcheck
Double check (js/double-check.js), one document per round, id `<date>_<courseId>`: `date`, `course`, `courseName`, `src` (`app`, `photo`, `typed`, `18birdies`), `n` (holes played), `score`, `par`, `doubles` `[{h, par, s, p}]` (hole, par, strokes, putts when known), `why` `{hole: cause}` with cause `tee`, `app` (missed green), `pen`, `contact`, `chip`, `putt`, `decide` or `none` (can't remember), `auto` `{hole: 1}` for causes filled in from the card and not yet confirmed, `read` once the card's misses were used, `m` on a double (same shape as `miss` below), `pars` when the golfer typed them, `ts`. The main cause shows after 12 answers over 3 rounds, from the last 10 rounds.

A round scored in the app is a `lists/liverounds` document with `scores` `{hole: strokes}` and, when they were tapped, `putts` `{hole: putts}`, `miss` `{hole: {f, g, b, x}}` (tee shot, green, greenside bunker, penalty; same words as a photo round below), `fp` `{hole: first putt in feet}` and, from the par-3 card, `green` `{hole: hit|short|long|left|right}`. A green in regulation is score minus putts at par minus two or better. A first-putt distance is also saved as a putting-log document.

A round read from a photo is a normal `lists/liverounds` document with `src: "photo"` and optional `putts` `{hole: putts}` and `miss` `{hole: {f, g, c, b, x}}` (fairway and green: `hit`, `left`, `right`, `short`, `long`; chips, greenside sand shots, penalties; blanks on the card are left out). The photo is not stored. A course without a map gets the id `x-<name>`.

## Heights for the 3D view
`data/terrain/<file>.json` (js/ground.js says which courses use which; club picks and the 3D view both read them): ground and tree heights on a grid in the course's yard frame, from public lidar (USGS, NRCan for Canada), made by caddie-import's `terrain.py`. `src` and `flown` say whose survey and how old. A file without `trees` has a survey older than the course, so only its ground is used and the trees come from the course map. No golfer data.

## Practice that follows one weakness
All under `data/users/<id>/lists/`; every document has `id` and `ts`.
- `focus` (js/four-weeks.js), id `<start>_<skill>`: `skill` (`home`, `lag`, `gate`, `ladder`, `wedge`, `updn`, `course`), `start`, `end` (28 days on), `why`, `status` (`on`, `done`, `stopped`), `scores` `[{d, v, of, src}]` (day, made, out of, id of the session it came from), `result` `{k: up|same|down|few, a, b}` once finished. The verdict pools the first seven days against the last week and later.
- `focuscheck`, id `<ISO week>`: the weekly check-in shown on the focus card: `week`, `date` (YYYY-MM-DD), `focus` (the focus document's id), `text` (2 to 4 short plain sentences), `by` (`app` or `claude`). A Claude chat can write it.
- `homeputt` (js/home-putt.js): `date`, `line`, `short`, `pace` (0 to 10 each), `v` (total), `of` 30.
- `coursegame` (js/course-game.js): `date`, `course`, `courseName`, `nine`, `v` of `of` shots that counted, `shots` `[{h, k, club, y, r}]` (hole; `tee`, `out`, `lay` or `app`; club; carry asked for; `ok`, `S`, `G`, `L`, `R`).
- `rangemix` (js/range-mix.js): `date`, `course`, `courseName`, `n` balls, `sets` `[{h, par, yds, b, v}]` (hole the set comes from; `b` = three balls `{k, club, name, y, side, lo, hi, r}`: `tee`, `lay`, `app` or `wedge`, carry asked for, yards either side, carry window, result as in `coursegame` once TrackMan scored it; `v` = how many did their job, null when skipped), `v` of `of`, `src` (`tap`, `tm` or null while unscored), `tm` (id of the TrackMan session).
- `routine` (js/shot-routine.js): `current` has `steps`; `<round id>` has `ticks` `{hole: 1|0}` for the three checked holes.
- `lessons` (js/lesson-page.js): `date`, `coach`, `thought`, `said`, `drill`. Keep swing advice in line with the newest one.
