# GreenHeat: what a click on the stream video gives the streamer

Researched 2026-11-28 for #1258 (map #1256: viewers' cell highlights on a streamer's grid). Each fact is marked
**read** (from a page or source named below) or **run** (done by hand from this machine on 2026-11-28). The Twitch
extension listing itself was not read: `dashboard.twitch.tv/extensions/yvswtbzy4fj9h89rk06e0wuw2ghfwv` and
`twitch.tv/ext/yvswtbzy4fj9h89rk06e0wuw2ghfwv` both showed only a Log In wall in a headless browser.

## Sources

- GreenHeat home page, `https://heat.prod.kr/` (changelog to 0.1.0, undated), by prodzpod, footer "prodzpod 2025-2026".
- GreenHeat tutorial, `https://heat.prod.kr/tutorial` (schema, latency, configuration).
- GreenHeat privacy policy, `https://heat.prod.kr/privacy`.
- prodzpod's support page, `https://prod.kr/support`.
- GreenHeat offline test pad, `https://heat.prod.kr/prodzpod` (its page source: how a test click is sent).
- `prodzpod/greenheat-games` on GitHub (MIT, created 2025-10-25, last push 2026-02-10): `js/websocket.js`,
  `js/games/detect-latency.js`, `README.md`.
- Twitch, Extensions reference, `https://dev.twitch.tv/docs/extensions/reference/` (JWT schema, `opaque_user_id`).
- Twitch, Extensions overview, `https://dev.twitch.tv/docs/extensions/` (opaque identifier types).
- Heat: `scottgarner/Heat` on GitHub (`js/heat.js`, `status/status.vue`; last push 2023-03-15), its wiki pages Home and
  Custom Experiences (both last edited 2022-03-06), and `https://heat.j38.net/terms/`, `/help/`.

## Who runs GreenHeat, and is it up

- **Read.** One person, prodzpod ("a 20s person with no stable income"). The support page says: "Servers used for
  services such as Greenheat or Unreactive is running on my personal computer." It is free; the page asks for donations.
- **Read.** No terms of service page exists; the site has a privacy policy only. No uptime promise, no stated limits
  beyond the HTTP header `RateLimit-Policy: "10000-in-1min"` on `heat.prod.kr` (seen on every response, **run**).
- **Read.** Maintenance: the changelog runs 0.0.1 to 0.1.0 with no dates. The newest GreenHeat source on GitHub is
  `greenheat-games`, last pushed 2026-02-10. Third-party bindings were pushed as late as 2026-11-05
  (`CrazyKitty357/greenheatgd`). The extension and the server are not public source.
- **Run.** The WebSocket server answered today (below). Whether the Twitch extension is still listed and approved was
  not verified (login wall).

## What the streamer sets up (read, tutorial)

1. Install the GreenHeat extension from the Twitch dashboard and activate it on the channel. Viewers who join after
   that get it; viewers already watching must refresh.
2. Connect to `wss://heat.prod.kr/<channel name>` (the login name, not the numeric id). No key, token or login is
   needed to listen. Data arrives only while live.
3. Optional settings in Twitch's extension menu: which kinds to send (click, drag, hover, release, mobile); **Authenticated
   Users Only** (only viewers who are logged in and shared their Twitch id); drag and hover sensitivity; the click splash
   color; an overlay image; Mobile Overlay Only.
4. The tutorial says the socket "might disconnect based on the activity" and to reconnect on close.

`heat.prod.kr/<channel>/config` returns the channel's settings as JSON with no login, for example
`{"detections":["hover","click","drag","release","mobile"],"sensitivity":[64,16],"color":"red","overlay":""}` (**run**,
for a made-up channel name, so these are the defaults).

## The message (read, tutorial; checked by run)

Each WebSocket message is one JSON object:

| Field | Meaning |
| --- | --- |
| `type` | `"click"`, `"drag"`, `"hover"` or `"release"` |
| `x`, `y` | position across the video, 0 to 1 (Heat's convention) |
| `id` | the viewer's Twitch user id, or an opaque id if they did not grant identity |
| `is_anonymous` | `true` when `id` is opaque (no name can be fetched) |
| `button` | `"left"` (also for mobile and unknown), `"middle"`, `"right"` |
| `shift`, `ctrl`, `alt` | modifier keys held |
| `mobile` | `true` from the mobile panel (named only in the minify notes and the test pad source) |
| `time` | ms timestamp |
| `latency` | seconds, the viewer's stream delay, one way |
| `latency_ms` | the same in ms |

`?minify` on the URL drops `latency_ms` and `is_anonymous`, sends modifiers and `mobile` only when true and `button` only
when not left.

A message as it arrived here (**run**, a test click sent through the test pad's endpoint, below):

```json
{"mobile":false,"x":0.25,"y":0.75,"button":"left","shift":false,"ctrl":false,"alt":false,"time":1795889370574,"latency":0,"type":"click","id":"U12345678901","is_anonymous":true,"latency_ms":0}
```

The tutorial says `time` is when the packet reached prod.kr. In the run, `time` came back exactly as the sender set it,
so on the test path at least the server passes the sender's `time` through. Whether a real viewer's `time` is set by
the extension or by the server was not verified.

## A viewer's name from the id

- **Read (Twitch reference, JWT schema).** An `opaque_user_id` starting `U` is a logged-in viewer who has not shared
  identity: "stable references to a Twitch account across sessions and channels", but it does not say who they are.
  One starting `A` is a logged-out viewer: "not stable", it may name different people over time. A viewer who shares
  identity gives the extension their real `user_id`; they can revoke that, and then get a new opaque id.
- **Read (greenheat-games `js/websocket.js`).** GreenHeat's own games treat an id starting `A` or `U` as anonymous and
  fetch everything else from `https://prod.kr/api/twitchprofilefromid?id=<id>`, caching per id.
- **Run.** One request to that helper with id `12826` returned
  `{"res":{"login":"twitch","name":"Twitch","color":"#8A2BE2","profile":"…","created":"2007-05-22T10:39:54Z"}}`:
  login, display name and chat color, no key needed. It is prodzpod's own endpoint, so it has the same single-host risk.
  Twitch's own Get Users API gives the same with an app token.
- **Inference, not verified.** A real id is a Twitch user id, which is also the `user-id` tag on that viewer's chat
  messages, so a script that reads chat (#1257) can name a clicker who has chatted without any other lookup.
- **Read (GreenHeat home page).** The extension has an "account link ui": it asks the viewer to link or "stay
  anonymous" (changelog 0.0.1, 0.0.2). How many viewers link was not measured.

## Anyone can send clicks to a channel (run)

The test pad (`heat.prod.kr/<channel>`) sends its clicks over a second, open socket:
`wss://heat.prod.kr/<channel>/extension?id=U<random number>` (read from its page source). With node 24's built-in
`WebSocket`, one listener on `wss://heat.prod.kr/sudokupadscripts1258test` (a made-up channel) and one sender on that
endpoint:

- with `id=U12345678901`, the listener got the click 194 ms after sending, with `id` and `is_anonymous: true` set
  from the query string (the message above);
- with `id=12345` (a numeric, real-looking id), nothing arrived in 8 s.

So anyone on the internet can inject anonymous-looking clicks, under any `U…` id they choose, into any channel's feed,
with no Twitch involved; one try did not get a real-looking id through. A script should treat anonymous clicks as
untrusted (the streamer's **Authenticated Users Only** setting drops them at the source) and should never act on a
click beyond showing it. The same endpoint is what makes testing possible without going live. Two sends in total; no
reconnects.

## Mobile

- **Read (tutorial).** "unchecking Mobile will disable the mobile panel that simulates click in the twitch mobile app",
  and the overlay image shows "on the extension panel rectangle (mobile)". So a viewer in the mobile app taps a
  rectangle the extension shows in a panel, not the video itself. The changelog notes fixes to "mobile coordinate
  inaccuracy" and "mobile sending garbage data".
- **Not verified.** How that panel looks and whether its rectangle matches the video's aspect ratio; mobile web was
  not tested. Twitch's docs pages fetched here do not list which extension types the mobile app shows.

## Latency (read, tutorial and `greenheat-games`)

`latency` is the viewer's stream delay, from Twitch's player, one way. To get when the viewer clicked by the
streamer's clock: `time - latency * 1000 - global`, where `global` is a per-streamer constant for their own path to
Twitch. Calibrate it by clicking the stream yourself and taking `Date.now() - time - latency * 1000` (author's own
value: 0.68 s). The test pad cannot calibrate it, since it skips Twitch. `greenheat-games` stores the constant as
`LATENCY` and computes `timeAdjusted = time - (LATENCY + latency) * 1000`; its `detect-latency` game calibrates it by
having the streamer click a moving circle.

For the highlights map: this tells the script how long ago, on its own page, the viewer saw the grid, so it can tell
whether the cells under the click have changed since (the map's "stream delay" open question).

The Twitch reference also notes a video-overlay extension "disables itself when the broadcaster goes offline" and is
hidden while a viewer pauses (Twitch design guidelines, Video Overlay): no clicks then.

## Heat (scottgarner), the fallback

- **Read.** Heat is Scott Garner's extension. Its terms: "This is an art project, there are no warranties or
  guarantees"; clicks are sent as "anonymous click data". Source last pushed 2023-03-15; wiki last edited 2022-03-06.
- **Read.** Protocol: `wss://heat-api.j38.net/channel/<numeric channel id>` (the id, not the name). Messages are
  `{type: "click"|"system", id, x, y}` with `x` and `y` as strings: clicks only, no drag, hover, release, buttons,
  modifiers, latency or time. Names come from `https://heat-api.j38.net/user/<id>`; `heat.js` shows `A…` as
  "Anonymous" and `U…` as "Unverified".
- **Run.** One connection to channel 97032862 (ScottMadeThis) opened and sent
  `{"type":"system","message":"Connected to Heat API server.","channel":97032862,"version:":"2.4.2"}`. Its status
  endpoint `https://heat-api-staging.j38.workers.dev/live` listed 84 live channels at about 18:10 UTC, so it is in use
  today.
- **Not verified.** Heat's mobile behavior, limits, and whether it is still listed on Twitch.

Moving from GreenHeat to Heat would mean a numeric channel id, string coordinates, clicks only, and no latency field.

## What was run, in all

From this machine on 2026-11-28, by hand: `curl` of the GreenHeat pages and `/config` for one made-up channel; two
runs of one listener plus one sender on GreenHeat for that made-up channel (one test click each); one request to
`prod.kr/api/twitchprofilefromid`; one WebSocket to Heat; two requests to Heat's `/live`. No reconnects, no loops.
The probe was this, run as `node probe.mjs <channel> <sender id>`:

```js
const [channel, senderId] = process.argv.slice(2)
const rx = new WebSocket(`wss://heat.prod.kr/${channel}`)
rx.onopen = () => {
  const tx = new WebSocket(`wss://heat.prod.kr/${channel}/extension?id=${senderId}`)
  tx.onopen = () => tx.send(JSON.stringify({ mobile: false, x: 0.25, y: 0.75, button: 'left', shift: false, ctrl: false, alt: false, time: Date.now(), latency: 0, type: 'click' }))
}
rx.onmessage = m => console.log('receiver got', m.data)
setTimeout(() => process.exit(0), 8000)
```

## Not verified

- The Twitch listing: version, review state, permissions asked, whether identity linking is enabled there.
- A real click from a Twitch viewer through the extension (needs a live channel): the real `time`, `latency` and `id`.
- The mobile panel's look and coordinates; mobile web.
- Whether the server checks a real (numeric) id against a Twitch token, or only dropped the one tried.
- Heat's mobile support and limits.
