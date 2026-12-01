# Mapii

Mapii maps the current-state experience of a product for you. It walks a journey in a real browser, captures every screen and state, notes how each element looks and behaves, tests edge cases, and publishes an annotated map to Figma.

This is the first working slice of the MVP described in [docs/PRD.md](docs/PRD.md): public websites, desktop and mobile, no login. The pilot is hotel booking: first on [Haven & Pine](https://github.com/s-chathuranga-j/booking-demo), a practice site, and now on a live site, [Point A Hotels](https://www.pointahotels.com).

## What's here

| Folder | What it does |
| --- | --- |
| `capture/` | The capture engine (Python and Playwright). It walks a journey and writes one map: `map.json` plus screenshots, and `mapii-bundle.json` for Figma. |
| `capture/journeys/` | Journey scripts. `haven_pine.py` books a double room for two nights and stops at payment. `point_a.py` books one night at Point A Kings Cross, London, and stops before payment. |
| `figma-plugin/` | The Figma plugin. It reads a map bundle and builds the annotated map in Figma. |
| `examples/haven-pine/` | Practice-site capture: 24 screens (10 pages and 14 states across desktop and mobile). |
| `examples/point-a/` | Live-site capture of Point A Hotels: 21 screens (8 pages and 13 states), 339 notes, 4 tests and 89 flags. |
| `tools/` | Test tools. They run the plugin outside Figma and draw a preview of the result. |

## What the Figma map contains

- **Cover:** product, journey, capture date, method, counts and legend.
- **Flow overview:** pages in order for each viewport, the action that moves the user on, and the states found on each page.
- **Page inventory:** every screen with its path, element counts, tests and flags.
- **One board per screen**, named `Journey › Stage › Screen · Viewport`:
  - the full-page screenshot;
  - an `Annotations` layer with numbered markers over each element, kept separate so you can hide or move it;
  - a notes panel covering what each element is, its state, what it did when tested, edge cases (expected and observed), flags, and where the screen leads.

States show only what changed from their page. Flags are deterministic checks that cite their rule (for example WCAG 2.2 SC 2.5.8). They are prompts for the designer, not verdicts.

Previews (drawn by `tools/render_tree.py`, so fonts are approximate):

![Screen board](docs/previews/board-search.png)
![Flow overview](docs/previews/overview.png)

## Build the map in Figma (Mac)

You need the Figma desktop app. Plugins in development can't be loaded in the browser version.

1. Download this repository: **Code › Download ZIP**, then unzip it.
2. In Figma desktop, open any design file and choose **Plugins › Development › Import plugin from manifest…**. Select `figma-plugin/manifest.json`. You only do this once.
3. Create a new design file (**+ › New design file**).
4. Run **Plugins › Development › Mapii**.
5. Click **Choose mapii-bundle.json** and pick a bundle, for example `examples/point-a/mapii-bundle.json`. Then click **Build map**.

This repository is private, so the plugin can't download bundles from it by link; choose the file instead. The link box is for bundles hosted publicly.

The plugin adds a new page called `Mapii · <product> · <journey> · <date>`.

## Run a capture yourself

```bash
# 1. Start the pilot site (Node 20 or later)
git clone https://github.com/s-chathuranga-j/booking-demo && cd booking-demo
npm install
npm run dev:api      # in one terminal
npm run dev          # in another; the site opens on http://localhost:5173

# 2. Capture (from this repository)
python3 -m pip install -r capture/requirements.txt
python3 -m playwright install chromium
python3 capture/mapii_capture.py --journey haven_pine --base-url http://localhost:5173 --out examples/haven-pine
```

Then choose `examples/haven-pine/mapii-bundle.json` in the plugin.

### Point A Hotels (live site)

```bash
python3 capture/mapii_capture.py --journey point_a --base-url https://www.pointahotels.com --out examples/point-a
```

Point A's robots.txt allows the booking pages. The walk picks one night two weeks ahead, never enters card details and never presses **Finalise payment**. Please run it one walk at a time, and not on a schedule.

What Mapii found on Point A (prompts for the designer, not verdicts):

- The search bar's Location, Dates and Guests controls are `label` elements rather than buttons, and the calendar days and rate cards are plain `div` and `h3` elements that keyboard users can't reach.
- On mobile, **Book now** is a paragraph, not a button.
- The guest-details fields have visible labels that aren't connected to their inputs, so screen readers won't announce them.
- Validation works on leaving a field: "First name is required." and "Email address must be a valid email".
- On mobile, a price-comparison widget overlaps the room card and says "1 adult" for a two-guest search.

![Point A calendar board](docs/previews/point-a-calendar.png)

## Test the plugin without Figma

```bash
node tools/figma_mock.js examples/haven-pine/mapii-bundle.json /tmp/tree.json
python3 tools/render_tree.py /tmp/tree.json examples/haven-pine /tmp/board.png "Book a room › Search › Search for a stay · Desktop" 0.6
```

## Limits of this slice

- Journeys are scripted per site. Letting Mapii explore a site on its own comes next.
- Screenshots are flat images. Editable layers are a later phase.
- Notes come from the page structure. Vision-model notes and the evaluation framework are later phases.
- Mapii never submits payment or a booking. Live-site walks use dummy text only in fields that are checked as you type.
- Very long pages are captured to Figma's 4,096 px image limit at full sharpness; the board says how much of the page is shown. Sticky bars can appear mid-page in full-page screenshots.
