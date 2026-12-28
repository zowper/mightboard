# Mightboard Games — Melinda's Whiteboard Party Box

> **Merry Christmas, Melinda!**  
> **Mightboard Games** (Melinda + Whiteboard!) is a complete **34-game tabletop party collection** crafted specifically for **12 dry-erase whiteboards**, **colored dry-erase markers**, **QR-linked printable cardstock rule cards**, and a **100% offline-ready companion web app**.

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
| **`app/`** | **Mightboard Games** — offline-friendly React + TypeScript PWA with bespoke interactive companions for all 34 games, universal 12-player Scoreboard, Hall of Fame, Web Audio Timer, Pass-the-Phone Privacy Curtain, Live Multi-Phone Table, and Party Toolkit. |
| **`app/public/artwork/`** | **Canonical git-tracked app artwork** — 34 bespoke modern mid-century Risograph `.webp` game covers (`864×1152`) plus `gift-cover.webp`. |
| **`docs/`** | Verified 34-game single-source-of-truth catalog (`GAME_CATALOG.json`) and human-readable rules guide (`GAME_RULES_MASTER.md`). |
| **`print_studio/`** | Automated Chromium PDF card generator (`npm run build` to regenerate PDFs in `print/`, `npm run smoke` for a quick 2-up mock check, and `node verify_qr_pdfs.mjs` to decode-check all 35 QR codes). |
| **`scripts/`** | Catalog schema, glossary, Co-op parity, and visual-drift validator (`node scripts/sync_and_lint_catalog.mjs --check`). |
| **`print/`** | *(Gitignored generated output)* Ready-to-print PDFs for 8.5"×11" US Letter cardstock (2-Up duplex rule cards across 17 double-sided sheets = 34 game cards with QR deep links, Full-Page edition, Festive Gift Cover & Printing Guide, and 34 individual 2-page game PDFs). Regenerate locally anytime via `print_studio/`. |
| **`assets/artwork/`** | *(Gitignored duplicate PNG archive)* 35 high-resolution PNG cover illustrations (`gift-cover.png` + all 34 games); canonical web assets are tracked in `app/public/artwork/`. |

---

## Optional: Run Locally & Development Scripts

If you prefer running locally from a laptop:

```bash
./START_APP.sh
```

`START_APP.sh` installs dependencies and builds `app/dist/` automatically if needed (pass `--build` / `-b` to force a fresh rebuild, or `--port` / `-p 8080` for a custom port), then prints both your **Local URL** and **LAN Wi-Fi URL**.

### Useful Repository Scripts
- **Catalog & Glossary Lint:** `node scripts/sync_and_lint_catalog.mjs --check` (or `cd app && npm run lint:catalog`)
- **Companion App (`app/`):** `npm run dev` · `npm run build` (`tsc -b && vite build`) · `npm run preview`
- **Print Studio (`print_studio/`):** `npm run build` (`node build_cards.mjs`) · `npm run smoke` (`node build_cards.mjs --mock`) · `node verify_qr_pdfs.mjs`

---

## Printing the Cardstock Rule Cards (`print/`)

> **Note:** Generated PDFs in `print/` (and duplicate PNG archives in `assets/artwork/`) are intentionally gitignored to keep the repository lean. Regenerate the complete print deck anytime with:
> ```bash
> cd print_studio && npm run build
> node verify_qr_pdfs.mjs
> ```

1. **Primary 2-Up Card Deck (`print/Melindas_Game_Cards_2Up_Duplex.pdf`)** — *Best for a compact tabletop deck!*
   - **Paper:** 80–110 lb (216–300 gsm) white or warm-ivory US Letter (`8.5" × 11"`) cardstock.
   - **Scale:** **100% / Actual Size** (do NOT select "Fit to Page").
   - **Duplex:** Double-sided, **Landscape — Flip on Short Edge** (front and back are mathematically mirrored so every back aligns cleanly with its front).
   - **Cut:** Make one straight vertical cut down the center trim ticks to create **two crisp 5.5" × 8.5" portrait cards** per sheet!
2. **Full-Page Binder Edition (`print/Melindas_Game_Cards_FullPage_8.5x11.pdf`)** — *Zero cutting required.*
   - Print double-sided **Portrait — Flip on Long Edge** at 100% scale.
3. **Cover & Game Directory (`print/Melindas_Gift_Cover_and_Printing_Guide.pdf`)**
   - 2-page front-and-back sheet with the **Mightboard Games** Christmas cover on the front and the welcome note, app QR code, and 34-game directory on the back.
4. **Individual Game Cards (`print/individual/01_back-to-back.pdf` … `34_word-bridges.pdf`)**
   - Standalone 2-page (front + back) 5.5"×8.5" PDFs for reprinting any single card.

---

## The 34-Game Roster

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
| 27 | **Smug Owls** | 3–12 | 20–30 min | Competitive | 89 Riddle + 17 Conjunction cards, table-slap race & Smug Owl judging |
| 28 | **Taboo** | 4–12 | 20–30 min | Teams | Describe target words while dodging 5 forbidden traps |
| 29 | **Taskmaster** | 3–12 | 25–40 min | Competitive | Wax-sealed absurd 2-minute creative tasks judged 5-4-3-2-1 |
| 30 | **Telestrations** | 4–12 | 20–30 min | Competitive + Co-op | Laugh-out-loud drawing & guessing telephone |
| 31 | **Top Ten** | 3–10 | 20–30 min | Cooperative | Rank hilarious answers along a secret 1–10 intensity scale |
| 32 | **Wavelength** | 2–12 | 30 min | Teams + Co-op | Tune into the same wavelength on an interactive spectrum dial |
| 33 | **Wits & Ventures** | 4–12 | 25–30 min | Competitive + Co-op | Numerical trivia & live multiplier whiteboard investing |
| 34 | **Word Bridges** | 2–12 | 20–30 min | Teams + Co-op | 3-2-1 partner word bridge convergence & Golden Keystones |

---

## Companion App Highlights

- **Live Table (Multi-Phone Play):** Host starts a 4-letter Room Code + QR code; up to 12 phones join instantly to share boards, lockstep timers, and live scores while receiving private roles, words, and numbers directly on their own screens.
- **Built-In Co-op Modes (18 of 34 Games!):** Play **5 native Cooperative games** (*Back to Back*, *Cross Clues*, *Just One*, *Master Word*, and *Top Ten*) plus **13 Competitive & Team games with a built-in, Live Table-synced Co-op Mode toggle** (*Blank Slate*, *Codenames*, *Herd Mentality*, *Invisible Ink*, *Minute to Win It*, *MonsDRAWsity*, *Pictionary*, *Say Anything*, *Scattergories*, *Telestrations*, *Wavelength*, *Wits & Ventures*, and *Word Bridges*) with custom scoring and team rank benchmarks.
- **Per-Game Leaderboards & Hall of Fame:** Smart per-game averages/rates (like 13-card normalized averages for *Just One*), difficulty filters, fun memory comments, 1-click Scoreboard import, and offline `.json` backup.
- **Universal 12-Player Scoreboard:** Editable player names, 12 dry-erase marker color badges matching your physical markers, Team Mode toggle, `+1/+2/+3/+5/-1` quick taps, custom delta, leader crown, undo history, auto-saved to `localStorage`.
- **Offline Party Timer:** Presets from 20s to 3m + custom duration, circular progress ring, synthesized Web Audio API warning ticks & game-show buzzer (zero audio files needed), live countdown indicator in the top nav.
- **Pass-the-Phone Privacy Curtain:** Tap-and-hold or tap-to-reveal lock screen for Solo single-device play when you aren't using a Live Table.
- **Party Toolkit:** 1–3 animated Dice Roller, Scorekeeper-backed Random First-Player Picker, Dry-Erase Color & Party Letter Spinner, and Coin Flip.
