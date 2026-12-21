# PopOff! Webcam Studio

A static, gesture-controlled camera studio with a webcam window over a map, and three independent live effects modes. The desktop, map, camera and accessories use original vector and canvas artwork inspired by the supplied contact sheet. No reference video is bundled.

## Run

Use a current Node.js LTS release with npm. This project was built with Node 24 on Windows.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. On Windows, use npm.cmd if PowerShell blocks npm.ps1. Select **Enable Camera** and choose **Allow**. If you denied permission, use your browser's site controls to enable the camera and retry. Close other apps using the device if it stays unavailable. The camera switch button becomes available when multiple inputs are detected.

For a hardware-free tour, open the gear icon and select **Simulate landmarks**. Move across the preview to change the separation of two synthetic hands. The illustrated subject and skeletons are test fixtures. This mode skips inference. **Local video** instead runs the actual trackers against a looping file you choose. All sources are mirrored.

## Deploy

Run `npm run build`. Vite writes a self-contained static site to `dist/`. Check it locally with `npx vite preview`. On Vercel, import the repository, choose Vite, set the build command to `npm run build` and the output directory to `dist`. No environment variables, API keys, server routes or external storage are needed. Serve from the origin root over HTTPS. Opening index.html directly or using plain HTTP on a phone's LAN address will not provide a secure camera context.

## Gestures

Start with your shoulders and both hands visible in even light. Directions refer to the mirrored preview. Use the top buttons to enter any mode directly.

| Action | Gesture | Manual control |
| --- | --- | --- |
| Switch mode | Hold one open palm still for 1.1 seconds, swipe left to highlight, then pinch. A held fist cancels. | Top toolbar |
| Pop Art | Show both hands. Pinch both index fingers to the thumbs for a narrow strip, open them to stretch it or invert one hand to cross the edges. | Drag corners, then drag inside the preview |
| Fill the frame | Keep both index fingers above your thumbs, then spread to 59% of the preview width. A stretch of 16 percentage points to over 44% also fills it at default sensitivity. Swipe left to start the five-color sequence or close a fist to clear. | Fill frame |
| Clear | Hold a closed fist for about a third of a second. Lowering hands dismisses a regional effect after a short grace period. | Clear or Reset |
| Color Filters | From full Pop Art, turn one hand sideways with fingers together and sweep left through Jakarta, Melbourne, Nashville, Oslo and Rio de Janeiro. Swipe left a sixth time to open Face FX. Rightward hand motion is ignored. Use Previous to go back. Move back right to rearm immediately. Left swipes can register 120 ms apart. | Arrows or preset list |
| Face FX | Extend the index finger and curl the others. Point down above a thumbnail to select it immediately. Move to another circle to change effects. | Tap Hearts, Puppy or Glasses. The eye hides the circles and the crossed circle clears the effect. |

Leftward sweeps also browse Face FX. Pinching is optional for applying the highlighted effect and still confirms the mode picker. In simulation, move the mouse over the preview above a circle to test pointing. For calibration, start a camera or local clip, open Settings, choose **Calibrate with both hands** and hold both hands at a comfortable maximum reach for 0.7 seconds. Increase sensitivity manually for shorter swipes or a narrower reach. Reset preserves sensitivity. Debug draws the 21-point hands, face mesh, pose, pinch heuristic, orientation, velocity, interaction state, effect details and render/inference counters. Turn debug off before capturing clean output.

The title bar minimizes, maximizes and closes the studio. Minimizing keeps your camera running. Reopen with Open PopOff! Studio. Use the camera-off button or close the studio to release the device. Use the toolbar gear for settings and the question mark for the gesture guide.

## Audio player

Use Loop song to repeat at the selected speed. Use Play in the bottom-right corner to start the bundled song. Choose 0.25x, 0.5x, 0.75x or 1x. Playback speed is independent of gesture timing. Use the expand button on narrow screens.

## Snapshots

Use Snapshot to download a single PNG of the processed webcam canvas, including the current effect. Hide debug marks and manual handles first for a clean image. Local video is an optional test input only. The app does not request microphone or screen sharing permissions.

## Local processing and code map

- `src/camera/source.ts` manages permissions, device changes, object URLs and track cleanup. Camera and file frames stay in the browser.
- `src/vision` loads the official MediaPipe Tasks Vision package. The official Google float16 v1 [hand](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) and [face](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) model bundles are stored as `public/hand.task` and `public/face.task`. WASM and its loaders are copied from the pinned package's wasm folder into `public/wasm`. Refresh that folder when upgrading the dependency. Vite serves these assets at the site root. No runtime CDN is needed.
- The tracker transfers one new frame at a time to a worker where supported, with a main-thread fallback. It tries hardware WebGL acceleration and falls back to CPU. Face inference runs only in Face FX or debug. Low, Balanced and High target 640, 960 and 1280 pixels wide with normal inference targets of 10, 20 and 30 Hz. Full Pop Art, color filters and the mode picker raise these targets to 18, 30 and 40 Hz as available, limited by the camera and device. Canvas rendering runs independently.
- `src/gestures/engine.ts` owns normalized geometry, temporal smoothing, thresholds, hold durations, swipe history, cooldowns and mode routing. App and Studio manage the idle state. The engine handles active states. The quadrilateral uses left index, right index, right thumb, left thumb order. Crossed edges use even-odd fill. Brief tracking losses hold the last good geometry.
- `src/effects/pixels.ts` grades mirrored pixels with GLSL and uses ray crossings for the fingertip mask. Rio uses a procedural violet, berry and amber gradient with overlay blending. It interpolates corners to expand the mask. Add a color by appending its name in the engine, a grade branch in the shader and a Canvas fallback. `src/effects/face.ts` draws accessories relative to the mirrored eyes and nose. The three thumbnail images and the puppy textures in public/ are cropped from the supplied references. To add an accessory, extend masks, attach(), carousel navigation and the thumbnail set.
- `src/studio.ts` coordinates the frame loop and mutable runtime. `src/App.tsx` and `src/desktop` implement the UI, GSAP window transition, hints and inputs. `Studio.snapshot()` downloads a processed PNG.

## Tests and limits

- `npm test` runs 27 pure geometry and interaction tests, including hand order, invalid polygons, mirroring, dropouts, pinch hysteresis, release, fist dismissal, swipe cooldown and full-screen latching, fast two-frame side swipes, instant pointing selection and the six-swipe sequence.
- `npm run build` checks TypeScript and bundles production assets. With Microsoft Edge installed, `npm run smoke` uses Playwright, a loopback preview on port 5487 and a synthetic camera. Set BROWSER_CHANNEL to chrome for installed Chrome. The script writes ignored .test screenshots in the project root.
- Browser checks used headless Edge, desktop and phone-sized viewports, synthetic camera input, the simulated illustration, the five-color sequence, carousel, PNG export and local playback. A phone-sized viewport does not validate phone camera behavior.
- Physical hand recognition, face alignment under yaw, varied lighting, real device switching, mobile Safari, permission denial on individual devices and sustained 30 FPS need manual validation. Try recent Chrome or Edge first. Without WebGL, Canvas approximates the grades and polygon with reduced performance. Filter support varies by browser. CPU tracking may run more slowly. Occlusion, motion blur and severe head turns can interrupt tracking. The face effects are 2D attachments with scale and roll compensation.





