<h1 align="center">Minesweeper</h1>

<p align="center">
  A modern Minesweeper for the browser: no-guessing boards, a hint solver, six colour themes,
  your own pictures, full keyboard play and a 1v1 race against a bot or a friend.
  <br>
  No account, no login, nothing to install for players.
</p>

<p align="center">
  <a href="https://github.com/wjNoah/minesweeper/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/wjNoah/minesweeper/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Angular 22" src="https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white">
  <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
  <img alt="Tested with Vitest" src="https://img.shields.io/badge/tested%20with-Vitest-6E9F18?logo=vitest&logoColor=white">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="screenshots/hero-dark.png">
    <img alt="An Intermediate board in progress, with flags on the mines that are already found" src="screenshots/hero-light.png" width="680">
  </picture>
</p>

<p align="center"><sub>Shown in your system's light or dark mode.</sub></p>

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [How to play](#how-to-play)
- [Game modes](#game-modes)
- [Customize](#customize)
- [On your phone](#on-your-phone)
- [1v1: a bot or a friend](#1v1-a-bot-or-a-friend)
- [Online 1v1 server (Cloudflare)](#online-1v1-server-cloudflare)
- [Online leaderboard](#online-leaderboard)
- [Dev stage](#dev-stage)
- [Quests](#quests)
- [Feedback](#feedback)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Testing](#testing)
- [Security notes](#security-notes)

## Features

- **Classic rules done right.** The first click is always safe, empty areas open automatically,
  numbers can be "chorded", and a counter and timer keep score. Best times are saved per
  difficulty.
- **Four difficulties.** Beginner 9×9 with 10 mines, Intermediate 16×16 with 40, Expert 30×16
  with 99, and a custom size.
- **No-guessing mode.** Every board can be solved with logic alone, checked by a real solver, so
  you never face a coin flip.
- **Hints.** One button shows a move that logic proves is right, or a flag that is wrong.
- **1v1 race.** Race a **bot** on your own device (three strengths, no network needed), or a
  **friend** anywhere with a 5-letter room code. Both play exactly the same board. No login.
  You can choose "lose on a mine" or a time penalty.
- **Make it yours.** Six colour themes (each in light and dark), your own background picture,
  your own block picture, and your own flag and mine.
- **Plays anywhere.** Mouse, trackpad, touch and keyboard (arrow keys or W A S D). Nothing needs a
  right-click or a long hold as the only way to do it, and the keys can be changed.
- **Accessible.** Every cell is a real button with a spoken label such as "row 3, column 5,
  flagged". Numbers are never shown by colour alone, text contrast meets WCAG AA (4.5:1), and
  animations switch off if your system asks for reduced motion.
- **Online leaderboard.** Join with just a nickname (no email, no password) and your wins on
  Beginner, Intermediate and Expert are ranked. The server replays every game before it counts.
- **Daily board.** One Intermediate board a day, the same for everyone, with one attempt, its own
  ranking, a streak of days won in a row, and a result to copy into a chat.
- **Private.** No email accounts and no tracking. Everything (settings, best times, pictures)
  stays in your browser. The only network traffic is a 1v1 match against a friend, feedback you
  choose to send, and the leaderboard once you join it.

## Quick start

You need Node 22.22.3, 24.15 or newer (`.nvmrc` pins 24).

```bash
npm install
npm start
```

Then open <http://localhost:4200>.

| Command             | What it does                                                 |
| ------------------- | ------------------------------------------------------------ |
| `npm start`         | Development server at `localhost:4200` with live reload.     |
| `npm run start:lan` | The same, but reachable from your phone on the same network. |
| `npm test`          | Runs all unit tests (Vitest) in watch mode.                  |
| `npm run build`     | Production build into `dist/minesweeper/browser`.            |

## How to play

Reveal every cell that has no mine. A number tells you how many of the 8 cells around it are
mines. Flag the cells you know are mines.

| Action                      | Mouse and trackpad                                                                                                    | Touch                    | Keyboard                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------- |
| **Reveal**                  | Click                                                                                                                 | Tap                      | `Enter` or `Space`                                 |
| **Flag**                    | Switch to **Flag** and click, or point at a cell and press `F`, or `Shift` + click, or right-click / two-finger click | Long press (about 0.4 s) | `F`                                                |
| **Chord** (open neighbours) | Click, double-click or `Shift` + click a number whose flags are all placed, or point at it and press `Space`          | Tap the number           | `Space` or `Enter` on the number                   |
| **Move the cursor**         | Point at a cell                                                                                                       | -                        | `Tab` into the board, then arrow keys or `W A S D` |
| **Hint**                    | **Hint** button                                                                                                       | **Hint** button          | `H`                                                |
| **Switch Reveal / Flag**    | **Reveal / Flag** switch                                                                                              | **Reveal / Flag** switch | `M`                                                |
| **New game**                | **New game** button                                                                                                   | **New game** button      | `R`                                                |

The keys for Reveal, Flag, Reveal/Flag, Hint and New game can be changed in **Settings →
Keyboard**: select an action, then press the new key. Arrow keys and `W A S D` always move the
cursor and `Enter` always reveals, so those cannot be reassigned.

<p align="center">
  <img alt="The Settings dialog scrolled to the Keyboard section, with a button for each rebindable key" src="screenshots/settings.png" width="380">
</p>

<table>
  <tr>
    <td width="50%"><img alt="A won beginner game in the Forest theme, with a green border and the message 'Cleared in 0:47. New best time.'" src="screenshots/win.png"></td>
    <td width="50%"><img alt="A lost beginner game in the dark Sunset theme: the mine you hit is red, the other mines are shown and the wrong flag is crossed out" src="screenshots/lose.png"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Win:</b> a green border and your time. Faster than your best? It is saved.</sub></td>
    <td align="center"><sub><b>Loss:</b> the mine you hit is red, all mines show, wrong flags are crossed out.</sub></td>
  </tr>
</table>

## Game modes

### No guessing

Turn it on under **Modes → Boards**. On your first click the game places the mines, then
**plays the board itself with a solver**. If the solver ever needs a guess, the board is thrown
away and a new one is tried (on Expert this usually takes a few tries and well under a second).
The solver only uses three rules that a person can use too:

1. **A single number:** if a number already has all its mines, the other neighbours are safe. If
   its hidden neighbours are exactly its remaining mines, they are all mines.
2. **Two overlapping numbers:** comparing two numbers that share cells proves cells safe or
   mined (this finds patterns like 1-2-1).
3. **The mine counter:** in the endgame, the number of mines left settles cells no number
   touches.

No-guessing games have their own best times, because they are easier than games with forced
guesses.

### Game modes

The **Modes** button next to New game picks how the next game is played. Three modes are unlocked
by beating the harder difficulties, and one by playing a lot:

| Mode         | What changes                                                                              | Unlocked by              |
| ------------ | ----------------------------------------------------------------------------------------- | ------------------------ |
| No flags     | Flags are switched off; every mine stays in your head                                     | Win an Intermediate game |
| Mirror       | Every click, right-click and key lands on the cell mirrored from left to right            | Win an Intermediate game |
| Fog          | Numbers fade 2.5 seconds after they open; point at, focus or press a cell to see it again | Win an Expert game       |
| Bouncy flags | Flags wiggle, and every 6 seconds one hops to a hidden cell next to it                    | Finish 25 games          |

On phones and tablets, Fog fades numbers to a faint shadow instead of hiding them, because there
is no pointer to hover with. Choosing a mode starts a new game. Best times count in Normal only, and 1v1 rounds always play
Normal.

### Hints

The **Hint** button uses the same solver, but only looks at what you can see (revealed numbers
and the mine count, never your flags, which might be wrong). It shows, in this order:

1. a flag that is proven wrong,
2. a cell that is proven safe,
3. a mine you have not flagged yet,
4. or says honestly that only a guess is left.

A win with hints does not count for best times.

## Customize

Everything visual lives in one place, the **Customize** button (palette icon). It is separate
from Settings, which holds gameplay and keys.

<p align="center">
  <img alt="An Intermediate board with a sunset landscape as page background, an aurora picture spread over the hidden blocks, and custom pennant flags" src="screenshots/custom-look.png" width="680">
</p>

<p align="center"><sub>Slate theme with a custom background, a block picture spread over the whole board, and a custom flag.</sub></p>

<table>
  <tr>
    <td width="50%"><img alt="The Customize dialog with six theme cards, light or dark mode and cell size" src="screenshots/customize-themes.png"></td>
    <td width="50%"><img alt="The Customize dialog with block, flag and mine pictures and a live preview" src="screenshots/customize-pictures.png"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Six themes</b> that colour both the board and the page, plus light/dark mode and three cell sizes.</sub></td>
    <td align="center"><sub><b>Your own pictures</b> for the blocks, flag and mine, with a live preview that uses the real cell.</sub></td>
  </tr>
</table>

- **Theme:** Classic, Ocean, Forest, Sunset, Lavender or Slate. Every colour pair meets 4.5:1
  contrast in light and dark mode.
- **Display:** light, dark or follow the system, and three cell sizes.
- **Background picture:** your own image behind the game.
- **Block picture:** your own image on the hidden blocks, either on **each block** or spread across
  the **whole board**.
- **Flag and mine:** your own pictures instead of the built-in drawings. A picture with a
  transparent background works best.
- **Reset look** restores everything (it asks you to click twice, because it deletes your
  pictures).

Pictures are shrunk in your browser, saved only on your device and never uploaded. PNG, JPEG, WebP
and GIF up to 15 MB are accepted (no SVG).

## On your phone

The layout adapts to small screens. Cells grow to at least 32 px (up to 40 px, or larger with the
cell size setting), the Beginner board always fits, and Expert scrolls sideways instead of
shrinking the cells. A long press flags a cell, with a short vibration if your phone supports it.

<table>
  <tr>
    <td align="center" width="33%"><img alt="A Beginner game on a phone in dark mode with the Ocean theme" src="screenshots/phone.png" width="260"></td>
    <td align="center" width="33%"><img alt="A 1v1 race on a phone: progress bars for both players" src="screenshots/phone-1v1-race.png" width="260"></td>
    <td align="center" width="33%"><img alt="The phone result screen of a 1v1 round: 'You won'" src="screenshots/phone-1v1-win.png" width="260"></td>
  </tr>
  <tr>
    <td align="center"><sub>A normal game</sub></td>
    <td align="center"><sub>A 1v1 race</sub></td>
    <td align="center"><sub>The result</sub></td>
  </tr>
</table>

## 1v1: a bot or a friend

Click **1v1** and race on **exactly the same board**, against the computer or another person.
The rules are the same for both: the first to clear the board wins (or, with the time penalty,
the lowest time).

### Against a bot

Pick **Play against a bot**, choose a strength and the rules, and start. The bot runs on your own
device, so this works anywhere, even offline.

<table>
  <tr>
    <td width="45%"><img alt="The bot lobby: strength Easy, Medium or Hard, and the round rules" src="screenshots/bot-lobby.png"></td>
    <td width="55%"><img alt="A race against the bot: your progress and the bot's progress side by side" src="screenshots/bot-race.png"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Choose how strong the bot is.</b></sub></td>
    <td align="center"><sub><b>The race:</b> the bot plays its own copy of the board in real time.</sub></td>
  </tr>
</table>

| Strength | Plays like…      | Typical time (Beginner / Intermediate / Expert) | Mistakes                   |
| -------- | ---------------- | ----------------------------------------------- | -------------------------- |
| Easy     | a casual player  | about 40 s / 3 min / 8 min                      | now and then clicks a mine |
| Medium   | a regular player | about 20 s / 1.7 min / 4.5 min                  | rarely slips               |
| Hard     | a strong player  | about 12 s / 50 s / 2.2 min                     | never careless             |

The bot is not a cheat: it uses the **same solver as the Hint button**, so it only knows what is
visible on its own board. It opens proven cells, flags proven mines, has to guess when nothing can
be proven, and weaker bots sometimes slip. Each move takes a slightly different time, so it feels
like a person rather than a machine.

### Against a friend

Race a friend on **exactly the same board**, on any network: Wi-Fi, mobile data, school or home.
One of you creates a room and tells the other a **5-letter code**. No account and no login.

<table>
  <tr>
    <td width="45%"><img alt="The 1v1 lobby: connected, with rules for difficulty, no guessing, and a time penalty of 10 seconds per mine" src="screenshots/1v1-lobby.png"></td>
    <td width="55%"><img alt="A 1v1 race on a laptop: your progress against your opponent's, with one mine hit" src="screenshots/1v1-race.png"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>The host picks the rules.</b></sub></td>
    <td align="center"><sub><b>The race:</b> live progress for both players.</sub></td>
  </tr>
</table>

**Rules.** The host chooses them; the guest sees them but cannot change them.

| Setting             | Options                                  | Default  |
| ------------------- | ---------------------------------------- | -------- |
| Difficulty          | Beginner, Intermediate, Expert           | Beginner |
| No guessing         | On / Off                                 | On       |
| When you hit a mine | **Defeat** or **Time penalty**           | Defeat   |
| Penalty per mine    | +5 s, +10 s, +20 s, +30 s (penalty only) | +10 s    |

- **Defeat:** a mine loses the round at once. Otherwise the first to clear the board wins.
- **Time penalty:** a hit mine stays marked in red and the seconds are added to your time. The
  game goes on and the **lowest total time wins**. Once your time passes a finished opponent's,
  you can no longer win.
- **Fair start:** the host creates the board and sends the exact mine positions, and both players
  start from the same opening, so nobody has to guess the first click.

<details>
<summary><b>How to start a match</b></summary>

1. **Host:** click **1v1**, then **Create a room**. A code such as `K7XPM` appears.
2. Tell your friend the code (say it, or use **Copy** / **Share**).
3. **Guest:** click **1v1**, then **Join a room**, type the code and press **Join**. Upper or
   lower case doesn't matter. Both screens now say **Connected**.
4. **Host:** choose the rules and click **Start round**. After a 3-2-1 countdown the race begins.
5. Afterwards the host can click **Play again** (or **Rules** to change them), and the guest can
   click **Ask for rematch**. **Leave** ends the match for both.

A room lasts as long as both players stay. Rematches use the same room. If the host loses the
connection while waiting (for example by switching to a chat app on a phone), the game gets back
into the same room by itself, with the same code. Codes never contain
`0`, `O`, `1`, `I` or `L`, so they can't be misread.

</details>

<details>
<summary><b>Troubleshooting</b></summary>

| Message                                   | What it means                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| "There is no room with this code"         | A typo, or the host left. Check the code, or let the host create a new room.                                 |
| "This room already has two players"       | Someone else joined first. The host can create a new room.                                                   |
| "Could not reach the game server"         | No internet, or a network that blocks it. On the published site it can also mean the daily limit is used up. |
| "Online play has reached its daily limit" | The free Cloudflare plan is used up for today. It resets at 00:00 UTC. Play the bot meanwhile.               |
| "Nobody joined for 15 minutes"            | The waiting room closes by itself. Create a new one.                                                         |
| Only "Play against a bot" is shown        | The relay address is not filled in yet. See [Online 1v1 server](#online-1v1-server-cloudflare).              |

</details>

## Online 1v1 server (Cloudflare)

Two browsers can't find each other on the internet by themselves, so a tiny **relay** passes
the messages between them. It lives in [`relay/`](relay) (about 150 lines) and runs on
**Cloudflare Workers** with **Durable Objects**: one small instance per room, which Cloudflare
starts close to the first player. The relay knows nothing about Minesweeper; all game logic
stays in the browsers.

```
Player A  ──WebSocket──►  room K7XPM (Cloudflare)  ◄──WebSocket──  Player B
```

### Setting it up (once, about 10 minutes)

You need a free Cloudflare account; no credit card.

1. **Create an account** at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up)
   and confirm your email.
2. **Pick your workers.dev subdomain:** in the dashboard open **Workers & Pages**. The first time,
   Cloudflare asks for a subdomain (for example `noah`). Your relay will be at
   `minesweeper-relay.<subdomain>.workers.dev`.
3. **Allow your website:** in [`relay/wrangler.jsonc`](relay/wrangler.jsonc), add your Netlify
   address to `ALLOWED_ORIGINS`, separated by a comma:
   ```jsonc
   "ALLOWED_ORIGINS": "http://localhost:4200,https://your-site.netlify.app"
   ```
   Add your own domain too if you have one. Other websites can't use your relay.
4. **Log in and deploy** from a terminal (Wrangler is Cloudflare's command-line tool; `npx`
   downloads it, nothing is added to the project):
   ```bash
   cd relay
   npx wrangler@4 login     # opens the browser: click Allow
   npx wrangler@4 deploy    # prints https://minesweeper-relay.<subdomain>.workers.dev
   ```
5. **Tell the game where the relay is**, with `wss://` instead of `https://`:
   - [`src/environments/environment.ts`](src/environments/environment.ts):
     `relayUrl: 'wss://minesweeper-relay.<subdomain>.workers.dev'`
   - [`netlify.toml`](netlify.toml): replace `YOUR-SUBDOMAIN` in `connect-src` (otherwise the
     browser blocks the connection).
6. **Commit and push.** After Netlify has deployed, open the site on two devices and play.

After changing `ALLOWED_ORIGINS` or anything in `relay/src`, run `npx wrangler@4 deploy` again.
**Logs and usage:** dashboard → **Workers & Pages** → `minesweeper-relay` → Metrics / Logs.

### Trying it locally

Run the relay and the game side by side; `npm start` connects to the local relay
automatically (see [`environment.development.ts`](src/environments/environment.development.ts)):

```bash
cd relay && npx wrangler@4 dev    # terminal 1: the relay on http://localhost:8787
npm start                         # terminal 2: the game on http://localhost:4200
```

Open `http://localhost:4200` in two browser windows, create a room in one and join in the other.
No Cloudflare account is needed for this.

### What it costs

Free for a school project, and cheap even if it gets popular. On the free plan a round uses
about 7 (Beginner) to 30 (Expert) of the 100,000 requests per day, so roughly **5,000 to 15,000
rounds per day** fit. When the limit is reached, new rooms fail until 00:00 UTC; nothing is ever
billed on the free plan. The paid plan starts at $5 per month.

It stays this cheap because of three choices:

- The relay uses the **WebSocket Hibernation API**: between messages a room sleeps and costs
  nothing. It has no timers.
- The game sends its progress **at most twice a second**, not after every click.
- Keep-alive pings are answered by Cloudflare itself (free) without waking the room.

### Protection against misuse

- Only the websites in `ALLOWED_ORIGINS` may connect from a browser.
- A room holds at most two players; room codes are random and unpredictable.
- Only the host who made a room can return to it, using a secret key only that browser knows.
- Messages over 10,000 characters, or more than 60 in 10 seconds, close the connection.
- Each browser still checks every message from the opponent before using it.

## Online leaderboard

The podium button in the header (next to 1v1) opens the leaderboard. After a win that would
count, players who haven't joined see a short invitation under the board. Nothing is sent to the
server until a player joins with a nickname.

### Signing up without an account

- **Joining** asks only for a nickname (3 to 16 characters, unique, swear words, slurs and
  Nazi terms from `src/app/models/blocked-words.ts` are blocked, also written as "sh1t" or
  "f.u.c.k"). The server creates a random 20-character **secret key** and sends it back once.
- The game keeps the key in the browser. The database stores only its **SHA-256 hash**, like a
  password, so a leaked database reveals no keys.
- **Another device:** Leaderboard → Transfer code shows the key as `ABCD-EFGH-JKMN-PQRS-TUVW`.
  Typing it on another device plays as the same name there. Lose the code and the browser data,
  and the profile is gone (the times stay until removed by hand, see below).
- **Leave** deletes the nickname and all its times on the server.

### Why scores can't simply be sent in

The game runs in the browser, so a score that the browser just reports could be anything. So:

1. When a game is set up, the game asks the server for a **seed**. The mines are placed from that
   seed with a seeded random generator ([`ranked-replay.ts`](src/app/services/ranked-replay.ts)),
   so the server can rebuild the same board.
2. The game records every move (reveal, flag, chord) with its time.
3. After a win, it sends the moves. The server **plays the game again** with the game's own rule
   functions ([`board-logic.ts`](src/app/services/board-logic.ts)), which the Worker imports from
   `src/`. Only a real win on that board counts.
4. The server also checks the time: the game can't have taken longer than the server's own clock
   since the seed, the time must match the last move, and the moves can't be faster than a person
   can click. Each seed counts once.

A no-guessing board is rebuilt from the number of boards the generator tried, without running the
solver again, so a check stays within Cloudflare's free limit of 10 ms of computing per request.

**What this doesn't stop:** a program that plays the game itself. The browser knows the board, so
a bot could solve it quickly. Stopping that would need the server to hide the mines and answer
every click, which makes every click wait for the network.

Only games won alone, on Beginner, Intermediate or Expert, in the Normal mode and without hints
count. No-guessing games have their own boards, like the best times.

### Setting it up (once)

The leaderboard runs in the same Worker as the 1v1 relay (`/api/...`, see
[`relay/src/leaderboard.ts`](relay/src/leaderboard.ts)) and keeps its data in **D1**, Cloudflare's
SQLite database (free plan: 5 GB, 100 000 writes a day).

```bash
cd relay
npx wrangler@4 d1 create minesweeper-leaderboard
```

Paste the `database_id` it prints into [`relay/wrangler.jsonc`](relay/wrangler.jsonc) (it says
`PASTE-THE-ID-FROM-wrangler-d1-create`), then create the tables and deploy:

```bash
npx wrangler@4 d1 migrations apply minesweeper-leaderboard --remote
npx wrangler@4 deploy
```

The game finds the leaderboard at `leaderboardUrl` in
[`environment.ts`](src/environments/environment.ts) (the relay's address with `https://`), and
[`netlify.toml`](netlify.toml) allows it in `connect-src`. An empty `leaderboardUrl` hides the
leaderboard.

**Locally:** run `npx wrangler@4 d1 migrations apply minesweeper-leaderboard --local` once, then
`npx wrangler@4 dev` as for the relay. `npm start` uses `http://localhost:8787`.

### Removing a name or a time by hand

Dashboard → **Storage & Databases** → **D1** → `minesweeper-leaderboard` → Console:

```sql
SELECT id, nickname FROM players WHERE nickname LIKE '%word%';
DELETE FROM best_times WHERE player_id = 'the-id';
DELETE FROM daily_results WHERE player_id = 'the-id';
DELETE FROM players WHERE id = 'the-id';
```

### Daily board

**Daily** in the difficulty bar opens the board of the day: Intermediate (16 × 16, 40 mines),
solvable without guessing, the same for everyone. A new board starts at midnight German time
(Europe/Berlin). Daily #1 was 17 December 2026.

- **Same board for everyone.** Normally the mines are placed after the first click, so every first
  click makes a different board. On the daily board everyone starts by opening the outlined cell in
  the middle (row 9, column 9); the timer starts with it. Other cells can't start the run.
- **A secret seed per day.** The seed is `HMAC-SHA256(DAILY_SECRET, date)`
  ([`relay/src/daily.ts`](relay/src/daily.ts)). Without the secret, nobody can work out tomorrow's
  board from the code. The first request of a day runs the no-guessing generator (Intermediate
  needs about 1 to 4 ms) and stores the seed and the number of tries in `daily_boards`; after
  that the game rebuilds the board from them, like a ranked game.
- **One attempt.** For joined players, the run counts as soon as the start cell opens. Losing, or
  closing the page, uses up the day. After that, New game plays the same board again as practice,
  which isn't sent. Guests can play the board too, but aren't ranked.
- **Checked like ranked games.** The server replays the moves on the day's board and checks the
  time against its own clock from the moment the run started.
- **Streak:** days won in a row. Today counts as open until it is lost, so a streak doesn't break in
  the morning. A loss or a missed day ends it.
- **Copy result** puts a short text on the clipboard: day, time, place and streak.

**Limit:** someone can look at the board as a guest (or with a second nickname) before playing it
with their main name. Stopping that would need real accounts.

**Setting it up:** the daily board needs one secret and the second migration:

```bash
cd relay
npx wrangler@4 secret put DAILY_SECRET
npx wrangler@4 d1 migrations apply minesweeper-leaderboard --remote
npx wrangler@4 deploy
```

For `secret put`, type any long random text (for example from `openssl rand -hex 32`) and keep it
private; changing it later only changes boards that haven't been made yet. **Locally**, put a
line `DAILY_SECRET=anything` in `relay/.dev.vars` (ignored by git) and apply the migrations with
`--local`.

### Privacy

Stored on the server: the nickname, the hash of the key, each player's best time per board with
its date, each daily run (day, start, result, time), and seeds of unfinished games (deleted after
a day). No email, no IP address in the
database, no tracking. Cloudflare's rate limiter sees IP addresses to block scripts (at most 120
requests a minute from one address), but doesn't keep them for the leaderboard.

## Dev stage

Changes go to a test site first, and only reach minesweeperduel.com when they work there.

| Branch        | Published at                                    | Who sees it           |
| ------------- | ----------------------------------------------- | --------------------- |
| `main`        | https://minesweeperduel.com                     | everyone              |
| `dev`         | https://dev--sweepduel.netlify.app              | you (not on Google)   |
| pull requests | https://deploy-preview-N--sweepduel.netlify.app | you, per pull request |

How a change moves:

1. Work on a feature branch, as before.
2. Merge it into `dev` and push. Netlify publishes the dev site in about a minute.
3. Try it there, also on your phone.
4. When it is good, merge `dev` into `main` (a pull request from `dev` to `main`). That is the
   real deploy.

What is different on the dev site:

- It sends a `noindex` header, so search engines leave it out (`[context.branch-deploy]` in
  [`netlify.toml`](netlify.toml)). Its pages also name minesweeperduel.com as the real address.
- Visits are not counted in the statistics (`data-domains` on the Umami script in
  [`src/index.html`](src/index.html)).
- Online 1v1 with a friend only works on the real site (the relay accepts only the addresses in
  `ALLOWED_ORIGINS`). 1v1 against the bot works everywhere.
- Progress, best times and settings are stored per address, so the dev site starts empty.

## Quests

The trophy button in the header opens a list of quests, like "Win an Expert game" or "Win 3
games in a row". Each shows its progress, and a short message appears when one is done. Progress
is saved in the browser.

Every quest unlocks something: a theme, a game mode (see [Game modes](#game-modes)) or both. The
six original themes are free for everyone.

| Quest                                 | Unlocks                        |
| ------------------------------------- | ------------------------------ |
| First sweep (first win)               | Blueprint theme                |
| Getting the hang of it (10 wins)      | Candy theme                    |
| Moving up (Intermediate win)          | No flags and Mirror modes      |
| Expert (Expert win)                   | Fog mode                       |
| Quick hands (Beginner under 30 s)     | Arcade theme                   |
| Pure logic (no-guessing win, no hint) | Chalkboard theme               |
| No flags needed (win without a flag)  | Cat Café theme                 |
| Hot streak (3 wins in a row)          | Neon Nights theme              |
| Chord player (50 chords)              | Notebook theme                 |
| Regular (25 games)                    | Royal theme, Bouncy flags mode |
| Veteran (50 games)                    | OG theme                       |
| Beat the bot                          | Terminal theme                 |
| Machine breaker (beat the Hard bot)   | Lava theme                     |
| Duelist (beat a friend)               | Galaxy theme                   |

These themes set every color themselves, text and numbers too, and some draw their own background
in CSS or use their own font for the numbers. Every number keeps 4.5:1 contrast. Locked themes show
the quest that unlocks them in Customize.

- Custom boards don't count, so a tiny board with one mine can't complete quests.
- 1v1 wins count for the 1v1 quests only, and only once both results are in.
- The rules are pure functions in [`quest.model.ts`](src/app/models/quest.model.ts): each quest
  takes its progress and a game result and returns the new progress. A new quest is one entry
  in that list.

## Feedback

**Send feedback** at the bottom of the page opens a short form: Bug, Idea or Other, a message and
an optional email. It is sent to [Netlify Forms](https://docs.netlify.com/forms/setup/), so it needs
no server of its own and no account for players.

Setting it up (once):

1. In Netlify, open _Forms_ and click _Enable form detection_.
2. Deploy once more. Netlify finds the hidden form in `src/index.html` during the deploy.
3. Messages now appear under _Forms_ → `feedback`. To also get an email for each one, add a form
   notification under _Project configuration_ → _Notifications_.

The form only works on the deployed site. With `npm start` it shows "could not be sent", because
the development server has no Netlify behind it.

## Project structure

```
src/
├── app/
│   ├── models/            Data shapes and pure rule functions (no Angular)
│   │   ├── cell.model.ts        one cell: position, mine, revealed, flagged, neighbour count
│   │   ├── game.model.ts        difficulties, game status, custom-size limits
│   │   ├── settings.model.ts    settings, key bindings and their validation
│   │   ├── appearance.model.ts  colour theme list
│   │   ├── match.model.ts       1v1 rules, messages, who wins, message validation
│   │   ├── feedback.model.ts    the feedback form: checks and how it is sent
│   │   ├── quest.model.ts       the quests and how a game result moves them on
│   │   ├── game-mode.model.ts   the game modes and where Mirror sends a move
│   │   ├── leaderboard.model.ts nicknames, transfer codes, ranked boards (blocked-words.ts)
│   │   ├── daily.model.ts       the daily board: dates in German time, day numbers, streak
│   │   ├── bot.model.ts         the three bot strengths
│   │   └── navigation.ts        arrow keys and W A S D to cursor steps
│   ├── services/          State (signals) and logic
│   │   ├── board-logic.ts       pure board functions: mines, flood fill, flag, chord, win/lose
│   │   ├── solver.ts            no-guessing boards and hints
│   │   ├── ranked-replay.ts     seeded mines and the server's check of a ranked game
│   │   ├── leaderboard.service.ts  joining, seeds, sending wins, loading the lists
│   │   ├── daily.service.ts     the daily board: loading it, the attempt, the result
│   │   ├── game.service.ts      the game state, timer and rules in one place
│   │   ├── best-times.service.ts, settings.service.ts, appearance.service.ts
│   │   ├── match.service.ts     the 1v1 round: countdown, race, result, rematch
│   │   ├── match-transport.ts   what an opponent must offer (a person or the bot)
│   │   ├── connection.service.ts, room-code.ts   a person online, through the relay
│   │   ├── feedback.service.ts  sends the feedback form to Netlify
│   │   ├── quest.service.ts     quest progress, saved in the browser
│   │   ├── bot.ts, bot-opponent.ts               the bot: its moves, and playing in real time
│   │   └── image-resize.ts      shrinks uploaded pictures
│   └── components/        Display only: they show state and emit events
│       ├── board, cell, game-header, difficulty-picker, controls-hint
│       ├── settings-dialog, customize-dialog, picture-picker
│       ├── match-dialog, match-bar
│       ├── feedback-dialog, quests-dialog, quest-toast, modes-dialog
│       └── leaderboard-dialog, leaderboard-panel   the leaderboard and its profile box
├── _board-themes.scss     the six colour themes (light and dark)
├── _dialog.scss           shared look of the dialogs
└── styles.scss            design tokens, dark mode, shared controls
├── environments/          where the 1v1 relay is (published site and npm start)
public/early-theme.js      applies your saved look before the first paint (no flash)
relay/                     the 1v1 relay and the leaderboard on Cloudflare (Worker, Durable
                           Object, D1); migrations/ holds the database tables
netlify.toml               deployment settings and security headers
```

## How it works

- **Components are dumb, the service holds the logic.** Components show state and emit events
  such as "reveal" or "flag". `GameService` keeps the game in Angular **signals**, and every
  component uses `OnPush` change detection.
- **The board logic is pure.** `board-logic.ts` has no Angular in it: functions take a grid and
  return a new one, which makes them easy to test and explain.
  - Mines are placed _after_ the first click, never on the clicked cell or its neighbours
    (a Fisher-Yates shuffle over the allowed cells).
  - Empty areas open with an **iterative flood fill** that uses an explicit stack, so a huge empty
    board cannot overflow the call stack.
  - **Chording** opens all neighbours of a number once its flags match the number.
- **The solver** (`solver.ts`) powers both no-guessing boards (generate, solve, retry) and hints
  (find the next provable move). It is a few small rules, not a search.
- **The bot is just another opponent.** The match service talks to its opponent through a small
  interface (`MatchTransport`). A person's device and the bot both implement it and send the same
  messages, so countdown, progress, results and rematches work identically. The bot's moves come
  from pure functions in `bot.ts` (choose a move, apply it, how long it takes).
- **1v1 against a person** goes through the relay over a WebSocket. The relay only passes
  messages on; both browsers run the match logic. Messages are plain JSON and are checked before
  use.
  `decideOutcome` is a pure function that both devices run on the same two results.
- **Looks are CSS variables.** Each theme is a set of colour tokens in `_board-themes.scss`.
  Your pictures are stored as data URLs and handed to the CSS through variables.
- **Strict TypeScript, no `any`**, and no libraries beyond Angular itself.

## Testing

```bash
npm test
```

runs the unit tests with Vitest (add `-- --watch=false` for a single run). They cover:

- **The rules:** mine placement, first-click safety, neighbour counts, flood fill, flagging,
  chording, win and lose, the timer and best times.
- **The solver and the bot:** no-guessing boards, hints, logic-only solving, guessing and slips,
  and playing a whole round in real time.
- **1v1:** who wins, message checks against a modified opponent, the match flow with a fake
  connection, room codes, and the connection with a fake WebSocket (lost connections, reconnecting).
- **Every way to play:** click, Shift + click, right-click, long press, double-click and the full
  keyboard, tested on the real components, along with the screen-reader labels.
- **Settings, looks and feedback:** key rebinding, themes, pictures, the feedback form, and what
  happens when browser storage is full or blocked.

```bash
npm run test:relay
```

tests the relay over real WebSockets on Cloudflare's local runtime: pairing, limits, a host coming
back, and rooms waking up from hibernation. It takes about a minute, and `npx` downloads Wrangler
the first time. It needs no Cloudflare account.

[GitHub Actions](.github/workflows/ci.yml) runs the unit tests, a production build and `npm audit`
on every pull request.

## Security notes

The game has no email accounts and talks to only one server, the Cloudflare Worker (1v1 relay
and leaderboard), so there is little to attack. The few places that take outside data are checked:

- **The leaderboard** only accepts the game's own website, limits each address to 120 requests a
  minute, checks every nickname, and replays every game before saving a time (see
  [Online leaderboard](#online-leaderboard)). Keys are stored as SHA-256 hashes, and every
  database query uses bound parameters, never pieced-together SQL.

- **The relay** only accepts the game's own website, two players per room, and small messages
  at a normal pace (see [Protection against misuse](#protection-against-misuse)). The page's
  Content-Security-Policy allows no other server.
- **1v1 messages** from the opponent must be whole numbers in a sane range and fit the board; the
  opponent cannot crash the game with bad positions. A modified browser can still lie about its
  time, which is fine for playing with friends.
- **Feedback** goes to Netlify Forms and contains only what the player types. The email field is
  optional, and a hidden trap field plus Netlify's spam filter keep most bots out. An email address
  is personal data, so delete messages you no longer need.
- **Pictures** are limited to PNG, JPEG, WebP and GIF up to 15 MB (no SVG), are re-encoded in the
  browser, and are saved as plain base64 data that is checked again whenever it is read.
- **Everything else is stored in the browser only** (`localStorage`): settings, best times,
  pictures, and the leaderboard key once you join.
- `npm run start:lan` opens the _development_ server to your network. Use it only on a network you
  trust, and not for the public site.
