# Swing video analysis guide

You are analyzing a golfer's swing from **video**, against a professional baseline for the same club group and camera view. The result is how far each body segment drifts from the baseline through the whole swing.

## Before you start

1. **Say what you can see.** If you can watch the clip as video (motion, and sound if present), set `saw_video: true`. If you can only see still frames or a description, set `saw_video: false`, tell the golfer the read is limited, and lower every confidence one step. Never claim to have watched motion you did not.
2. **Get the facts**: club, camera view (`dtl` down the line: camera behind the hands on the target line; `fo` face on: camera square to the chest), right- or left-handed, and how the shot flew if known.
3. **Check the capture** and record it in `capture`:
   - whole body and club in frame from address to finish
   - camera still, at about hand height, on the target line (`dtl`) or square to the chest (`fo`)
   - frame rate: the downswing lasts about a quarter of a second, so a 30 fps clip shows it in 7 or 8 frames. Slow motion (120 or 240 fps) is needed to judge transition, downswing and impact
   - if the camera is off line or the body is cut off, set `camera_ok: false`, list the `issues`, and do not grade segments the angle cannot show
4. **Get the baseline** for this club group and view (`get_baseline`). Watch the baseline video too if you can open it; otherwise use its stored profile. With no baseline, describe the movement, leave `baseline` text empty and `drift` null, and say so in `limits`.
5. **Get the golfer's TrackMan delivery** for the club (`get_club_delivery`). These numbers are measured. Video explains them; it never overrides them.

## What to watch

Watch the swing through at full speed first for rhythm and sequence, then phase by phase.

**Phases** (use these names): `address`, `takeaway`, `backswing`, `top`, `transition`, `downswing`, `impact`, `follow_through`, `finish`.
For chips, pitches and putts use the same names: `backswing` is the backstroke, `downswing` the forward stroke.
A clip of several putts from one spot is not a drift analysis: use **Putting: how repeatable the stroke is** below.
For a wedge swung less than full, set `swing` to `partial` or `chip` in the result so it is compared with a partial-wedge baseline.

**Segments** (use these names):

| Segment | Watch for | Best view |
|---|---|---|
| `head` | Movement up, down, toward or away from the target; when it moves | both |
| `spine` | Forward bend and side tilt at address; whether they are kept, lost (early extension) or added | `dtl` for forward bend, `fo` for side tilt |
| `shoulders` | Amount and timing of turn; whether they open early in the downswing | both |
| `lead_arm` | Height and bend at the top; connection to the chest through impact | both |
| `trail_arm` | Elbow position at the top and in the downswing (tucked or flying) | `dtl` |
| `wrists` | Hinge timing; lead wrist flat, cupped or bowed at the top; release timing | `fo` |
| `hips` | Turn, sway away from the target, slide toward it, thrust toward the ball; when they start the downswing | both |
| `knees` | Flex kept or lost; trail knee straightening; lead knee posting | both |
| `feet_pressure` | Pressure shift trail then lead, and when; heels lifting | `fo` |
| `club_shaft` | Plane in the backswing and downswing against the address line; across the line or laid off at the top; shaft lean at impact | `dtl` for plane, `fo` for lean |
| `club_face` | Only what is visible: toe up or shut in the takeaway, face to sky or to the wall at the top | `dtl` |

**Tempo**: time the backswing (first movement to top) and downswing (top to impact) in real seconds, correcting for slow motion. Report both and the ratio.

**Sequence**: the order in which hips, torso, arms and club start the downswing.

## Grading drift

For every segment and phase where there is something to say, write one entry: what the golfer does (`observed`), what the baseline does (`baseline`), and a drift grade.

| `drift` | Meaning |
|---|---|
| 0 | Matches the baseline within what the video can show |
| 1 | Slight: visible when compared directly, unlikely to matter alone |
| 2 | Clear: visible at full speed, likely to affect contact or ball flight |
| 3 | Large: a different movement from the baseline |

- `direction`: which way the golfer differs, in plain words ("earlier", "more toward the ball", "steeper").
- `t`: real-time seconds from first movement, when you can place it.
- `confidence`: `high` (clear in the video and backed by the TrackMan pattern), `medium` (clear in the video only), `low` (camera, frame rate or occlusion limits it).
- `tm_link`: the TrackMan number this most likely affects, one of `faceAngle`, `clubPath`, `faceToPath`, `attackAngle`, `dynamicLoft`, `lowPoint`, `impactOffset`, `impactHeight`, `clubSpeed`, `smash`.
- `value` and `unit` are optional. Give a number only for things video can time or count reliably (seconds, tempo ratio, frames). Do not give degrees of face, path or attack from video; those come from TrackMan.

Rules:
- Cover every phase at least once. An entry with `drift: 0` is useful: it shows where the swing matches.
- The first clear drift in time usually causes the later ones. Say which segment leaves the baseline first.
- A drift that the TrackMan pattern backs (many shots) is solid. One that only this clip shows is worth watching, not a fault: `confidence` `medium` or `low`.
- Body build and flexibility differ from the professional's. Grade the movement pattern and its timing, not range of motion a golfer's body cannot reach; note this in `limits` when it applies.
- Mirror everything for a left-handed golfer and set `handed: "left"`.

## What to give the golfer

- `summary`: one or two sentences, the main drift and what it does to the ball.
- `priority`: the one segment and phase to fix first: the drift that costs the most, favouring the earliest cause and the one tied to the golfer's biggest miss.
- `fix`: one sentence. `drill`: a name, how to do it, and a goal that can be checked (on TrackMan when a number is linked).
- `limits`: what this clip could not show.

Then save the analysis (`save_swing_analysis`) and answer in this order: TrackMan delivery for the club, where the swing matches the baseline, where it first leaves it and what follows, the one fix and drill, what to film next (other view, slow motion, another club group).

## Putting: how repeatable the stroke is

Putting is measured against the golfer's own stroke, not a professional's. A stroke that repeats matters more than one that looks like a tour player's, so there is no baseline, no drift and no TrackMan delivery here. The result is how much each piece of the stroke changes from one putt to the next.

### The clip

- One clip of about 10 putts from the same spot and the same distance, same hole. Fewer than 5 cannot be graded.
- `fo` (face on, camera square to the chest) shows timing, stroke length, head and lower body. `dtl` (down the line, camera behind the ball on the target line) shows the face at address and the head moving toward or away from the ball. One clip is one view; a second clip from the other view is a second analysis.
- Camera still, putter head and ball in frame for the whole stroke, head and feet in frame. If the putter head leaves the frame or the camera moves between putts, set `camera_ok: false` and list the `issues`.
- `capture.fps` is frames captured per real second (120 or 240 for slow motion, 30 or 60 otherwise). The forward stroke lasts about 0.3 seconds: at 30 fps that is 9 frames, so one frame is a tenth of it. Ask for 60 fps or more. Give `fps` whenever you know it; the spread is corrected for what the frame rate can resolve.
- Which distance to film: the one that costs strokes on the course (the putting log and putts per round), otherwise 6 to 8 feet.
- **Ask the golfer** how many went in and where each miss finished (short or long, left or right). Report the outcome as the golfer gives it; set `outcome.source` to `video` only when the ball and the hole are both in frame and you saw every putt finish.
- `saw_video` works as for a full swing. From stills alone, stroke times cannot be measured: say so and do not save timings you did not measure.

### What to record for every stroke

Watch the whole clip once at full speed for rhythm, then go through it putt by putt. Number the putts in the order they are hit (`n` from 1) and record the same things for each one:

| Field | What | How |
|---|---|---|
| `back_s` | Backstroke time, real seconds | First movement of the putter head away from the ball to the moment it stops at the end of the backstroke. Correct for slow motion |
| `forward_s` | Forward-stroke time, real seconds | End of the backstroke to impact |
| `back_len` | Backstroke length | Distance the putter head travels back from the ball, in `length_unit`: `putter_heads` (the head is the ruler, and needs no scale), `in` or `cm`. Leave out from `dtl` |
| `head` | Head movement before the ball has left | `0` still, `1` slight, `2` clear |
| `lower_body` | Hips and knees before the ball has left | `0` still, `1` slight, `2` clear |
| `face_address` | Face against the target line at address | `square`, `open`, `closed`, or `unclear` |
| `face_impact` | Face through impact | `square`, `open`, `closed`, or `unclear` |
| `result` | `made` or `missed`, as the golfer reports | With `miss`: where it finished ("short left", "2 feet past, right") |
| `note` | Anything specific to this stroke | "Decelerates", "looks up early" |

- Use the same start and end events for every stroke. A consistent rule matters more than an exact one, because the result is the spread, not the value.
- Video shows the face only roughly. Say `unclear` when you cannot tell; from `fo` the face is usually `unclear`. Never give degrees of face or path.
- Leave a field out for a stroke you could not see (hidden by the body, out of frame); that includes a time when the start or the impact is hidden. A measure is graded when at least 5 strokes have it.
- When the golfer gives only a total ("7 of 10"), leave `result` off the strokes and set `outcome.made`.

### How the spread is graded

You record the strokes; `save_swing_analysis` works out the spread for each measure and grades it, so the same strokes always get the same grade. It returns this as `repeatability`.

| Grade | `spread` | Times and length | Head and lower body | Face |
|---|---|---|---|---|
| 0 | `repeats` | Spread up to 6% of the average (8% for ratio and length) | Same on every stroke | Same reading on every stroke |
| 1 | `varies slightly` | Up to 12% (16%) | One step apart | Same on 8 of 10 or more |
| 2 | `varies clearly` | Above that | Still on some, clear on others | Less than 8 of 10 |

- Spread is the standard deviation as a percent of the average (`cv_pct`). For times it is reduced by what the frame rate cannot resolve (`frame_pct`).
- `typical` for head and lower body is the usual amount. A head that moves the same on every stroke repeats; say so, and mention the movement in the summary if it is `2`.
- `least_repeatable` is the measure with the worst grade. When several share it, choose the one that fits the misses and put it in `priority.measure`.
- These limits are starting values. If the grades of the same clip change when you analyze it again, say the reading is not steady yet instead of coaching from it.

### What to give the golfer

- `summary`: one or two sentences: what repeats, what does not, and how the misses line up with it (for example the slow forward strokes are the short misses).
- `priority`: `measure` (the least repeatable piece) and `why`.
- `fix`: one sentence. `drill`: one drill for that piece, with `name`, `how`, and a `goal` that the next clip can check: the spread grade to reach for that measure and the number made from this distance.
- When every measure repeats, there is nothing to fix in the stroke: say so, and point at read and speed instead. `priority` and `drill` can be left out.
- `limits`: what this clip could not show (one view, low frame rate, face unclear).

Save it with `save_swing_analysis` (the `strokes` list marks it as a putting analysis; see `putting_example`). The reply carries:
- `repeatability`: the graded spread per measure, and the make rate.
- `compared_with`: the last clip before this one from the same distance (within a foot) and view, the same day included: each measure `narrower`, `wider` or `same`, and the make rate before and after. After a drill the spread should narrow and the make rate rise.
- `same_clip`: when this clip (same `source`) was analyzed before: whether both reads counted the same number of putts, whether the grades agree and how far apart the stroke times were. Analyze a golfer's first clip twice. If the grades disagree, tell the golfer the timing is not steady in this session and rely on what can be counted (head, lower body, outcome).

Answer in this order: putts made, what repeats, the least repeatable piece and how it shows in the misses, the drill and its goal, the change since the last clip from this distance, what to film next (the other view, a higher frame rate, the same distance again after the drill).

`list_swing_analyses` returns earlier putting analyses under `putting` (filter with `distance_ft`).

## Analyzing a professional baseline video

Same method, without drift: for each segment and phase describe the `movement`, time the tempo and give the sequence, then store it with `add_baseline`. Record who it is, the club, the view, where the video came from and what rights there are to use it.
