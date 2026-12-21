---
name: caddie-ask
description: Answer a golfer's questions from their own Course Caddie data - which club and where to aim for a yardage, wind, lie or elevation, their carry distances and gaps, miss patterns, and where they lose strokes. Use for any golf club-choice, dispersion, yardage or strokes-gained question once they use Course Caddie.
---

# Ask the caddie

Answers come from the golfer's **own** shots and rounds in their Course Caddie copy, never from anyone else's.

## Get the data

1. `list_artifacts` `query: "Course Caddie"`, entry marked `mine` (none: offer `caddie-setup`). `db_whoami` on it gives `<id>`.
2. Pull only what the question needs and save each as a JSON list of documents in a working folder:
   - shots: `db_list` `data/users/<id>/lists/sessions` (page through `nextCursor`) -> `sessions.json`
   - switched-off sessions: `db_get` `data/users/<id>/prefs` -> `prefs.json` (its `off` map lists session ids the golfer excluded)
   - handicap and goal: `db_get` `data/users/<id>/profile` (`handicap.official`, `handicap.trackman`, `handicap.use`, `goal.target`, `goal.by`, `homeCourse`). Real-round index (official, else the 18Birdies estimate) drives score predictions; the TrackMan handicap is simulator potential.
   - on-course carries they entered: `db_get` `data/users/<id>/oncourse` -> `oncourse.json` (may not exist)
   - grass-day carries they logged: `db_list` `data/users/<id>/lists/grass` -> `grass.json` (may be empty; range-ball factor is the app's own setting, pass it as `--range-balls 5` if they told you)
   - 18Birdies rounds: `db_list` `data/users/<id>/lists/rounds18b` -> `rounds.json`
   - green-reading notes: `db_list` `data/users/<id>/lists/greens` (one doc per course+hole: `{course, courseName, hole, reads:[{date, slope btf/ftb/ltr/rtl/flat, speed 1-4, grain tof/tob/tor/tol/none, zone, text}]}`; directions are relative to walking onto the green from the approach)
   - hole fixes by GPS: `db_list` `data/users/<id>/lists/geofix` (one doc per course id: `{id, course, holes:{n:{tee:{lat, lon, acc, n, ts, date, tee}, green:{...}}}}`; a `{cleared, ts}` entry means put back to the original map). The app moves that hole's tee or green centre to the fix and turns the rest of the hole with it.
   - partner games: `db_list` `data/users/<id>/lists/partygames` (one doc per live round: `{id, date, course, players:[{n, ix, me}], skins:{on, amt}, nassau:{on, amt, mate}, sc:{name:{hole:strokes}}, me:{hole:strokes}, holes:[{n, par, si}], rate:{slope, rating, tee}}`; partners' scores, never part of the golfer's own stats)
   - shots logged on the course (finish, miss tags): `db_list` `data/users/<id>/lists/shots` -> `shots.json`, and putts `db_list` `data/users/<id>/lists/putts` -> `putts.json`; pre-round putting warm-ups: `db_list` `data/users/<id>/lists/puttwarm` (one doc per date)
<<<<<<< HEAD
   - swing notes from videos (`caddie-swing`): `db_list` `data/users/<id>/lists/swing` (`{date, club, view, summary, tm, strengths[], findings[], thoughts[], fix, drill, drills[]}`). For "what should I work on?": take the newest note of each club, give one or two of its `thoughts` (`{say, pos, why}`) and two or three `drills`, the ones shared by several clubs first, and check them against the TrackMan numbers. The app shows the same list under My game > Practice > "Work on this", and `lists/caddie/current` holds it as `swing`
=======
   - swing notes from videos (`caddie-swing`): `db_list` `data/users/<id>/lists/swing` (`{date, club, view, summary, tm, strengths[], findings[], fix, drill, drills[]}`)
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
   - course holes and yardages: `read_file` `data/courses.json` on the slug, plus their own courses in `db_list` `data/users/<id>/lists/courses`
3. Run `python3 -I scripts/caddie.py ...` from this skill's folder:
   - `bag --sessions sessions.json --prefs prefs.json [--oncourse oncourse.json] [--grass grass.json] [--days 90]`: carry, total, p10-p90, side bias and spread, % more than 10 yds left/right, gaps
   - `club 152 --sessions sessions.json [--oncourse oncourse.json] [--grass grass.json] [--lie fairway|tee|rough|bunker|trees] [--wind 12 --wind-from into|help|left|right] [--elev -10] [--temp 55] [--green-depth 30 --green-width 22]`: ranks clubs by how often their real shots finish on the green, with aim offset
   - `game --rounds rounds.json [--last 20] [--hcp 15]`: strokes gained per 18 against a handicap benchmark, fairway and green miss directions
   - Every command takes `--recent strong|normal|mild|off` (default `normal`, as in the app): recent shots and rounds count more (half-life 60 days for range shots, 90 days for rounds; a club with few recent shots leans on older ones). Use `off` only when they ask for a plain all-time average, and say which you used.
   - `shots --shots shots.json [--putts putts.json] [--base tour|amateur]`: true strokes gained per logged shot by round (tee, approach, short game, putting), the costliest shots, and miss tags (fat, thin, pull, slice...) by club group

Like the app, `bag` and `club` run the club check first (`scripts/club_check.py`, a port of the app's `js/club-check.js`): a shot whose launch angle, spin per mph and ball speed fit another club far better than its tag is left out, because TrackMan keeps the last club picked. Then the mishit filter runs. `bag` says how many it left out per club; mention it when it is more than a couple.

## Answering

- Lead with the call: club, aim ("10 yds left of the flag"), and one reason from their numbers ("your 7 iron finishes on a 28-yd-deep green 58% of the time from here; 8 iron comes up short 70%").
- Say how many shots it is based on, and flag thin data (under ~10 good shots for a club) or mat-only data (mat totals overstate roll for irons and wedges). With no grass or on-course numbers, suggest logging a few grass carries in My bag (Grass-day distances).
- `--wind-from left` means the wind blows from the left (pushes the ball right). Wind, temperature and elevation are rules of thumb: into costs ~1%/mph, helping adds ~0.5%/mph, 3 ft of elevation is ~1 yd, ~1% per 10°F from 70°F.
- For a specific hole, give the full plan on the app's Play tab (it runs the full optimizer with hazards, the golfer's scoring curve and the game-plan card). The script here is the quick chat version.
- No sessions yet? Say so and offer `caddie-import`, or the app's built-in sample golfer to try it out.
- For "what's my miss" or "why did that round cost me", prefer logged shots (`shots`) over 18Birdies totals: they say which shot and which miss. Name the miss and one fix, and say how many tagged shots it rests on.
- Never mention or use any other golfer's data.
