---
name: caddie-swing
description: Look at a golfer's swing video - pull address, top, impact and finish as still frames, read them against the golfer's own TrackMan club data (face, path, attack angle, strike), and save a swing note with one fix and one drill to their Course Caddie. Use when someone sends a swing clip or swing screenshots, or asks what is causing a miss in their swing.
---

# Swing video check

Claude cannot watch video. It reads **still frames**. This skill pulls the key positions out of a clip, looks at them, and checks what it sees against what TrackMan measured. Say this to the golfer once, plainly, before the findings.

The golfer can also do this inside their app: **My game > Practice > Swing notes > Add a swing** stores the clip and Claude critiques it there. Use this skill when they send the clip in a chat, or want a closer look.

## 1. Get the clip and the camera angle

- Best: one swing, phone on a tripod at hand height, 120 or 240 fps slow motion, the whole body and club in frame, a second still before and after the swing.
- **Down the line**: camera behind the hands, pointing at the target. Shows plane, path, club at the top, early extension.
- **Face on**: camera facing the golfer's chest. Shows ball position, weight shift, head, shaft lean at impact, lead wrist.
- Ask which club and which view if you cannot tell. Ask how that swing flew (start line and curve), or the TrackMan numbers for that exact shot if they have them.
- In claude.ai chat uploads are usually under `/mnt/user-data/uploads/`. Screenshots (address, top, impact, finish) work too: skip step 2.

## 2. Pull the frames

```
python3 -I scripts/swing_frames.py CLIP.mov --out frames
```

Needs `ffmpeg` (present in Claude's code sandbox and Claude Code on most machines). It finds impact from the sound of the strike when there is one, else from the peak of motion, and writes:

- `positions.jpg`: address, takeaway, top, downswing, impact, finish with times
- `overview.jpg`: 16 evenly spaced frames, to check the labels
- `impact_strip.jpg`: 8 frames around impact (pick the true impact frame from this)
- one JPEG per position and `positions.json` (times, method, warnings)

**Look at `overview.jpg` first.** If a label is wrong (waggle taken for the swing, two swings in one clip), re-run with `--at address=1.2,top=2.05,impact=2.31,finish=3.4` or `--start/--end`. Pass on every warning in `positions.json`, for example 30 fps blur.

## 3. Get their TrackMan delivery for that club

Find their app (`list_artifacts` `query: "Course Caddie"`, entry `mine`; `db_whoami` for `<id>`), `db_list` `data/users/<id>/lists/sessions` (page through `nextCursor`) into `sessions.json`, `db_get` `data/users/<id>/prefs` into `prefs.json`, then:

```
python3 -I scripts/swing_tm.py --sessions sessions.json --prefs prefs.json --club "7Iron"
```

It leaves out shots that the app's club check says were hit with another club (TrackMan still on the last club picked), then mishits, and says how many of each. It prints face, path, face-to-path, attack angle, low point, strike location, shot shapes, what the wide misses have in common, and `look_for` cues that link each number to a position you can see. No TrackMan data: work from the frames and the ball flight they describe, and say so.

## 4. Read the frames

Use `reference/positions.md` for what each view can show. Rules:

- **Lead with the TrackMan numbers, then use frames to explain them.** The numbers say *what* happens at impact (face 2.8° open, path 0.7° left). The frames suggest *why* (cupped lead wrist at the top, weak grip). Never contradict a measured number from a picture.
- Only call what a 2D frame can show: posture, ball position, grip as far as visible, lead wrist at the top, club position relative to the plane line, head and hip movement, shaft lean at impact, balance at the finish. Draw the reference lines in words ("the shaft at address runs from the ball through the belt buckle").
- Frames **cannot** measure face angle, club path, attack angle, speed, or strike location to useful accuracy. Do not give degrees from a photo. Camera height and angle change what lines look like: if the camera is not at hand height on the target line (down the line) or square to the chest (face on), say how that limits the read.
- One swing is one sample. A finding that the TrackMan pattern backs (dozens of shots) is solid; one that only this clip shows is "worth watching", not a fault.
- Say what is good and worth keeping, two to four things to improve, **one** thing to work on first, and two or three drills tied to the miss that costs them the most (check their `caddie-ask` strokes-gained read if available). Each drill needs a goal they can count.

## 5. Save the note to their app

Write one document with `db_write` op `set` at `data/users/<id>/lists/swing/<YYYY-MM-DD>-<club>-<view>` (lower case, hyphens):

```json
{"date":"2026-12-10","club":"Driver","view":"dtl","source":"clip name or 'screenshots'",
 "summary":"Right miss comes from an open face, not the path.",
 "tm":{"shots":19,"face":-0.5,"path":-0.7,"f2p":0.2,"attack":3.2,"miss":"63% >10 yds right: face +2.8, path -0.7"},
 "findings":[{"pos":"top","t":2.05,"cue":"Flat lead wrist","text":"Lead wrist cupped, face pointing behind you","better":"Feel the back of the lead hand face the sky.","conf":"likely",
              "box":[0.30,0.10,0.70,0.95],"marks":[{"k":"ring","p":[0.42,0.14,0.49,0.21]},{"k":"line","p":[0.40,0.20,0.50,0.15],"want":true}]},
             {"pos":"impact","text":"Hands level with the ball, little shaft lean","conf":"watch"}],
 "strengths":[{"pos":"impact","t":2.31,"text":"Head stays behind the ball."}],
<<<<<<< HEAD
 "thoughts":[{"say":"Flat wrist at the top","pos":"top","why":"The face gets back to square earlier."}],
=======
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
 "fix":"Flatter lead wrist at the top so the face is square earlier.",
 "drill":{"name":"Lead-wrist pause drill","how":"Ten slow swings stopping at the top: check the lead wrist is flat, then hit 10 balls at 70%. On TrackMan, aim for face angle within 2° of path.","goal":"Face within 2° of path on 7 of 10"},
 "drills":[{"name":"...","how":"...","goal":"...","for":"the finding it fixes"}],
 "next":"what to film next",
 "media":[{"id":"<opaque_id from upload_asset>","type":"video","name":"clip.mp4"}],
 "limits":"30 fps clip, camera a little high; face and path from TrackMan, not the video.",
 "ts":1765390000000}
```

`view`: `dtl` (down the line) or `fo` (face on). `conf`: `likely` (TrackMan backs it) or `watch` (this clip only). `drill` is the first of `drills` (older readers use it). A finding can also have `t` (seconds into the video: the app makes it a link to that moment) and `better` (what to do instead).

<<<<<<< HEAD
**Swing thoughts.** `thoughts`: one or two, at most 6 words each, a feel they can say to themselves while swinging, not a result ("Chest stops, arms stop", not "hit it straight"). Use the same words for the same thing across clubs: the app merges them into "Work on this" at the top of Practice and into the brief that Claude chats read.

**On the video.** With `media`, each finding with `t` and a `cue` (what to do, at most 6 words) becomes a stop: the video freezes there, zooms to `box` and draws `marks`. All coordinates are fractions of the whole frame, `[x0,y0,x1,y1]` from the top left.
- `box`: close around the golfer in the camera angle that shows it.
- `marks`: 1 to 3 of `{k: "line"|"arrow"|"ring", p, want}`. `want: true` = where it should be (dashed green); without it = how it is now (red). A ring fills its box.
- Pull the exact frame at `t` (`ffmpeg -i clip.mp4 -vf "select=eq(n\,N)" -frames:v 1 f.png`, `t` = (N + 0.4) / fps so the player lands on that frame), crop it large, read the positions off it, then draw the marks on it and look before saving. For a goal taken from an earlier frame (hands when the chest stopped, head height at address), correct for camera movement using something fixed in the picture.
- Clubface, or anything blurred or hidden: give the `cue` and no marks.

=======
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
**The video.** Add `media` only when the golfer wants the clip in their app and `read_declaration` shows `assets`: upload it with `upload_asset` (MP4 or WebM, 32 MB at most) and store the `opaque_id`. If the app is shared (`read` is not `owner`), first tell them that someone with a file's direct link who can open the app could see it, and wait for their yes. When a note already has `media`, keep it. Never store the golfer's name. The note shows on the app's **My game** tab under "Swing notes", next to the practice plan, where the golfer ticks off the drill each week.

## Answering

Order: what TrackMan says the club does at impact, what the frames show that could cause it, the one fix and drill, what to film next to confirm (other view, slow motion, same club). Attach `positions.jpg` so they can see what you looked at. Keep it under ~200 words plus the image.
