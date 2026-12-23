# Libraries for the 3D views (not edited by hand; loaded only when a 3D view opens)

- `three.min.js`: three.js r187 (MIT, see `three-LICENSE.txt`) with OrbitControls, one classic script that sets `window.THREE`. Loaded by `js/three-load.js`.
  Rebuild: `npm i three@0.187.0 esbuild`; `entry.js` = `export * from 'three'; export {OrbitControls} from 'three/addons/controls/OrbitControls.js'`;
  `npx esbuild entry.js --bundle --minify --format=iife --global-name=THREE --outfile=three.min.js`.
- `pose/`: Google MediaPipe Tasks Vision 1.5.0 (Apache 2.0), loaded by `js/swing3d-track.js` to find the golfer's body in a swing video, on the phone itself.
  `vision_bundle.mjs`, `vision_wasm_internal.js` and `.wasm` come from the npm package `@mediapipe/tasks-vision`.
  `detector.json` and `landmarks.json` hold the two weight files of Google's "Pose landmarker (full)" model as base64 text
  (`storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task`, which bundles them).
  One edit in `vision_bundle.mjs`: `flush(t,e){` starts with `this.j=[];`, which drops the library's usage log to Google instead of sending it. Make it again after an update.
- `body/golfer.json`: the person drawn in the swing view (`js/swing3d-body.js`), one skin of about 15,600 points on 34 bones, hands closed on a grip.
  Made from MakeHuman's base body, "male_casualsuit06", "shoes06" and "short02" (MakeHuman team and contributors), all CC0 1.0: no credit is required.
  Positions are 1/3000 decimetre, triangles 16 bit, four bones and weights per point, each as base64 text. `parts` = [name, first point, points, triangles].
