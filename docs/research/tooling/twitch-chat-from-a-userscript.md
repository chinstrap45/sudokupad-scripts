# Reading a Twitch channel's chat from a userscript, without a login

Read and run 2026-11-28 for #1257 (map #1256). The question: can a `@grant none` userscript on sudokupad.app read one Twitch
channel's chat with no login and no server of ours?

**Verdict.** Yes in practice, not by Twitch's documented terms. An anonymous `justinfan<digits>` login over
`wss://irc-ws.chat.twitch.tv:443` worked from this machine today and delivered chat messages with every tag the highlights
script needs. Twitch's developer docs never mention it: they say IRC needs a User Access Token with `chat:read`, and they
recommend EventSub over IRC. Twitch staff have never documented it, and it could be limited or closed without notice. The
documented route with no server of ours is EventSub over WebSocket with a User Access Token from the streamer (an app
registered once, the Device Code or PKCE flow, scope `user:read:chat`).

## Sources read

All from Twitch's developer docs, fetched 2026-11-28. The changelog's newest entry was 2026-11-25, so the pages are current.

- "Chat & Chatbots Overview", https://dev.twitch.tv/docs/chat/
- "IRC Concepts", https://dev.twitch.tv/docs/chat/irc/
- "Authenticating and Setting up EventSub", https://dev.twitch.tv/docs/chat/authenticating/
- "Sending and Receiving Chat Messages", https://dev.twitch.tv/docs/chat/send-receive-messages/
- "Migrating from Twitch IRC", https://dev.twitch.tv/docs/chat/irc-migration/
- "Getting Events Using WebSockets", https://dev.twitch.tv/docs/eventsub/handling-websocket-events/
- "Getting OAuth Access Tokens", https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/
- "Registering Your App", https://dev.twitch.tv/docs/authentication/register-app/
- "Changelog", https://dev.twitch.tv/docs/change-log/

Secondary, Twitch's developer forum (community posts, not Twitch staff statements):

- "Anonymous connection to Twitch chat", BarryCarlyon and domsson, 2019-03-07 to 2019-03-09,
  https://discuss.dev.twitch.com/t/anonymous-connection-to-twitch-chat/20392
- "Twitch.TV Web Browser Chat", 3ventic, 2016-05-18, https://discuss.dev.twitch.com/t/twitch-tv-web-browser-chat/6186
- "Giving broadcasters control; concurrent join limits for IRC and EventSub", post 17 by Dist, 2024-02-07,
  https://discuss.dev.twitch.com/t/giving-broadcasters-control-concurrent-join-limits-for-irc-and-eventsub/54997/17

Not read: Twitch's Developer Services Agreement and Terms of Service. Whether they say anything about anonymous reading is
not checked.

## Anonymous reading: what Twitch says (read)

- The docs contain no `justinfan` and no "anonymous" login. I searched the text of all nine pages above for "justinfan",
  "anonymous" and "unauthenticated". The only hit is `gifter_is_anonymous`, a gift-subscription field.
- "IRC Concepts", § Authenticating: "you must authenticate with Twitch and get a User Access Token with chat:read (to read
  chat messages over IRC)", then `PASS oauth:<token>` and `NICK <login>`.
- "Chat & Chatbots Overview" lists three kinds of chat program. All three need a login; for a Chat Client: "Users will need to
  authenticate for the chat client to read and write to Twitch chat."
- The forum is where anonymous reading comes from. Community moderators answered in 2016 and 2019: use `NICK
  justinfan<digits>` with any `PASS` or no `PASS`. In 2024 Dist wrote of Twitch's new join limits: "Justinfan was never
  officially documented, so you may not get a specific answer on how Twitch will limit these types of connections".
- So it is tolerated. Twitch's own logged-out web chat has used it for years, but nothing in the docs promises that it will
  keep working.

## Is IRC deprecated? (read)

It is not deprecated, but Twitch steers people away from it. The overview says "The preferred method of viewing and sending
chats on Twitch is through EventSub and Twitch API". "IRC Concepts" says IRC "is more complicated to parse, so it is
recommended that you use EventSub subscriptions and API calls instead". "Migrating from Twitch IRC" says it is "recommended to
upgrade". No shutdown date is announced. The only shutdown is listed in the changelog (2025-08-22: "IRC Concepts updated to
reflect the decommission on August 15, 2025"): the non-TLS WebSocket was turned off. The IRC page's table now shows WebSocket
non-SSL as "Unavailable" and `wss://irc-ws.chat.twitch.tv:443` as the WebSocket address. The changelog was still adding IRC
tags on 2026-07-17 (`gifs`).

## What a chat message carries (read, then run)

With `CAP REQ :twitch.tv/tags twitch.tv/commands`, each chat message is a `PRIVMSG` with tags ("IRC Concepts", § PRIVMSG
Tags):

| Need | Tag | Notes from the docs |
| --- | --- | --- |
| Display name | `display-name` | IRCv3-escaped; "may be empty if it is never set". The login is in the prefix `:<login>!<login>@...` |
| Stable user id | `user-id` | Numeric Twitch user id |
| Message id | `id` | "uniquely identifies the message"; also what a deletion (`CLEARMSG`) refers to |
| Subscriber | `subscriber` (0/1), `badges` contains `subscriber/<n>`, `badge-info=subscriber/<months>` | |
| Moderator | `mod` (0/1), `badges` contains `moderator/1` | |
| VIP | `vip` | Present only when the sender is a VIP: "check for the presence of the tag" |
| Broadcaster | `badges` contains `broadcaster/1` | |
| Text | the trailing parameter after `PRIVMSG #<channel> :` | `/me` arrives wrapped in `\001ACTION ...\001` |
| Time | `tmi-sent-ts` | Unix milliseconds |
| Channel | `room-id` | Numeric; also `ROOMSTATE` on join |

Other points from the docs that a parser needs:

- Tags may appear in any order, and undocumented tags can come and go (changelog 2019-03-27).
- One WebSocket frame may hold several lines, separated by CRLF.
- The server "does not guarantee the order of the messages" and "may also send a message multiple times".
- During Shared Chat, a message sent in another channel is copied into this one. The copy has its own `id`, and
  `source-room-id` names the channel it came from, so a script that wants only its own channel's chat filters on that.
- `CLEARCHAT` (a ban, timeout or `/clear`) and `CLEARMSG` (one message deleted) come with the `commands` capability. A queue
  can use them to drop entries.

The run (below) matched this. Each sample `PRIVMSG` had `display-name`, `user-id`, `id`, `badges`, `badge-info`,
`subscriber`, `mod`, `room-id` and `tmi-sent-ts`. They also had `returning-chatter`, `first-msg`, `flags` and
`client-nonce`. `returning-chatter` is not in the docs' PRIVMSG list. No sample had a VIP or a moderator, so `vip=1` and
`mod=1` were not seen live.

## Limits (read)

- Join rate, normal account: 20 join attempts and 20 authentication attempts per 10 seconds per user ("Chat & Chatbots
  Overview", § Join Rate Limits).
- At most 100 chat rooms joined at once per account since 2024-05-15 (§ Concurrent Join Limits). The streamer's own channel
  joined with the streamer's token does not count.
- No documented limit on reading. The send limits (20 messages per 30 s, and so on) do not matter for a read-only script.
- None of these numbers is documented for `justinfan` connections. Dist (2024) says it is unknown how they apply. One
  connection joining one channel is far below every limit either way.
- EventSub WebSocket, per user token (client id and user id): at most 3 connections with enabled subscriptions, 300
  subscriptions per connection, total cost 10 ("Getting Events Using WebSockets", § Subscription limits).

## Disconnects and reconnecting (read)

IRC:

- The server sends `PING :tmi.twitch.tv` "even before joining a chatroom". The client must answer `PONG :tmi.twitch.tv`,
  "If the bot fails to reply with a PONG, the server terminates the connection."
- `:tmi.twitch.tv RECONNECT` is sent "when the Twitch IRC server needs to terminate the connection for maintenance". The time
  until the server closes is "indeterminate". The expected response is to reconnect and rejoin.
- A suspended or deleted channel gets a `NOTICE` (`msg-id=msg_channel_suspended`). A `JOIN` to a channel that does not exist
  is "quietly" dropped, so a typo in the channel name gives silence and no error.
- No replay: messages sent while disconnected are lost. The docs do not say this for IRC, but it is the case for EventSub
  ("There is no replay of events"), and IRC has no history command.

EventSub WebSocket:

- `wss://eventsub.wss.twitch.tv/ws`, optional `?keepalive_timeout_seconds=10..600`. The first message is `session_welcome`
  with the session id, and a subscription must be created within 10 s or the socket closes with code 4003.
- A `session_keepalive` arrives when no event is sent within the timeout. Silence longer than the timeout means the connection
  is lost: reconnect and subscribe again.
- `session_reconnect` carries a `reconnect_url`. Connect to it, keep the old socket open until the new one's welcome arrives,
  and do this within 30 s (close code 4004 otherwise). Subscriptions carry over.

## The documented alternative: EventSub with the streamer's token (read)

What it takes for a script on the streamer's own page, with no server of ours:

1. **Register an app once** in the Twitch developer console. The owner's account must have two-factor authentication on. The
   app gets a Client ID, which is "considered public and can be embedded in a web page's source". Choose the Public client
   type, so no client secret exists to leak. "Do not share client IDs among applications."
2. **Get a User Access Token from the streamer** with scope `user:read:chat`. That is the "Installed Chatbots" case in
   "Authenticating and Setting up EventSub": a single User Access Token from the broadcaster, with `user:read:chat` as the
   minimum scope. Twitch documents three flows for an app with no server:
   - Device Code Grant Flow: a public client, no redirect URL, and the streamer types a code at twitch.tv. Access tokens last
     4 hours. Refresh tokens are single-use and expire after 30 days unused, so a streamer who streams at least monthly logs in
     once.
   - PKCE Authorization Code flow: redirects back to a registered URL, which could be `https://sudokupad.app/...`.
   - Implicit Grant: still documented, but Twitch recommends PKCE instead.
   The docs also say an app that keeps an OAuth session "must call the /validate endpoint" (hourly, per the linked page; that
   page was not opened).
3. **Subscribe**: open `wss://eventsub.wss.twitch.tv/ws`, read the session id from `session_welcome`, then `POST
   https://api.twitch.tv/helix/eventsub/subscriptions` with `type: channel.chat.message`, `version: 1`, `condition:
   {broadcaster_user_id, user_id}` (both the streamer's id) and `transport: {method: websocket, session_id}`. WebSocket
   transport accepts only User Access Tokens.
4. Events arrive as JSON with `chatter_user_id`, `chatter_user_login`, `chatter_user_name`, `message_id`, `message.text`,
   `badges[]` (`set_id`, `id`, `info`) and more ("Sending and Receiving Chat Messages").

Not verified: whether a cross-origin `fetch` from sudokupad.app to `api.twitch.tv` and `id.twitch.tv` passes CORS. A
`@grant none` script has only the page's `fetch`, so that would need testing. Nothing on the EventSub route was run: it needs
a registered app and a login.

## What was run

`node` v24.15.0 with its built-in `WebSocket`, from this machine (WSL), using a script in the session scratchpad. It opened
one connection, sent the four lines below, printed what came back, answered any `PING`, and closed after 5 chat messages or
30 s. I ran it twice, one connection each, to two channels. First I checked that each channel was live, by whether
`https://static-cdn.jtvnw.net/previews-ttv/live_user_<channel>-80x45.jpg` returned 200 or redirected to a 404 picture.

```
CAP REQ :twitch.tv/tags twitch.tv/commands
PASS SCHMOOPIIE
NICK justinfan<5 random digits>
JOIN #<channel>
```

The connection asked for an `Origin: https://sudokupad.app` header. I did not check that Node sent it, so this run does not
show what Twitch does with that origin from a browser.

**Run 1, `#gaules`** (live, follower-only chat at the time, `followers-only=1440`): login and join succeeded, then no chat
message arrived in 30 s. The client closed at the cap. Joining worked, but this run proves nothing about receiving messages.

**Run 2, `#loltyler1`** (live): login, join and 5 messages in 9.8 s. Received, verbatim except that only two of the five
`PRIVMSG` lines are kept here:

```
[0.37s] < :tmi.twitch.tv CAP * ACK :twitch.tv/tags twitch.tv/commands
[0.37s] < :tmi.twitch.tv 001 justinfan55727 :Welcome, GLHF!
[0.37s] < :tmi.twitch.tv 002 justinfan55727 :Your host is tmi.twitch.tv
[0.37s] < :tmi.twitch.tv 003 justinfan55727 :This server is rather new
[0.37s] < :tmi.twitch.tv 004 justinfan55727 :-
[0.37s] < :tmi.twitch.tv 375 justinfan55727 :-
[0.37s] < :tmi.twitch.tv 372 justinfan55727 :You are in a maze of twisty passages, all alike.
[0.37s] < :tmi.twitch.tv 376 justinfan55727 :>
[0.41s] < :justinfan55727!justinfan55727@justinfan55727.tmi.twitch.tv JOIN #loltyler1
[0.41s] < @emote-only=0;followers-only=-1;r9k=0;room-id=51496027;slow=0;subs-only=0 :tmi.twitch.tv ROOMSTATE #loltyler1
[0.41s] < :justinfan55727.tmi.twitch.tv 353 justinfan55727 = #loltyler1 :justinfan55727
[0.41s] < :justinfan55727.tmi.twitch.tv 366 justinfan55727 #loltyler1 :End of /NAMES list
[3.60s] < @badge-info=;badges=;client-nonce=ainbas3iqyd;color=;display-name=switchbladessss;emotes=;first-msg=0;flags=;id=6d9e5bab-b0ce-4c62-9c1f-2ee5ee99714a;mod=0;returning-chatter=0;room-id=51496027;subscriber=0;tmi-sent-ts=1795889416977;turbo=0;user-id=132035995;user-type= :switchbladessss!switchbladessss@switchbladessss.tmi.twitch.tv PRIVMSG #loltyler1 :;(
[8.67s] < @badge-info=subscriber/82;badges=subscriber/72,raging-wolf-helm/1;client-nonce=883129b08cc6419f9c43224879a21d25;color=#0000FF;display-name=bornshepard;emotes=;first-msg=0;flags=2-8:P.6;id=e13ffe91-20d1-4e06-ab15-c618d939bf37;mod=0;returning-chatter=0;room-id=51496027;subscriber=1;tmi-sent-ts=1795889422043;turbo=0;user-id=103829860;user-type= :bornshepard!bornshepard@bornshepard.tmi.twitch.tv PRIVMSG #loltyler1 :I fucking hate your hat so mucj
[9.80s] closing: 5 chat messages read
[9.87s] closed code=1005 reason="" privmsgs seen=5
```

What the run shows:

- `PASS SCHMOOPIIE` with `NICK justinfan55727` gives the same `001`-`376` welcome as a real login, and no `NOTICE` refusal.
- After an anonymous login the server sends no `GLOBALUSERSTATE`, and after the join no `USERSTATE`. The docs show both for a
  real login with the `commands` capability. A script can tell an anonymous session apart by this, and it has no user id of
  its own.
- The second sample shows the subscriber tags: `subscriber=1`, `badges=subscriber/72,...` and `badge-info=subscriber/82`.
- The `353` names list held only the anonymous user itself, so it cannot be used to see who is in chat.
- No `PING` arrived within 30 s, so keepalive and `RECONNECT` were not seen live.

## Not verified

- That a browser on `https://sudokupad.app` can open `wss://irc-ws.chat.twitch.tv:443`. Twitch's server might check the
  `Origin` header, and it was not run in a browser. #1162 established only that sudokupad.app sends no content security
  policy, so the page itself allows the connection.
- `PING`/`PONG` timing, `RECONNECT`, and behavior over a long session (a whole stream). Each run lasted 30 s or less.
- `vip`, `mod=1` and `broadcaster/1` on live messages, and Shared Chat's `source-room-id`. All are documented but none was
  seen.
- Whether join or connection limits apply to `justinfan` logins, and how.
- Twitch's legal terms (Developer Services Agreement, Terms of Service) on anonymous reading.
- Anything on the EventSub route: app registration, token flows, CORS from sudokupad.app, the subscription itself.
