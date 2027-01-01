# Trust No One · V2 film

The film and website are tracked on main. The website mounts v2/invite.html from main.ts after resolving the invitation. Keep the standalone editor v2/index.html and its full-quality sources separate from the playback assets. Publishing main deploys the site.

The website loads only one of fine/ or light/ plus cliff.webp and roost.webp. Test both with ?quality=fine and ?quality=light. Run npm run build to copy the delivery files. If artwork, score or narration changes, re-encode before building. Preserve source pixel dimensions. WebP quality 92 and 73 respectively, effort 5, common foreground WebP quality 91. Number 0 through 8 in order of paintings after props.js, then Object.values(rooms). Encode score.wav to stereo MP3 at 128 and 80 kbps respectively, and narration-master.wav to mono MP3 at 96 and 64 kbps respectively. Original files remain available for editing.

## Website invitation

Skip asks for confirmation. The cinematic replaces invite1 in the live journey, then goes to invite2. WhatsApp uses cliff-share.jpg. Reserve turret.png for a possible murder pick confirmation. The recipient sees cliff.png and roost.png over the WebGL loch. The 1.8-second invitation prelude uses negative camera time before the film clock starts. Test using invite.html. The downloadable film begins at zero.

Use invite.html for local previews with league and host query parameters. Production passes the resolved names through frame.castleInvite in main.ts. Keep direct sign-in outside the iframe. Completed viewings enable a per-league shortcut on this browser. The social image is cliff-share.jpg.

## Current cut

The opening owl mesh reappears behind the right corridor panes at 11.68 and the Round Table glass at 38.62 (windowOwl). The single reverse-angle strike at 41.21 reveals the anonymous hood on the banishment mark (stormLight, stranger texture and forkLight shader). Keep these glimpses brief.

The gallery opens beside the breakfast table, moves to the fireplace, then tilts up for the dice. Keep all frames anonymous. Breakfast uses a curved 3D table and upright props. At 32.2 the camera cuts back to the mantel. The portrait hits at 33.38. portraitEcho mixes a distant cry mainly on the left after impact. The effect is embedded in player.js for offline playback. Keep the original WAV and companion file private. Lightning bridges the 39.5 reverse, the turn at 54 has a brief dip and the bar coin carries into Trials. Betrayal is named after the token lands at 60.18. Production narration is integrated (fine/narration.mp3 and light/narration.mp3) with phrase-aware music ducking in player.js. Keep the single portrait as a story cue only until targeted Chalice is implemented. As of main 111b3bb the Chalice is global and Your Shield absent. Do not deploy the supplied rules with obsolete daily game IDs. Keep the subtitle gradient on the section so cue opacity only affects text. The owl lands facing the castle. The invitation desk now holds the personalised league register. The old scoring ledger is retired and its old hash redirects to the scales. Use NARRATION.txt for clean copy and STORYBOARD.md for cue timings. Render uses the original camera clock with shorter scales and Trials via easeOffset. The score, ambience and narration are separate.

84.5 seconds through the final wager, league winner and retreat to the title. The owl masks a cut from the rear terrace to the original loch at 74 seconds. The orbit is implied using two cameras and the rear castle painting and original loch. The 76-second supplied score fades into procedural fire and wind. Do not loop it. Captions match the aligned narration read. Use an older British custodian with dry humour, no impersonation. Keep the phrase “starting traitors”, avoid exact points and verify current rules against the owning guide and engine. Await approval before integration or export.

Keep the finely painted twilight palette, cool slate shadows, practical amber lighting, restrained parallax and natural movement. The gallery and breakfast room occupy the same space. Looking out from the fireplace the long curved table runs down the right. Keep the room empty. Reference photos and .codex-attachments are private layout guides. Never add them to releases or commits.

## Directing an edit

Open index.html directly in Chrome. The menu below the scrubber jumps to a scene and pauses. Append a hash from the table to the file URL to open at that scene. A useful edit request names the scene, time, change and anything to preserve.

| Link | Seconds | Function in film.js |
|---|---|---|
| #loch | 0 to 7.5 | loch |
| #corridor | 7.5 to 13.5 | hall |
| #desk | 13.5 to 19.0 | room |
| #gallery | 19.0 to 27.5 | diningRoom and portraitDice |
| #breakfast | 27.5 to 35.0 | breakfast |
| #round-table | 35.0 to 43.5 | roundTable |
| #scorekeeper | 43.5 to 49.5 | study |
| #armoury | 50.5 to 61.5 | armoury |
| #trials | 61.5 to 66.5 | trials |
| #firepit | 66.5 to 74.0 | courtyard |
| #retreat | 74.0 to 84.5 | retreat and owl |


The gallery keeps the tilt and dice roll. The same bird mesh lands on the U. closingSting in player.js uses three felt piano notes followed by a soft C minor chord at 81.9 seconds with a long hall tail. Older review MP4s predate this cut.

The closing title uses the site's Bodoni Moda 500. title.css embeds the normal variable WOFF2 from public/fonts for offline use. Keep its licence alongside it. player.js waits for the font before groundsProps paints the three word textures. Only the end title uses this face. The revised revised read includes the retained chips introduction and a pause after the breakfast question.

Trials use one continuous move from letter tiles to the trophy. Keep the four game names and rules out of the cut. The #armoury link opens the chip sequence.

The scenes array and duration at the end of film.js control rendering, chapter navigation, playback length and audio fade. Scene time is local except where wrappers preserve shared sequences. Check absolute shader time conditions when retiming. Camera calls use look(x,y,z,yaw,pitch,focalLength). Transparent layers draw back to front. paint.js creates textures once. player.js holds all captions in absolute seconds, playback and procedural effects. index.html and film.css contain review controls. art.js and props.js embed supplied images for file URL WebGL restrictions. rooms.js embeds the room paintings and owl. To rebuild after changing a PNG run node v2/embed-rooms.cjs from the repo. Avoid printing any embedded asset file. The direct file player takes one full timed narration track. Check audio levels by ear after the voice is available. JPGs are review sheets only and may be stale.

## Edit checks

Use the player clock as the timing source. After a change, compare frames before, during and after the cue with captions visible. Check narration length against the available pause before retiming the picture. Keep the editable HTML player separate from any future video export.

## Narration

Source ElevenLabs takes live untouched in `v2/voiceover/takes/Take 1.mp3` through `Take 13.mp3` (local only, never copied to `dist/`).

- Working lossless master: `v2/voiceover/narration-master.wav` (48 kHz mono 16-bit PCM, exactly 84.500s, -17.0 LUFS).
- Production delivery files: `v2/fine/narration.mp3` (96 kbps mono, ~991 KB) and `v2/light/narration.mp3` (64 kbps mono, ~661 KB). Both are copied by `scripts/copy-film.mjs` during `npm run build`.
- Assembly script: `v2/voiceover/build-narration.py` (uses FFmpeg + `soundfile` + `pyloudnorm` + `numpy`).
- Playback: `v2/invite.html` sets `window.narrationSrc = folder + 'narration.mp3'`; `v2/index.html` defaults to `fine/narration.mp3` while preserving the manual file picker for local testing. `v2/invite.js` mutes both `score` and `voice` during the Break the Seal gesture priming step. `v2/player.js` applies phrase-aware score ducking (`voiceDuck`) that recovers in dramatic gaps and falls back to full score volume if narration fails to load.

To replace one or more takes in future:

1. Drop the replacement MP3 into `v2/voiceover/takes/Take N.mp3` (keeping the original filename pattern).
2. Adjust that take's source bounds, destination timestamps, or speed in `PHRASES` inside `v2/voiceover/build-narration.py` (target <= 1.05x speed adjustment where possible).
3. Run `python v2/voiceover/build-narration.py` to regenerate `narration-master.wav`, `fine/narration.mp3`, `light/narration.mp3`, and `timing-report.json`.
4. If phrase gaps changed, update `duckWindows` (and any shifted caption cue) in `v2/player.js`.
5. Run `npm run build` and verify with `?quality=fine` and `?quality=light`.

## Verify and deliver

No server, downloads, remote requests or dependencies for playback. Test direct file loading, scene links, pauses, seeking, mute, replay and end time. Review frames through the actual camera path on desktop and 360×800. Local Chrome with C:/Dev/GameGrid/node_modules/playwright has worked with waitUntil domcontentloaded and page.waitForFunction(() => ready). For frame sheets call show(seconds) then drawImage(canvas,...) in the same page evaluation. Distinguish actual checks from unverified behaviour.

The private pack is C:/Users/harry.barnes/OneDrive - insidemedia.net/Documents/Trust-No-One-Codex. Read START-HERE.md for the brief and review.html for references. Its v2 folder is the user's preview. After changes run the local sync-preview.ps1 from this directory to copy only runtime files and this handover, then verify the preview. Check for independent pack edits before overwriting. Update this handover and the scene map as work progresses.
