# Course Caddie enhancement roadmap

Mission: improve any golfer using analytics.

## Where the product is today

| Area | What exists | Gap against the mission |
|---|---|---|
| Ball and club data | TrackMan range sessions and course rounds, 18Birdies history, wrong-club and mishit filters, dispersion, wedge matrix, grass-day carries | TrackMan is the only launch monitor; a golfer without one gets little |
| On course | GPS and no-GPS yardage, club and aim picks, plays-like wind and temperature, game plan, shot and putt logging, voice caddie, offline mode, partner games, trips | Shot logging is manual |
| Analysis | Strokes gained (true per shot from TrackMan rounds and logged shots; estimated from 18Birdies totals), miss patterns, handicap path, round recap, Monte Carlo scoring | Explains what the ball did, not why |
| Practice | Weekly plan ranked by strokes on the table, practice mode, putting warm-up | No check that a drill changed the swing or the numbers |
| Swing | `caddie-swing` skill: six stills from a clip sent to Claude, read against TrackMan face and path, one text note with a fix and a drill | Stills, not motion; no in-app upload, no pro baseline, no cross-club view, full swing only |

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
- Side-by-side playback of golfer and pro, synced on the start of the takeaway, top and impact, with the drift moments marked on the scrubber.
- Each drift is linked to the TrackMan number it most likely affects, and the one costing the most strokes becomes the fix and drill.

### 1.4 Across the bag
- Matrix of club group by body segment showing where drift grows or shrinks through the bag.
- Flags patterns, for example "sequence matches the baseline with wedges and short irons; hips stall from 5 iron up" or "tempo quickens only with driver".
- Ranked by strokes gained, so the club group costing the most strokes is fixed first.

### 1.5 Short game and putting
- Chips, pitches and putts get their own baselines and segments (lower-body stillness, stroke length against distance, tempo, face rotation as far as video shows it).
- Tied to around-the-green strokes gained, the wedge matrix and the putting log.

### 1.6 Closing the loop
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

## Theme 3: Deeper analytics
- Putting: make rate by distance against benchmark, three-putt rate by first-putt distance, speed versus line misses.
- Short game: logged up-and-down and proximity from 30 yards and in, so around-the-green strokes gained is measured instead of being the remainder.
- Skill tests: repeatable scored tests (wedge distance control, approach combine, driving) tracked over time.
- Equipment: gapping and loft recommendations, shaft or lie flags from strike location and launch.
- Strategy audit: how often the golfer followed the caddie's pick and what ignoring it cost (the shot log already stores both).

## Theme 4: Coaching and sharing
- Coach view: a shareable read-only report with swing comparisons, TrackMan trends and the current fix.
- Lesson notes: a coach's priorities stored beside swing notes and fed into the practice plan.

## Theme 5: Platform and quality
- App updates for existing golfers: re-publishing a new version into an existing copy is not automatic today.
- Tests for the app's JavaScript analytics (strokes gained, dispersion, club picks); only three Python test files exist.
- One source for `club_check.py` instead of three copies kept in step by a test.

## Suggested order

| Phase | Scope | Why this order |
|---|---|---|
| 0 | 1.0 proof run with Astra on one club | Settles numbers versus grades, cost, and clip requirements before anything is built |
| 1 | Course Caddie MCP server (local first), 1.1 baselines and 1.2 clip intake for driver and mid iron | The new architecture piece, proven on two club groups |
| 2 | 1.3 drift timeline and side-by-side playback | The core of the feature |
| 3 | Baselines for the remaining club groups, 1.4 bag matrix | Needs phase 2 working and enough filmed swings |
| 4 | 1.5 short game and putting, 1.6 before and after | Different baselines and segments from the full swing |
| 5 | Themes 2 to 5, ordered by demand | Theme 5's update path should land before many golfers install |
