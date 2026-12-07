# Multiplayer guide for Project Mex

The game already contains a working client (`net.js`) and a relay server (`server.js`). This guide explains how it works so you can change it.

## 1. The idea in one picture

```
Quest A ──pose──▶ ┌────────┐ ──pose──▶ Quest B
Quest B ──pose──▶ │ server │ ──pose──▶ Quest A
                  └────────┘
```

Every headset runs the whole game locally. The only thing sent over the network is **where each player's head and hands are**, about 15 times per second. Each client draws every other player as a gorilla avatar at those positions. This is the simplest multiplayer design and it is why it needs so little code.

## 2. Run it (about 5 minutes)

1. Install Node.js, then in the game folder run `npm install` and `node server.js`.
2. WebXR on Quest needs **HTTPS**. Get a free HTTPS address that points at your computer:
   `cloudflared tunnel --url http://localhost:8080` (or `ngrok http 8080`). It prints something like `https://abc-123.trycloudflare.com`.
3. On each Quest, open the https address. (It connects back to the same address automatically; add `?server=wss://...` only to use a different server, or `?mp=0` to turn multiplayer off.)
   (`wss://` is the secure WebSocket version of the same address).
4. Press Enter VR. Players who are in the same map see each other.

To keep it online permanently, deploy the whole folder to any Node host (Render, Fly.io, Railway) and use that address in both places.

## 3. What each file does

**Client, `net.js`**
- `Net.connect(url)` opens a WebSocket and reconnects if it drops.
- `Net.join(room)` is called by `main.js` every time you change map. The room name is the map name, so only people in the same map see each other.
- `Net.tick(dt)` sends your pose 15 times a second as 13 numbers (head position, head rotation, left hand, right hand) and smooths the poses it receives (`lerp` and `slerp`) so avatars don't jitter.
- Remote avatars come from `Engine.makeAvatar()`, the same function that draws you.

**Server, `server.js`**
- Gives each connection an id and remembers its room.
- Copies every pose message to the other people in that room. It never trusts big or malformed packets.
- Sends a `leave` message when someone disconnects so their avatar disappears.

## 4. Things you will want next (in order)

1. **Shared monster.** Right now each player runs their own monster. The standard fix is to make the server (or the first player in the room, the "host") run the monster and broadcast its position. Steps: move the `Monster` update into the host, send `{t:'m', x, z}` a few times a second, and have everyone else just place the mesh there and lerp it. Everyone else only sends who is nearest so the host can choose a target.
2. **Shared pickups.** When someone collects a relic, send `{t:'got', i}`; everyone hides relic `i` and counts it. Decide win and lose per room.
3. **Names and colours.** `hue` is already in the packet; add a name string and draw it above the head with `W.sign`.
4. **Voice chat.** Use WebRTC; the same WebSocket can carry the signalling messages (offer, answer, ICE).
5. **Cheating.** Relaying poses means a modified client could teleport. For a game with friends it is fine; for public play, make the server check the speed between packets (the `E.MAX_SPEED` limit) before forwarding.

## 5. Debugging checklist

- Page loads but nobody appears: open the browser console and check the `wss://` address matches the https address.
- "Mixed content" error: you used `ws://` on an `https://` page. Use `wss://`.
- Avatars jitter: raise the send rate in `Net.tick` or the smoothing factor `dt * 12`.
- Two players on different maps never see each other. That is intended.
