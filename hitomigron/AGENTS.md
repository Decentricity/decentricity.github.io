# Hitomi & Grön sequencer

Use the [sequencer](https://decentricity.github.io/hitomigron/) to stage Hitomi, Grön, and the camera, preview their movement, mark storyboard frames, and export PNG or MP4 files.

## Maintain this file

Update this **AGENTS.md in the same change as every app update**. Review the URL switches, scene schema, page API, UI workflow, export behavior, and examples against the shipped app. Keep the page's copyable agent prompt linked to this file. Treat the live version of this document as the reference for agents operating the deployed app.

## Voice preference

Unless the user has already specified their preference, ask once whether they want voices or a silent scene. If they want voices, use any supplied clips or request an MP3 or WAV. Ask who speaks and when only if unclear. Use only user-supplied audio or a recording the user explicitly agrees to make. Never generate or substitute audio. Offer recording only if the current session can capture the user's actual microphone. A record button, a simulated microphone, or a remote browser alone does not establish access. If access is unavailable or uncertain, request a file.

## Start here

1. Read the live version of this file before operating the page. Use the URL switches, JSON fields, mode values, and API methods exactly as documented. Use the canonical spelling and casing. Avoid guessing or inventing switches, fields, enum values, or methods. When the requested operation has no documented URL switch, use the documented page API or on-page controls.
2. Build independent Hitomi, Grön, and Camera tracks. A key only affects its own track. Its mode applies until the next key.
3. Scrub to important timestamps to check the framing and poses, then play the scene. Use the returned scene URL to hand the editable sequence back to the user.
4. Export only the files the user asks for. Use a browser download click or save the returned Blob with the browser automation's download facilities. Confirm export succeeded before reporting an artifact.
5. Before handing off a scene URL, open it in a browser when available. Confirm the expected tracks and marks loaded and that the canvas shows the characters. If browser verification is unavailable, state that explicitly.

## Scene URL

Send compact presets with query switches. Use `#scene=` followed by URL-encoded version 1 JSON for full control of the scene. `?scene=` also works. For example, [open the example at 4s in chibi mode](https://decentricity.github.io/hitomigron/?example=1&mode=chibi&t=4).

| Switch | Value and behavior |
| --- | --- |
| `scene` | Version 1 scene JSON. Takes precedence over `example`. |
| `example` | `1` loads the built-in example. |
| `duration` | Seconds, 0.10–120. Preserves retained times. |
| `trim` | `1` permits removing keys, props, jumps, recordings or marks beyond a shortened duration. |
| `mode` | `adult` or `chibi`. |
| `t` | Playhead time in seconds. |
| `zoom` | Zoom multiplier, 1–3.5. Applied after seeking. Playing a keyed camera uses its saved zoom. |
| `marks` | Comma-separated times to add to the storyboard. |
| `play` | `1` starts playback after initialization. |
| `export` | `frame`, `storyboard`, or `mp4`. Some browsers require a click to permit downloads. In that case use the corresponding page button or save the API's Blob. |

The fragment stays client-side. Keep URLs small enough for the receiving browser or agent. For larger scenes, pass the JSON object to `loadScene`.

## Scene schema

```json
{
  "version": 1,
  "duration": 7,
  "time": 0,
  "mode": "adult",
  "zoom": 1.25,
  "tracks": {
    "hitomi": [
      {"t":0,"x":0.25,"y":0.62,"row":0,"mode":"walk"},
      {"t":7,"x":0.78,"y":0.62,"row":0,"mode":"hold"}
    ],
    "pig": [
      {"t":3,"x":0.68,"y":0.72,"row":2,"mode":"walk"},
      {"t":5,"x":0.48,"y":0.76,"row":1,"mode":"hold"}
    ],
    "camera": [
      {"t":0,"x":0.34,"y":0.5,"zoom":1.25,"mode":"hitomi-x"},
      {"t":7,"x":0.87,"y":0.5,"zoom":1.5,"mode":"hold"}
    ]
  },
  "marks": [0,3,5,7]
}
```

- Coordinates are normalized to 0–1, with the origin at the top left. Actor coordinates anchor the feet. Camera coordinates are the view center. Time is in seconds and key times are stored to two decimal places. Specify one key per track per time.
- Actor modes are `walk` and `hold`. A walk derives its facing from direction of travel and advances the existing walk cycle. A hold uses idle. Before its first key, an actor waits at that first pose. After its last key, it idles there.
- Actor `row` sets the facing for a planted pose. Row order is `0` right, `1` left, `2` front, `3` back, `4` front-right, `5` front-left, `6` back-right, `7` back-left. The default is front.
- Camera modes are `pan`, `hold`, `hitomi-x`, `hitomi-xy`, `pig-x`, and `pig-xy`. Use `pan` when authoring a linear camera move. The importer accepts `linear` as an alias and shared scenes serialize it as `pan`. Follow retains the camera-to-subject offset from the start key. Pan and Follow interpolate zoom. Hold retains its zoom until the next key. A follow key stays active until the next camera key or the timeline end.
- An optional `poses` object can set the current unkeyed preview for any track after seeking. Its entries have the same position, row, and zoom fields as keys, with no timestamp or mode. Playback evaluates the timeline.
- Scene links carry storyboard timestamps. Reopening one regenerates the marked frames from the timeline. Download the storyboard PNG to preserve any live composition or unkeyed pose captured by a manual mark.

## Browser API

Wait until `window.HitomiGron` exists and the page fires `hitomigron:ready` after applying initial URL switches. Use `window.HitomiGron` directly on the page origin.

| Method | Behavior |
| --- | --- |
| `getScene()` | Returns a detached version 1 scene object, including playhead, preview poses, and mark times. |
| `loadScene(scene)` | Validates and replaces the current scene, pauses, and returns the loaded scene. |
| `sceneUrl(scene?)` | Builds a shareable fragment URL from the supplied or current scene. |
| `seek(t)`, `play()`, `pause()` | Control the shared playhead. |
| `setStyle(mode)`, `setZoom(multiplier)` | Switch both character designs or change the preview zoom. |
| `setPose(track, pose)` | Change one track's current preview. Omitted pose fields retain their current values. |
| `setKeyframe(track, key)` | Insert or replace one complete key on one track and seek to it. |
| `deleteKeyframe(track, t)` | Remove that track's key at that time. Returns whether one was removed. |
| `setDuration(seconds, {trim:false})` | Resize without retiming. Throws if trimming would remove keys, props, jumps, recordings or marks unless `trim:true` is supplied. |
| `markFrame(t?)`, `unmarkFrame(t)` | Add or remove a storyboard mark. Defaults to the current playhead and renders the timeline pose at that time. |
| `exportFrame(t?)` | Returns a PNG Blob promise. Omit time to capture the current viewport and preview pose. |
| `exportStoryboard()` | Returns a PNG Blob promise of the marked frames in time order. |
| `exportMp4()` | Returns an H.264 MP4 Blob promise for the whole timeline at 30 fps. Requires browser MP4 encoding support. |
| `loadExample()` | Load the example into an empty timeline. |

Track IDs are `hitomi`, `pig`, and `camera`. For a new scene, use `loadScene` to define every key in one operation. To edit a scene, read it with `getScene`, modify the relevant fields, and reload it, or use the per-track methods. Save the scene URL before leaving the page.

## Manual controls

Use the character and camera joysticks or keyboard controls on the page. Scrub, stage the active pose, and use that track's **+ Keyframe** button. Select a diamond to edit its time, transition mode, or camera zoom. Use the frame, storyboard, and movie buttons beneath the timeline. Directly below the title, expand **Use with an AI agent** for the handoff prompt and **Copy scene link**. The prompt asks the receiving agent to return an editable scene link plus MP4.


## Voice, jumps and close-ups

Open **Voice & jumps**, choose the speaker and scrub to the insertion time. Record and stop, or import a local audio file. Hitomi and Pig open their mouths on audible portions of their own clips when their faces are visible. Narrator clips play over the scene. Overlapping clips mix. Use the cue list to seek or remove a cue. Save and open a project JSON to carry the recordings between browsers. Scene links carry jumps and choreography only. When delivering a voiced scene, include its project file and the requested MP4.

- `addJump({actor,t,duration,height})` adds a jump. Actor is `hitomi` or `pig`, duration is 0.1–10 seconds (default 0.65), and height is 0.05–2 sprite heights (default 0.45). A scene can include a `jumps` array with the same objects. Shadows stay on the ground.
- `await addVoice(blob,speaker,t)` imports a decodable local audio Blob. Speaker is `hitomi`, `pig` or `narrator`. Time defaults to the playhead. Recording needs microphone permission. **Save project with audio** preserves the clip data. Loading a plain scene replaces the audio.
- `await exportProject()` returns a JSON Blob. `await importProject(blob)` restores its scene and embedded audio. Use these methods on `window.HitomiGron`.
- Preview and MP4 mix clips from their timeline times and cut playback at the scene end. The MP4 uses a supported browser audio encoder or real-time MP4 recorder. Test audio on the target player. PNGs and storyboard frames include the jump and speaking pose at the sampled time.
- Close-ups use sharpened 640-pixel upscales of intact approved sprite cells for both styles. These preserve the original pose alignment. Zoom remains 100–350%.

## Props

Use **+ Add prop** or upload a transparent PNG. Drag a prop on the canvas. Editing the controls creates or replaces a key on the selected prop at the playhead. Select the prop by name to recover hidden or overlapping objects. Use **+ Prop key** to hold a starting pose before a change. Tap a diamond to seek, drag to retime. Each instance has its own collapsible track. Duplicate copies the animation with a small offset. Removing the last key removes that instance.

The following methods belong to `window.HitomiGron`.

- `propCatalog` maps IDs to labels. IDs are `toast`, `loaf`, `pizza`, `slice`, `bag`, `stool`, `skateboard`, `umbrella`, `pink-umbrella`, `laptop`, `guitar`, `rod`, `float`, `microphone`, `radio`, `watering-can`, `daisy`, `cup`, `book`, `gift`.
- `addProp(asset,options={})` returns a new instance ID. Initial key defaults to the playhead and camera center. `await uploadProp(pngFile,options)` accepts a PNG File. Use a project file to share scenes with embedded PNGs, which can exceed URL limits.
- `setPropKeyframe(id,{t,...fields})` samples that time and replaces the supplied fields. Use `deletePropKeyframe(id,t)` or `removeProp(id)` to delete a key or instance.
- `attachProp(id,actor,anchor='rightHand',t,dx=0,dy=0)` snaps to a character. Actor is `hitomi` or `pig`. Anchors are `leftHand`, `rightHand`, `head`, `back`, `body`, `feet`. `detachProp(id,t)` samples the timeline at release and stores the world position. Both default to the playhead. Key the character's position before attaching. Check hand placement on turns and use offsets to align a handle. Scrub across pickup and release and check playback at the intended viewport.
- Version 1 JSON accepts a top-level `props` array of `{id,asset,keys}`. Use distinct string IDs and at least one full key per instance. For custom PNG data URLs call `await prepareProps(scene)` before `loadScene(scene)`. Project import and URL startup handle this automatically.
- Each key has `t` in seconds. The prop first appears at its earliest key. Numeric defaults are `x:0.5,y:0.5` (normalized scene center), `scale:0.48` (longest edge in sprite cells, 0.01–10), `rotation:0` (clockwise degrees), `opacity:1` (0–1), `dx:0,dy:0` (attachment offsets in sprite cells, right and down positive). Other defaults are `visible:true,flipX:false,flipY:false,actor:null,anchor:"rightHand",layer:"front",mode:"linear"`. Use `layer:"behind"` for background props. Linear keys interpolate size, angle, opacity and coordinates in a shared coordinate system. Switches and attachments change at the key. Use `mode:"hold"` for a step. Trimming discards keys past the new end.
- Frame, storyboard and MP4 exports include props. Mark frames after staging the props. Scene URLs preserve the prop tracks.

Example for an existing scene at least five seconds long with Hitomi keyed:

```js
const api = window.HitomiGron;
const guitar = api.addProp('guitar', {t:0, x:0.35, y:0.65});
api.attachProp(guitar, 'hitomi', 'rightHand', 2);
api.setPropKeyframe(guitar, {t:3, rotation:25, dx:0.05});
api.detachProp(guitar, 5);
```
