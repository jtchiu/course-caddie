# Course Caddie enhancement roadmap

Mission: an AI tool that improves a golfer's whole game and lowers their score, using analytics.

Two data sources carry most of it: real rounds (18Birdies and logged shots) say where strokes are lost, and TrackMan and video say why.

## Where the product is today

| Area | What exists | Gap against the mission |
|---|---|---|
| Ball and club data | TrackMan range sessions and course rounds, 18Birdies history, wrong-club and mishit filters, dispersion, wedge matrix, grass-day carries | TrackMan is the only launch monitor; a golfer without one gets little |
| On course | GPS and no-GPS yardage, club and aim picks, plays-like wind and temperature, game plan, shot and putt logging, voice caddie, offline mode, partner games, trips | Shot logging is manual |
| Analysis | Strokes gained (true per shot from TrackMan rounds and logged shots; estimated from 18Birdies totals), miss patterns, handicap path, round recap, Monte Carlo scoring | Explains what the ball did, not why |
| Practice | Weekly plan ranked by strokes on the table, practice mode, putting warm-up | No check that a drill changed the swing or the numbers |
| Swing | `caddie-swing` skill: six stills from a clip sent to Claude, read against TrackMan face and path, one text note with a fix and a drill. Since plugin 0.7.26: a whole-video analysis guide and a local MCP server (`plugins/course-caddie/mcp`) | The guide and server have not been run on a real clip; no baselines loaded; the app does not show saved analyses; full swing only |
| Putting | Putting log, putting warm-up, green notes | Counts putts, does not look at the stroke or say which distances cost strokes |

The swing row is the thinnest part of the product and the one that answers "why", so it leads the roadmap.

## Theme 1: Swing video analysis for every club

Approach: whole-video analysis with GPT-6.3 Astra, which reads motion and sound in video directly. The golfer's swing is compared with baseline videos of professionals hitting the same club, and the output is how far each body part drifts from the baseline through the entire swing. This replaces the `caddie-swing` skill, which cuts a clip into six stills.

TrackMan still measures impact (face, path, attack, strike). Video explains the movement that produces those numbers and never overrides a measured one.

### 1.0 Proof run (before building anything)
- Take one pro baseline clip and three of your own swings with the same club and view, and analyze them in a ChatGPT session with Astra using a draft analysis guide and output schema. No server is needed for this step.
- Check three things: does it describe movement that stills miss, does it give the same drift when the same clip is run several times, and do its findings agree with the TrackMan pattern for that club.
- Record cost and time per swing, and what frame rate and clip length it needs to see the downswing (about a quarter of a second in real time).
- Result decides whether Astra alone gives drift as numbers, or whether drift is reported in graded steps (matches, slight, clear, large) per body part and phase.

### 1.1 Baseline library of professional swings
- One or more pro videos per club group and camera view: driver, fairway woods and hybrids, long irons, mid irons, short irons, full wedges, partial wedges and chips, putter; down the line and face on.
- Each baseline is analyzed once and stored as a biomechanics profile: a timeline for each body segment (head, spine, shoulders, lead and trail arm, wrists, hips, knees, feet and pressure shift, club shaft) across the phases of the swing, plus tempo and sequence (what starts the downswing, in what order segments fire).
- Admin flow for you to add, tag and replace baselines; several pros per club group so the baseline is a range, not one swing.

### 1.2 Golfer video upload, tagged by club
- The golfer attaches a clip in a chat session connected to the Course Caddie MCP server and names the club and view; optional link to the TrackMan session or shot.
- Capture guidance up front (tripod at hand height, on the target line or square to the chest, slow motion), and a check that rejects clips where the camera is off line or the body is cut off, since those make drift meaningless.
- Coverage grid: club group by view, showing what is filmed, how old it is and what to film next.

### 1.3 Drift analysis against the baseline
- Astra analyzes the golfer's full clip against the matching baseline video and profile, with the golfer's TrackMan delivery numbers for that club as context.
- Output is structured: for each body segment and each phase, the movement seen, the baseline movement, the size and direction of drift, the time it happens, and a confidence.
- Shown as a drift timeline: body segments down the side, the swing left to right, colour by drift, so the golfer sees where in the motion they leave the baseline and which segment goes first.
  Built in the app (`js/swing-drift.js`): the golfer adds the `.json` files from `~/.course-caddie/analyses`; see `plugins/course-caddie/mcp/README.md`.
- Not built yet: side-by-side playback of golfer and pro, synced on the start of the takeaway, top and impact, with the drift moments marked on the scrubber.
- Each drift is linked to the TrackMan number it most likely affects, and the one costing the most strokes becomes the fix and drill.

### 1.4 Across the bag
- Matrix of club group by body segment showing where drift grows or shrinks through the bag.
- Flags patterns, for example "sequence matches the baseline with wedges and short irons; hips stall from 5 iron up" or "tempo quickens only with driver".
- Ranked by strokes gained, so the club group costing the most strokes is fixed first.

### 1.5 Short game
- Chips and pitches get their own baselines and segments (lower-body stillness, swing length against distance, tempo, low point).
- Tied to around-the-green strokes gained and the wedge matrix.

### 1.6 Putting stroke: repeatability
Putting is measured against the golfer's own stroke, not a professional's: a stroke that repeats matters more than one that looks like a tour player's.

- The golfer films one clip of about 10 putts from the same spot and distance (face on, and down the line if possible), and says how many went in and where the misses finished.
- The model watches every stroke and reports, per stroke: backstroke and forward-stroke time and their ratio, stroke length, head and lower-body movement, and what video shows of the face at address and through impact.
- The result is the spread across the strokes for each of those, graded (repeats, varies slightly, varies clearly), with the least repeatable piece named. Whether the model's timing is steady enough across runs of the same clip is checked first, as in 1.0.
- Distances to film come from real rounds: the putting log and 18Birdies putts per round show which lengths cost strokes (see 3.3).
- One drill for the least repeatable piece, then re-film: the spread should narrow, and the make rate from that distance should rise.
- Needs: a `putter` section in the analysis guide for multi-stroke clips, a per-stroke result shape in `save_swing_analysis`, and a putting view in the app.

### 1.7 Closing the loop
- Every fix has a baseline: the drift it targets and the TrackMan number behind it.
- Re-film after the drill weeks: drift timeline before and after, with the TrackMan and strokes-gained change.
- Feeds the weekly practice plan; a drill is retired when the drift and the number both hold.

### Architecture: a Course Caddie MCP server

The model that watches the video is the one in the chat session the golfer is already using (GPT-6.3 Astra in ChatGPT, or another client such as Devin Desktop). Course Caddie does not call a model itself, so there is no API key and no per-clip bill. The Course Caddie MCP server is what any of those sessions connects to.

What the server gives the session:

| Tool | Does |
|---|---|
| `get_analysis_guide` | The analysis method and output schema: body segments, swing phases, how to grade drift, camera checks, what video cannot measure |
| `list_baselines` / `get_baseline` | Pro baselines for a club group and view: the stored biomechanics profile and the video (or a link to it) |
| `get_club_delivery` | The golfer's TrackMan numbers for that club (face, path, attack, strike, miss pattern), after the wrong-club and mishit filters |
| `save_swing_analysis` | Validates the drift result against the schema and stores it for that golfer, club and view |
| `list_swing_analyses` | Earlier analyses, for before and after and for the across-the-bag matrix |
| `add_baseline` | Admin: store a new pro baseline profile after the session has analyzed a pro video |

Flow in a session: the golfer attaches a swing clip and names the club; the model calls the guide, baseline and delivery tools, watches the clip against the baseline, and saves the result. The app shows the saved drift timeline.

Consequences to plan for:
- **The model is whatever the client runs.** Results from a client whose model cannot read video will be weaker. The guide tool should have the session state whether it can watch video, and the saved analysis should record which model produced it.
- **Video goes to the model through the chat client, not through the server.** The server handles text and baseline media. Whether a given client passes an attached video to its model, and can show a baseline video returned by a tool, has to be tested per client.
- **ChatGPT needs a server it can reach over the internet.** Desktop clients (Devin Desktop, Claude Code) can run an MCP server locally from the repo; ChatGPT connectors need a remote one. That is a small always-on endpoint, though it holds no API key and calls no model.
- **Where golfer data lives.** Today each golfer's data sits in their private Claude artifact storage, reached through the Claude Artifacts connector. A Course Caddie MCP server used from ChatGPT cannot read that storage unless it is given a route to it. Either the server gets its own store that the app syncs with, or swing analyses are saved there and imported into the app.
- `caddie-swing` is retired; its TrackMan delivery script and club check move behind `get_club_delivery`.

### Decisions needed

| Decision | Options | Note |
|---|---|---|
| Where golfer data lives for the MCP server | Server-side store synced with the app, or keep artifact storage and import analyses | The main design choice; it also decides the privacy statement in the README. |
| Local or remote server first | Local (desktop clients only) or remote (ChatGPT too) | Local is enough for the proof run in Devin Desktop; ChatGPT needs remote. |
| Baseline video storage | Videos served by the MCP server, or profiles only | Side-by-side playback and letting the model re-watch the pro need the videos. |
| Source of pro baseline videos | Licensed footage, self-filmed model golfers, or clips you have rights to | Tour broadcast footage is fine for private testing, not for shipping to other golfers. |
| Drift as numbers or grades | Degrees and inches, or graded steps | Decided by the proof run. |

## Theme 2: Any golfer, not only TrackMan golfers
- Import from other launch monitors (Garmin, Foresight, Rapsodo, FlightScope, Full Swing) into the same session format.
- Import shot-level rounds from Arccos or Shot Scope, so strokes gained is true per shot without manual logging.
- A no-launch-monitor path: bag built from on-course shots and grass days alone, with video as the swing input.
- Left-handed support checked end to end (maps, miss sides, swing references).

## Theme 3: Scoring analytics from real rounds and TrackMan

These need no video. They join what happened in rounds (18Birdies, logged shots, TrackMan course rounds) to what the range data says the golfer can do. 18Birdies gives totals per hole, not every shot, so 3.1 and 3.2 are estimates until shots are logged or imported from a shot tracker (theme 2).

### 3.1 Range versus course gap
- For each club, compare TrackMan range carry and dispersion with what the club does in rounds (TrackMan course rounds, grass days, logged shots).
- A club that is tight on the range and loose on the course points to club choice, aim or pressure, not the swing; a club that is loose in both goes to video.
- Feeds club picks: where the course number is reliably shorter, the caddie uses it.

### 3.2 Where strokes go, by hole type
- From 18Birdies history: score against par by par, hole length, dogleg direction and hazards on the miss side, per course and overall.
- Each leak is matched to the club and miss pattern TrackMan shows for the shot that hole asks for ("long par 4s cost 0.6 a hole; the approach is a 5 iron, which misses short right").
- Blow-up holes (double bogey or worse) counted separately: how many a round and on what hole type.

### 3.3 Putting and short game numbers
- Make rate by distance against a benchmark for the golfer's handicap, three-putt rate by first-putt length, misses split into speed and line.
- Up-and-down rate and proximity from 30 yards and in, so around-the-green strokes gained is measured instead of being the remainder.
- Picks the distances for the putting stroke video (1.6).

### 3.4 Strategy audit
- How often the golfer followed the caddie's club and aim pick, and what ignoring it cost (the shot log already stores both).
- Lay-up versus go decisions on par 5s and short par 4s scored against the Monte Carlo expectation.

### 3.5 Pre-round plan from the golfer's own history
- For the course about to be played: the holes that have cost the most, the usual mistake on each, and the club and target that fix it.
- On a course not played before: the same from hole types (3.2).

### 3.6 Skill tests
- Repeatable scored tests (wedge distance control, approach combine, driving, putting ladder) tracked over time, so practice shows a trend.

### 3.7 Every fix carries a number
- Each drill in the practice plan names the round or TrackMan number it should move and the target.
- The plan drops a drill when the number holds over several rounds, and flags one that has had weeks of work and no change.

### 3.8 Equipment
- Gapping and loft recommendations, shaft or lie flags from strike location and launch.

## Theme 4: Coaching and sharing
- Coach view: a shareable read-only report with swing comparisons, TrackMan trends and the current fix.
- Lesson notes: a coach's priorities stored beside swing notes and fed into the practice plan.

## Theme 5: Platform and quality
- App updates for existing golfers: re-publishing a new version into an existing copy is not automatic today.
- Tests for the app's JavaScript analytics (strokes gained, dispersion, club picks); only three Python test files exist.
- One source for `club_check.py` instead of three copies kept in step by a test.

## Suggested order

| Phase | Scope | Status and why this order |
|---|---|---|
| 0 | 1.0 proof run on one club | Guide and output schema are written; waiting on one pro clip and three golfer clips. Settles numbers versus grades and clip requirements |
| 1 | Course Caddie MCP server (local first), 1.1 baselines and 1.2 clip intake for driver and mid iron | Local server is built (plugin 0.7.26); baselines not loaded, not yet run from a real client |
| 2 | 3.1 range versus course gap, 3.2 strokes by hole type, 3.3 putting numbers | Uses data already in the app, needs no clips, and says which clubs and putt distances to film |
| 3 | 1.3 drift timeline in the app and side-by-side playback | The core of the swing feature; needs phase 0 results |
| 4 | 1.6 putting stroke repeatability | Different result shape from the full swing; 3.3 picks the distances |
| 5 | Baselines for the remaining club groups, 1.4 bag matrix, 1.5 short game | Needs phase 3 working and enough filmed swings |
| 6 | 1.7 and 3.7 closing the loop, 3.4 strategy audit, 3.5 pre-round plan | Needs fixes and numbers from the earlier phases |
| 7 | 3.6, 3.8 and themes 2, 4 and 5, ordered by demand | Theme 5's update path should land before many golfers install |
