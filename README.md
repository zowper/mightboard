# Mightboard Games — Melinda's Whiteboard Party Box

> **Merry Christmas, Melinda!**  
> **Mightboard Games** (Melinda + Whiteboard!) is a complete **33-game tabletop party collection** crafted specifically for **12 dry-erase whiteboards**, **colored dry-erase markers**, **QR-linked printable cardstock rule cards**, and a **100% offline-ready companion web app**.

---

## Play & Install Live (Zero Computer Needed!)

Open **Mightboard Games** directly on any iPhone, iPad, Android phone, or tablet:

**Live Companion App:** **[https://zowper.github.io/mightboard/](https://zowper.github.io/mightboard/)**

### Install to Your Home Screen for 100% Offline Play
- **iPhone / iPad (Safari):** Open `https://zowper.github.io/mightboard/`, tap **Share** (square with ↑), then tap **Add to Home Screen**.
- **Android (Chrome):** Open `https://zowper.github.io/mightboard/`, tap the **⋮ Menu**, then tap **Install App** (or **Add to Home screen**).
- **Direct Card QR Codes:** Scan the QR code on the back of any printed rule card to jump straight into that game (`https://zowper.github.io/mightboard/#/game/<slug>`).

---

## What's Inside This Collection

| Folder | Purpose |
| :--- | :--- |
| **`app/`** | **Mightboard Games** — offline-friendly React + TypeScript PWA with bespoke interactive companions for all 33 games, universal 12-player Scorekeeper, Web Audio Timer, Pass-the-Phone Privacy Curtain, and Party Toolkit. |
| **`print/`** | Ready-to-print PDFs for 8.5"×11" US Letter cardstock (2-Up duplex rule cards with QR deep links + Bonus Party Toolkit Card #34, Full-Page edition, Festive Gift Cover & Printing Guide, and 33 individual 2-page game PDFs). |
| **`assets/artwork/`** | 34 bespoke modern mid-century Risograph cover illustrations (Christmas Gift Cover + all 33 games). |
| **`docs/`** | Verified 33-game master catalog (`GAME_CATALOG.json`) and human-readable rules guide (`GAME_RULES_MASTER.md`). |
| **`print_studio/`** | Automated Chromium PDF card generator if you ever want to tweak rules and re-render PDFs. |

---

## Optional: Run Locally on Home Wi-Fi

If you prefer running locally from a laptop:

```bash
./START_APP.sh
```

`START_APP.sh` installs dependencies and builds `app/dist/` automatically if needed (pass `--build` to force a fresh rebuild, or `--port 8080` for a custom port), then prints both your **Local URL** and **LAN Wi-Fi URL**.

---

## Printing the Cardstock Rule Cards (`print/`)

1. **Primary 2-Up Card Deck (`print/Melindas_Game_Cards_2Up_Duplex.pdf`)** — *Best for a compact tabletop deck!*
   - **Paper:** 80–110 lb (216–300 gsm) white or warm-ivory US Letter (`8.5" × 11"`) cardstock.
   - **Scale:** **100% / Actual Size** (do NOT select "Fit to Page").
   - **Duplex:** Double-sided, **Landscape — Flip on Short Edge** (front and back are mathematically mirrored so every back aligns cleanly with its front).
   - **Cut:** Make one straight vertical cut down the center trim ticks to create **two crisp 5.5" × 8.5" portrait cards** per sheet!
2. **Full-Page Binder Edition (`print/Melindas_Game_Cards_FullPage_8.5x11.pdf`)** — *Zero cutting required.*
   - Print double-sided **Portrait — Flip on Long Edge** at 100% scale.
3. **Cover & Game Directory (`print/Melindas_Gift_Cover_and_Printing_Guide.pdf`)**
   - 2-page front-and-back sheet with the **Mightboard Games** Christmas cover on the front and the welcome note, app QR code, and 33-game directory on the back.
4. **Individual Game Cards (`print/individual/01_back-to-back.pdf` … `33_word-bridges.pdf`)**
   - Standalone 2-page (front + back) 5.5"×8.5" PDFs for reprinting any single card.

---

## The 33-Game Roster

| # | Game | Players | Time | Mode | Highlights |
| :-: | :--- | :-: | :-: | :--- | :--- |
| 01 | **Back to Back** *(Back 2 Back)* | 2–10 | 15–25 min | Cooperative | 5 shuffled clue whiteboards + hidden-clue bonus shot |
| 02 | **Balderdash** | 3–10 | 30–40 min | Competitive | Invent fake definitions & spot absurd real truths |
| 03 | **Blank Slate** | 3–12 | 20–30 min | Competitive + Co-op | Match exactly 1 player on fill-in-the-blank word cues |
| 04 | **Boggle** | 2–12 | 15–20 min | Competitive | Official 4×4 & 5×5 letter-cube word hunt (unique words score!) |
| 05 | **Cartographers** | 1–12 | 25–35 min | Competitive | Cozy colored-marker kingdom mapping across 4 seasons |
| 06 | **Catch Phrase** | 4–12 | 15–25 min | Teams | Accelerating hot-potato buzzer word-passing frenzy |
| 07 | **The Chameleon** | 3–10 | 15–20 min | Hidden Role | 4×4 topic grid bluffing & social deduction |
| 08 | **Codenames** | 4–12 | 15–25 min | Teams + Co-op | Multi-word 5×5 Spymaster clues — dodge the Trapdoor! |
| 09 | **Cranium** *(Whiteboard Ed.)* | 4–12 | 30–45 min | Teams | Draw, hum, spell backwards & trivia — 100% clay-free! |
| 10 | **Cross Clues** | 2–8 | 10–15 min | Cooperative | Real-time 1-word coordinate clues on a shared word grid |
| 11 | **Decrypto** | 4–12 | 30 min | Teams | Retro team code transmission & rival interception |
| 12 | **Drawful** | 3–12 | 20–30 min | Competitive | Sketch bizarre secret prompts & bluff hilarious fake titles |
| 13 | **A Fake Artist Goes to New York** | 5–12 | 15–20 min | Hidden Role | 1 shared whiteboard, unique colored markers, 1 bluffing Fake |
| 14 | **Fishbowl** | 4–12 | 25–35 min | Teams | 3 escalating rounds: Describe → Charades → One Word |
| 15 | **Herd Mentality** | 4–12 | 15–25 min | Competitive + Co-op | Think with the herd & dodge the Pink Cow Penalty |
| 16 | **Invisible Ink** | 4–12 | 15–20 min | Teams + Co-op | Sun vs. Star detective letter-by-letter clues ("Freeze!") |
| 17 | **Just One** | 3–12 | 20 min | Cooperative | Write unique 1-word clues — identical clues vanish! |
| 18 | **Master Word** | 3–8 | 15–20 min | Cooperative | 7-round deduction funnel with a silent Guide |
| 19 | **Minute to Win It** | 2–12 | 20–35 min | Teams + Co-op | 60-second living-room stunts (Zero-Props & Household blueprints) |
| 20 | **MonsDRAWsity** | 3–12 | 20–30 min | Competitive + Co-op | 20-second silly doodle creature sketching in full color |
| 21 | **Pictionary** | 3–12 | 30–45 min | Teams + Co-op | Classic 60-second team sketching race |
| 22 | **Prove It!** | 3–12 | 20–30 min | Competitive | Countable stunt pitches & YES/NO crowd backing |
| 23 | **Qwixx** | 2–12 | 15–20 min | Competitive | Zero-downtime 6-colored-dice roll-and-write |
| 24 | **Railroad Ink** | 1–12 | 20–25 min | Competitive | Roll 4 route dice & sketch connected highways and railways |
| 25 | **Say Anything** | 3–12 | 25–30 min | Competitive + Co-op | Witty opinion prompts & picking the Judge's favorite |
| 26 | **Scattergories** | 2–12 | 25–30 min | Competitive + Co-op | 12 categories, 1 letter die, 3 frantic minutes |
| 27 | **Taboo** | 4–12 | 20–30 min | Teams | Describe target words while dodging 5 forbidden traps |
| 28 | **Taskmaster** | 3–12 | 25–40 min | Competitive | Wax-sealed absurd 2-minute creative tasks judged 5-4-3-2-1 |
| 29 | **Telestrations** | 4–12 | 20–30 min | Competitive + Co-op | Laugh-out-loud drawing & guessing telephone |
| 30 | **Top Ten** | 4–10 | 20–30 min | Cooperative | Rank hilarious answers along a secret 1–10 intensity scale |
| 31 | **Wavelength** | 2–12 | 30 min | Teams + Co-op | Tune into the same wavelength on an interactive spectrum dial |
| 32 | **Wits & Ventures** | 4–12 | 25–30 min | Competitive + Co-op | Numerical trivia & live multiplier whiteboard investing |
| 33 | **Word Bridges** | 2–12 | 20–30 min | Teams + Co-op | 3-2-1 partner word bridge convergence & Golden Keystones |

---

## Companion App Highlights

- **Live Multi-Phone Table Sync:** Host starts a 4-letter Room Code + QR code; up to 12 phones join instantly to share boards, lockstep timers, and live scores while receiving private roles, words, and numbers directly on their own screens.
- **Built-In Co-op Modes (18 of 33 Games!):** Adaptable Competitive & Team games (*Blank Slate*, *Codenames*, *Herd Mentality*, *Invisible Ink*, *Minute to Win It*, *MonsDRAWsity*, *Pictionary*, *Say Anything*, *Scattergories*, *Telestrations*, *Wavelength*, *Wits & Ventures*, and *Word Bridges*) include a one-tap, live-synced **Co-op Mode** toggle with custom scoring and team rank benchmarks.
- **Per-Game Leaderboards & Hall of Fame:** Smart per-game averages/rates (like 13-card normalized averages for *Just One*), difficulty filters, fun memory comments, 1-click Scorekeeper import, and offline `.json` backup.
- **Universal 12-Player Scorekeeper:** Editable player names, 12 dry-erase marker color badges matching your physical markers, Team Mode toggle, `+1/+2/+3/+5/-1` quick taps, custom delta, leader crown, undo history, auto-saved to `localStorage`.
- **Offline Party Timer:** Presets from 20s to 3m + custom duration, circular progress ring, synthesized Web Audio API warning ticks & game-show buzzer (zero audio files needed), live countdown indicator in the top nav.
- **Pass-the-Phone Privacy Curtain:** Tap-and-hold or tap-to-reveal lock screen for Solo single-device play when you aren't using a Live Table.
- **Party Toolkit:** 1–3 animated Dice Roller, Scorekeeper-backed Random First-Player Picker, Dry-Erase Color & Party Letter Spinner, and Coin Flip.
