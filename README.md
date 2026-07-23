# ENTREPRENEURIALISM

Playable recreation of [Jarrad Grigg’s viral clip](https://x.com/jarradgrigg/status/2079847535485841734) — *"This is what entrepreneurialism feels like."*

## Play now

**→ [https://hojjatazimi.github.io/entrepreneurialism/](https://hojjatazimi.github.io/entrepreneurialism/)**

(Works on phone and desktop. First visit asks for your name.)

## Goal

**Clear every yellow tile.**

You can only reach the tiles by sending the ball **through the L-shaped tunnel**. From the pit below, the yellow field is a solid ceiling — bounce off it, aim for the tunnel mouth on the left.

## Controls

| Input | Action |
|-------|--------|
| Mouse / touch | Move paddle |
| ← → or A/D | Move paddle |
| Space / tap | Start or restart |
| R | Restart |

## How to play

1. Bounce the white ball with the orange paddle (straight-line physics, no gravity).
2. Angle it into the **tunnel entrance** (gap in the field floor on the left).
3. The ball travels up, then right, and exits into the yellow field.
4. There it **destroys yellow tiles** on contact and keeps bouncing.
5. Catch power-ups that drop: `+3` / `x3` scale up, `−` hurts, `||3` widens the paddle.
6. Miss every ball → **burned out**. Clear the field → **you scaled**.

## Run locally

```bash
# static (enough to play)
open index.html

# optional local server (for optional Grok TTS welcome)
cp .env.example .env   # add XAI_API_KEY if you want voice
node server.mjs
open http://localhost:3847
```

Single-file HTML5 Canvas game — no build step for basic play.
