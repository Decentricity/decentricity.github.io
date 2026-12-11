---
name: hitomi-gron-sequencer
description: Operate the Hitomi & Grön animation sequencer to stage characters and camera tracks, keyframe motion and zoom, mark storyboard frames, share scenes, or export PNG and MP4 files.
---

# Hitomi & Grön sequencer

1. Read the current [AGENTS.md](https://decentricity.github.io/hitomigron/AGENTS.md) before opening or operating the sequencer. Use its scene schema, URL switches, and page API.
2. Translate the user's shot timing into separate Hitomi, Grön, and Camera tracks. Preserve existing keys when editing a scene unless the user asks to replace or trim them.
3. Open the scene URL or apply it through the page API. Scrub key moments and preview playback to verify positions, walking and idle poses, and camera framing.
4. Return an editable scene link and any requested exports. Verify that each reported export exists.
5. When changing the app, update its published AGENTS.md in the same change and verify both are live.
