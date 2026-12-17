# The Last Panel

**[Play online](https://the-last-panel.xperiment.workers.dev/)** · [Read the four-panel story](share/The%20Last%20Panel%20-%20story.png) · [Download the offline edition](https://github.com/hugo-alves/the-last-panel/raw/refs/heads/main/share/The%20Last%20Panel.html)

Choose **Step inside → Invite a friend** and send the link privately. Open the main site for a fresh room each time.

![Two friends draw half a cat each, then meet beneath the complete constellation.](public/art/share.jpg)

A multiplayer ending to [Randall Munroe’s *Internet Friends*](https://xkcd.com/3338/), made by Hugo Alves with Astra.

The clearing begins in black and white. The first time someone joins you, color comes into the sky. Draw constellations together. When two people hold the same star for just over a second, the drawing flies apart into meteors. Each player can save a three-panel comic of the moment. The first two panels show the two players’ individual contributions. The last brings the group together.

## Try the single file

Open **The Last Panel.html** in Chrome. Choose **Step inside → Invite a friend → Open a second window**. In the new window choose **Join the sky**. Once the sky appears, drag in each window to draw. Press **P** in one window, switch to the other and hold **Space** until the shower begins. After the shower choose **See your comic**. Save the image or choose **Make it move** to turn it into a movie. The camera can recover the latest comic or take a postcard at any time.

The single file uses two windows of the same browser profile on one device. It has all its art, lettering, sound synthesis and room code built in. No server or internet connection is needed. If a browser restricts communication between local files, use Chrome or the Node edition.

To create this file from the source archive, run `node production/standalone.mjs` from the project root. The result goes in `share/`.

## Play across a network

With Node.js 20+ and npm installed, run these commands in the project root.

```sh
npm ci
npm start
```

Visit [127.0.0.1:3338](http://127.0.0.1:3338/). The default listener is local to this computer. To meet on different devices, they must both be able to reach the same server. Set `HOST` and `PORT` for the intended network. For an internet-facing server use HTTPS, preserve the original Host header and forward WebSocket upgrades for `/sky/` to the same Node process. Only the files in `public/` are served. A static host alone cannot run these rooms.

There is also a self-contained [Cloudflare hosting option](#cloudflare-preview) that uses the same room logic. No domain or account credentials are in the project.

### At the meadow

- **Draw** by dragging a mouse or a finger in the sky. Each new light plays a note.
- **Hold** a star, then ask a friend to hold your light. You can also choose a star with the arrow keys and hold **Space**. Space finds a waiting friend automatically.
- **P** holds a star for 15 seconds so you can change windows or give someone time to join. Press P again to let go.
- **Wave** with the figure button or tap near the characters. **Enter** opens chat. Messages appear above the speaker for a few seconds.
- **H** hides the controls. Tap the meadow or press **Esc** to bring them back. **?** opens the guide. The sound button mutes the night.
- **Camera** makes a postcard of the current sky. After a shower, choose **See your comic** from the sky or the camera. The next shower replaces the previous comic. The comic uses the UTC date so friends across time zones see the same day.
- **Make it move** animates the two drawings and reads the star positions as notes in a duet. The browser composes an eight-second 1080 × 1350 MP4 at 24 fps, with stereo sound. Unmute the preview to hear it. This option appears when the browser reports support for H.264 and AAC encoding through WebCodecs. You can always save a PNG.
- All exports leave out messages, controls and invitation links. No microphone, screen recording or upload is involved. On devices that support file sharing, the share icon opens the system’s share sheet with just the selected PNG or MP4.

### What is shared

An invitation identifies a room with up to six connected windows. Everyone with that link can enter while a seat is free. Send it privately. It is not proof of anyone’s identity. There are no accounts, bots, timers asking for attention or public feeds.

The server receives and relays messages, gestures and waves. It does not write a conversation history to a database or replay old messages to newcomers. Drawings remain for up to 72 seconds. An empty room is released. Each browser keeps the latest comic drawing in memory until it is replaced or the page is closed. Reloading or restarting can lose state. A host or network proxy can log requests, including the WebSocket route. The app does not provide end-to-end encryption.

## What the videos show

**The Last Panel.mp4** is a 34.4-second short. Two scripted Chromium sessions performed the conversation and drew the cat through live WebSockets. The edit replays the received gestures with the app’s own canvas renderer. It adds camera moves, steadier timing, lettering, the little traveller, an original synthesized score and the closing print. The invitation click is an editorial transition. The dialogue is fictional.

**The Last Panel - story.png** is a four-panel version of the same story for people reading without video. It uses the desk drawings and the actual cat constellation from the app, with a new middle panel and dialogue. **The Last Panel - cover.png** is the title card from the end of the film.

**Two Browsers.mp4** is a 27.8-second demonstration. Two browser contexts on one computer share a real room. Their inputs are scripted. The two real-time screen recordings are matched by timestamp, with colored cursors, framing and captions added. The sound comes from the first window. Each browser downloads the heart comic. The two identical files merge into a single print in the edit. The ending cuts to the actual MP4 downloaded from the first window, holding the final frame in color.

**Our Comic.png** and **Our Comic - in motion.mp4** were made by the app’s own exporters from the film’s recorded gestures. **Our Comic - heart.png** is the actual download from the split-screen demo. The videos, examples and standalone edition are distributed separately from the source archive.

## Verify locally

After `npm ci`, install the matching Playwright Chromium once with `npx playwright install chromium`. Then run the following from the project root.

```sh
npm test
npm run test:browser
npm run standalone
npm run test:offline
```

The socket test checks room isolation, late arrival, a cancelled hold, the shared shower, the six-seat cap and departure. The browser test connects desktop and touch-phone viewports, compares the comic images, checks both downloads and inspects a simulated share handoff. The offline test opens the file with networking disabled, follows the two-window keyboard instructions and checks that no web requests were made. Where encoding is available, it also cancels one movie, makes another, seeks through the result and downloads it.

To repeat the local tests with WebKit, install it with `npx playwright install webkit`. Run `TEST_BROWSER=webkit npm run test:offline` for the single file. With the Node server running, use `TEST_BROWSER=webkit node tests/hosted.mjs http://127.0.0.1:3338/` for the web edition. The phone-sized window uses touch emulation.

### Cloudflare preview

The optional tools live in `cloudflare/`. The build was tested with Node 22.24.0. It uses the [Cloudflare CLI project format](https://developers.cloudflare.com/cf/projects/cloudflare-config/) and [one Durable Object per room](https://developers.cloudflare.com/durable-objects/examples/websocket-hibernation-server/). The object retains a seat number on an idle socket and uses no application database. It shares the scene code in `public/` and the room rules in `room.mjs` with the Node version.

```sh
cd cloudflare
npm ci
npm run build
npm run preview
```

In a second terminal, from the project root, run `node tests/hosted.mjs`. It visits [the local preview](http://127.0.0.1:8787/), checks the link image, and runs two clients through to matching comic exports. Stop the preview with Ctrl+C. Building and previewing keep the project local.

## Recreate the films

The included art and recorded performance are ready to use. Install Chromium as above, FFmpeg and FFprobe, and Python 3 with NumPy and SciPy. The moving comic and the split-screen recording need Chromium with H.264 and AAC encoding available. Run from the project root.

```sh
node production/render.mjs master
python3 production/score.py
sh production/finish.sh
node production/print.mjs master
node production/story.mjs master
node production/browser-proof.mjs
node production/compose-proof.mjs video
```

The outputs are written into `share/`. Work files go into `.work/`. The split-screen capture uses a real clock, so its frame timing and gestures can vary slightly. `node production/render.mjs frames 33.4` produces the cover in `.work/film/frames-00.png`. Set `FILM_URL` only if there is a real address to put on the end card.

To perform a new take, `node production/perform.mjs` runs both browsers and replaces `production/performance.json`. No invitation URL is stored in that file. To repaint the scenery, use `sh production/paint-sky.sh` with Clang and cwebp, then `node production/paint-landscape.mjs`. The sky uses layered procedural noise. The terrain, birches, grass, figures, stars and shooting stars are drawn in code. The sound uses oscillators and noise, with no sampled music.

## Credits and reuse

This is an unofficial, noncommercial adaptation. Keep the original attribution and license notices when sharing.

- Randall Munroe, [**Internet Friends** · xkcd #3338](https://xkcd.com/3338/). The entrance and film use cropped excerpts from the supplied comic. The animation builds a new interactive scene around its ending. [xkcd reuse terms](https://xkcd.com/license.html) and [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).
- The [**xkcd Script** typeface](https://github.com/ipython/xkcd-font) is from the IPython xkcd-font contributors, [CC BY-NC 3.0](https://creativecommons.org/licenses/by-nc/3.0/).
- The Last Panel, original software, new drawings, story and score by Hugo Alves with Astra. No affiliation with or endorsement by xkcd is implied.
