# Mapii: Problem, Scope and Product Requirements

Working name: Mapii. Version 0.3, 1 December 2026 — MVP refocused on public websites.

---

## 1. Summary

- **What it is:** An AI agent that uses a website like a real person, records how it works page by page, and publishes an annotated current-state user flow into Figma.
- **Why:** Designers in large organisations spend between a day and a week manually mapping current state for each product, and every designer does it differently.
- **The one thing it must do brilliantly:** Capture what each screen contains and what actions and functions are available, and turn that into a clean, annotated, ready-to-use Figma flow.
- **MVP scope:** Public websites only — no logins — viewed at desktop and mobile sizes.
- **How it grows:** Snapshot first; then scheduled re-runs showing what changed; then an objective UX evaluation against a published framework; then logged-in experiences and native apps.
- **First test:** Public, non-Lloyds websites.
- **Ownership:** Mapii is Daniel's own IP, built on his own laptop. Lloyds would be a future pilot customer.
- **Deliberately left open:** Priority market segment and pricing — to be established through testing.

---

## 2. The problem

### Origin

At a large UK bank with hundreds of designers, every designer needs a solid understanding of the current-state experience of the products they design for. Today they build that picture by hand.

### What designers do today

1. Click through the product screen by screen.
2. Screenshot each screen and state.
3. Paste screenshots into Figma and lay out the flow.
4. Annotate what each screen does and what actions are available.
5. Repeat when the product changes — or, more often, don't.

### Why it hurts

| Pain | Effect |
|---|---|
| **Time** | A day to a week per product, depending on size. |
| **Inconsistency** | Every designer maps differently, so maps can't be compared, combined or reused across teams. |
| **Variable quality** | Coverage and accuracy depend on the individual; edge cases and error states are often missed. |
| **Goes stale** | Maps aren't refreshed after releases, so "current state" quietly becomes past state. |
| **Lost understanding** | On established products, years of growth leave even the owning team unclear how the product works. On new, often AI-built products, nobody has thought it through screen by screen. |

### Scale of the opportunity (illustrative)

| Assumption | Value |
|---|---|
| Designers in a large organisation | 200 |
| Current-state maps per designer per year | 2 |
| Average time per map | 3 days (range: 1–5) |
| **Designer time spent per year** | **~1,200 designer-days** |

If Mapii cuts a map from three days to half a day, that returns roughly 1,000 designer-days a year in one organisation. These figures are assumptions for the pilot to validate.

### Problem statement

> Designers need a reliable, consistent picture of how their product works today, but creating one is manual, takes between a day and a week, varies in quality from person to person and goes out of date quickly. This slows design work and weakens the shared understanding of how products actually behave.

---

## 3. Users and buyers

### Who uses it

Product, interaction and service designers who need to understand how a product works before they change it.

### Who buys it

Design operations, design teams, product teams — any team that needs a clear view of how its product works.

### Two candidate segments (priority to be decided through testing)

| | **A. Established products** | **B. New, often AI-built products** |
|---|---|---|
| Situation | Growth over time has blurred how the product works | Built fast, never mapped screen by screen |
| Need | Consistency, a shared reference, change over time | Understand what was built; create a fresh, usable view |
| Typical buyer | Design ops in a large organisation | Founders and small product teams |
| Buying route | Procurement, security review | Self-serve sign-up |
| Example | Lloyds design community | Start-ups using AI coding tools |

Public-website MVP note: many valuable journeys sit on public pages — product discovery, comparison, eligibility checkers, application start, guest checkout, help and support, contact — so the MVP is useful to both segments.

---

## 4. Market landscape

The web focus brings Mapii closer to existing web tools, so the differentiation needs to be sharp.

| Category | Examples | Relevance to Mapii |
|---|---|---|
| **Web capture into Figma** | [html.to.design Record Flow](https://html.to.design/blog/new-feature-record-flow/) | Closest on output: imports click-through flows into Figma as frames, one per step. But a human does the clicking, and there are no functional notes or annotations. |
| **AI UX audit agents** | [UXAudit.Now](https://uxaudit.now/solutions/ux-audit-agent/), [Heutrics](https://www.heustrics.com/), [ClapBack](https://clapback.run/blog/what-is-an-ai-ux-audit) | Closest on automation: an agent visits a site, navigates flows and screenshots each state. Output is a scored report, not a reusable current-state map in Figma. Crowded and low-priced. |
| **Mobile mapping agents** | [Roveflow](https://docs.roveflow.dev/app/mapping) | Autonomous mapping into a clickable "Atlas", but phone apps and HTML output. Relevant for Mapii's later native phase. |
| **Reference libraries** | [Mobbin, Page Flows](https://mobbin.com/compare/mobbin-vs-page-flows) | Curated flows of popular products; can't map your product on demand. |
| **Screenshot-to-Figma converters** | [Codia](https://codia.ai/screenshot-to-figma), [image.to.design](https://divriots.com/blog/how-to-turn-screenshots-into-editable-figma-design/) | Potential building blocks for a later "editable layers" feature. |

### Where Mapii stands out

1. **Autonomous and Figma-native.** Audit agents automate but don't output to Figma; Figma importers output to Figma but need a human to click. Mapii does both.
2. **Functional notes, not just pictures.** Every screen comes with its purpose, available actions, where each leads, and copy.
3. **Consistent by design.** One standard structure, naming and annotation format for every map.
4. **Change over time.** Scheduled re-runs with "what changed" views turn a one-off map into a living record.
5. **Published, objective evaluation.** A transparent framework built from market best practice, rather than an opaque score.

---

## 5. Product principles

1. **Effortless.** Taking a current-state snapshot should be so easy that anyone can do it.
2. **Current state first.** The primary value is an accurate, consistent picture of how the product works today.
3. **Objective.** The tool reports; it does not opine. Evaluation is presented as flags, options and recommendations.
4. **The designer decides.** Every recommendation can be accepted, dismissed or deferred by the designer.
5. **Traceable.** Every note and finding links back to a screenshot and, for evaluations, to a published principle.
6. **Learn before scaling.** Build something teams can use now; decide segment and pricing through testing.

---

## 6. Scope

### Phase 1 — MVP: public website snapshot to Figma

- **Platform:** Public websites in a desktop browser (Chromium), captured at desktop and mobile viewport sizes.
- **No logins.** Journeys stop at any sign-in wall, and that point is recorded as a boundary in the map.
- Agent opens a starting URL and completes user-defined tasks (e.g. "find a product and get to the basket").
- Captures every unique page and key state, with notes on layout, components, actions and functionality.
- Publishes a flow to Figma as screenshots with annotations and connectors.
- Exports a structured data file of the map.

### Phase 2 — Change over time

- Scheduled re-runs; "what changed" comparison between versions.
- Map history per site.

### Phase 3 — Objective evaluation

- Publish the Mapii evaluation framework.
- Flags, options and recommendations per screen and per flow, with designer decisions recorded.
- Full evaluation report.

### Phase 4 — Logged-in experiences and native apps

- Authenticated websites: secure credentials, one-time codes, human handover.
- Native apps: Android emulator on Mac, then iPhone via Xcode.
- Lloyds pilot: security review, staging environments, test accounts, data residency.
- Optional editable Figma layers via an existing converter.
- Mapping captured screens to the organisation's design-system components.

### Out of scope for the MVP

- Anything behind a login.
- Submitting forms that create real records or contact the organisation (applications, enquiries, sign-ups, orders).
- Payments, including entering card details on a checkout page.
- Bypassing CAPTCHAs, bot protection or website terms.
- Lloyds Banking Group websites.
- Replacing research with real users.
- Pricing and commercial packaging.

---

## 7. Functional requirements

Priority: **M** = Must (MVP), **S** = Should (MVP if possible), **C** = Could (later phase).

### 7.1 Set-up

| ID | Requirement | Priority |
|---|---|---|
| SET-01 | Create a project: site name, starting URL, description. | M |
| SET-02 | Define the scope: tasks to complete, areas to include or skip (URL patterns), maximum pages, time limit. | M |
| SET-03 | Choose viewports: desktop (e.g. 1440 px wide) and mobile (e.g. 390 px wide). | M |
| SET-04 | Define forbidden actions (e.g. never press "Submit application", "Place order", "Send"). Default: never submit forms that create real records. | M |
| SET-05 | Check the site's robots rules and pace requests politely. | M |
| SET-06 | Detect and report when a site blocks automated browsing, rather than failing silently. | M |
| SET-07 | Save and reuse a project to re-run later. | S |

### 7.2 Using the site

| ID | Requirement | Priority |
|---|---|---|
| USE-01 | Complete user-defined tasks end to end, up to any login wall or forbidden action. | M |
| USE-02 | Explore related pages within scope beyond the main task. | M |
| USE-03 | Interact like a person: click, type, select, scroll, hover, open menus, expand accordions, switch tabs. | M |
| USE-04 | Handle cookie banners, pop-ups, chat widgets and newsletter overlays — and record that they appeared. | M |
| USE-05 | Recognise pages and states it has already seen, so flows don't loop or duplicate. | M |
| USE-06 | Fill forms with realistic test data to move through steps, plus invalid inputs to reveal validation messages — without final submission. | M |
| USE-07 | Record a login wall, payment step or forbidden action as the end of a path, with a screenshot. | M |
| USE-08 | Pause and ask the human when unsure, rather than guess. | S |
| USE-09 | Keep a step-by-step action log: what it clicked, typed and why. | M |
| USE-10 | Record a short video of each flow. | S |

### 7.3 Capture and notes — the core

| ID | Requirement | Priority |
|---|---|---|
| CAP-01 | Full-page screenshot of every unique page, at each chosen viewport. | M |
| CAP-02 | Capture key states: default, menu open, hover/focus on key elements, loading, empty, error/validation, success, modal open. | M |
| CAP-03 | Read the page structure (HTML and accessibility tree): element types, labels, positions, links. | M |
| CAP-04 | Note layout regions: header, navigation, main content, sidebar, footer, sticky elements. | M |
| CAP-05 | List every available action on the page and where it leads (internal page, external site, download, phone, email). | M |
| CAP-06 | Describe the page's purpose and functionality in plain language. | M |
| CAP-07 | Capture all visible copy: headings, labels, microcopy, validation and error messages. | M |
| CAP-08 | Note format details: type styles, colours, spacing, component patterns. | S |
| CAP-09 | Record differences between desktop and mobile versions (hidden navigation, reordered content). | S |
| CAP-10 | Flag factual accessibility issues (missing labels, low contrast, small tap targets) using automated checks. | S |
| CAP-11 | Apply a consistent naming convention to pages and flows (e.g. Journey › Stage › Screen). | M |

### 7.4 Figma output — the core

| ID | Requirement | Priority |
|---|---|---|
| FIG-01 | Publish each flow to a Figma file as screenshots laid out in flow order. | M |
| FIG-02 | Draw connectors showing which action leads to which page, including branches, error paths and end points (login wall, payment, external site). | M |
| FIG-03 | Add annotations: numbered markers on the screenshot linked to notes beside it. | M |
| FIG-04 | Use a standard page structure: cover, flow overview, one section per journey, page inventory. | M |
| FIG-05 | Show desktop and mobile versions side by side, or on separate pages. | S |
| FIG-06 | Name all frames and layers using the naming convention. | M |
| FIG-07 | Keep annotations on separate layers so designers can show or hide them. | M |
| FIG-08 | Re-publish to the same file without destroying designers' own additions. | S |
| FIG-09 | Shareable web view of the flow for non-Figma users. | S |
| FIG-10 | Export the map as structured data (JSON) for reuse. | S |
| FIG-11 | Optional "make editable" per page. For websites this could rebuild layers from the page structure, as tools like [html.to.design](https://html.to.design/) already do. | C |

### 7.5 Change over time (Phase 2)

| ID | Requirement | Priority |
|---|---|---|
| CHG-01 | Re-run a saved map on demand or on a schedule. | C |
| CHG-02 | Highlight new, removed and changed pages, actions and copy. | C |
| CHG-03 | Keep a version history per site. | C |
| CHG-04 | Publish a "what changed" page in Figma. | C |

### 7.6 Objective evaluation (Phase 3)

| ID | Requirement | Priority |
|---|---|---|
| EVA-01 | Build the Mapii evaluation framework from market best practice: Nielsen's heuristics, WCAG accessibility guidelines and leading thought leaders and research bodies. | C |
| EVA-02 | Publish the framework openly, with version numbers, so evaluations stay consistent and comparable. | C |
| EVA-03 | Link every finding to the principle and source it comes from. | C |
| EVA-04 | Present findings as flags, options and recommendations — never instructions. | C |
| EVA-05 | Separate measured facts from expert judgement. | C |
| EVA-06 | Let designers accept, dismiss or defer each flag with a reason, creating an audit trail. | C |
| EVA-07 | Use neutral, evidence-led language throughout. | C |
| EVA-08 | Produce a full evaluation report (web and PDF). | C |
| EVA-09 | Allow an organisation's own layer on top (design principles, design-system rules, regulatory duties). | C |
| EVA-10 | Review and update the framework on a regular cycle as best practice changes. | C |

---

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| **Ease** | A designer with no technical background can start a snapshot in under five minutes. |
| **Speed** | A typical 10–20 page flow captured and published to Figma in under 30 minutes. |
| **Accuracy** | Over 90% of pages and actions a designer would capture manually; notes correct without editing in over 80% of cases. |
| **Consistency** | Two runs of the same flow produce the same structure and naming. |
| **Politeness** | Respect robots rules and site terms; pace requests; identify the browser honestly. |
| **Safety** | Default to no final form submissions; forbidden-action list enforced; stop button mid-run. |
| **Privacy** | No personal data entered — test data only; blur any personal data that appears. |
| **Transparency** | Every map states what was and wasn't covered, and where paths ended (login, payment, blocked). |
| **IP boundary** | Built and run on Daniel's own equipment and accounts; no Lloyds data, code or confidential material. |

---

## 9. MVP user journey

1. Designer creates a project for a hotel chain's website.
2. Enters the starting URL and the task: "Book a double room in Manchester for two nights next month, as a guest."
3. Chooses desktop and mobile viewports; sets limits: no booking, no payment details, 50 pages, 30 minutes.
4. Mapii runs; the designer can watch. It dismisses the cookie banner and records it.
5. Mapii searches, tries filters and sort, opens a hotel, compares flexible and non-refundable rates, triggers a date error (check-out before check-in) and a guest-details validation message, and stops at the payment page.
6. Mapii publishes the flow to Figma: cover page, overview, annotated pages, connectors, end points, page inventory, desktop and mobile versions.
7. Designer reviews it, renames one journey stage, and shares it with their team.

---

## 10. Pilot plan and success measures

### Pilot

- **Who:** 5–10 designers mapping public websites.
- **Industry:** Travel. **Journey:** Hotel booking, as a guest (no login).
- **Sites:** Three hotel booking sites built for practising test automation, so Mapii can be developed and tested with permission. Real chains (Premier Inn, Travelodge, IHG) ask automated tools to stay out of their search and booking pages, so they are deferred to a designer-led mode or a permission-based case study.

| Site | Where it runs | Journey | Role in the pilot |
|---|---|---|---|
| [Haven & Pine](https://github.com/s-chathuranga-j/booking-demo) | Locally on the Mac (open source) | Search → Room (filter, sort, sold out) → Package and extras → Guest → Payment → Confirmation | Primary build target. Built-in switches for A/B flows, renamed buttons and labels, and a pricing bug — ideal for testing "what changed" |
| [HOTEL PLANISPHERE](https://hotel-example-site.takeyaqa.dev/en-US/) | Public practice site | Plans → Reserve (dates, guests, extras, contact) → Confirm | Second site: simpler, with dialogs and dynamic pricing |
| [Shady Meadows B&B](https://automationintesting.online/) | Public practice site (Restful-booker platform) | Availability check → Room → Booking form | Third site: short, single-property booking flow |

- **Journey stages and scope:**

| Stage | What Mapii captures |
|---|---|
| 1. Home / search | Destination, dates, guests and rooms; date picker; autocomplete |
| 2. Search results | List and map views, prices, availability messages |
| 3. Filter and sort | Price, location, amenities, rating; sort options |
| 4. Hotel details | Gallery, amenities, location, reviews, policies |
| 5. Room and rate selection | Room types, flexible vs non-refundable rates, breakfast options |
| 6. Extras | Parking, breakfast, late check-out, upsells |
| 7. Guest details | Form fields, validation, account sign-in prompts (recorded, not used) |
| 8. Payment page | **End point** — captured, nothing entered or submitted |

- **Edge cases to trigger:** check-out before check-in, past dates, no availability, too many guests for a room, missing or invalid guest details.
- **Size:** about 15–25 pages and states per site, desktop and mobile.
- **Test data only:** fictional guest name and email; no payment details anywhere.
- **Not in scope:** completing a booking, signing in to loyalty accounts, managing existing bookings.
- **Baseline:** Each designer times one manual current-state map of the same journey before using Mapii.

### Measures

| Measure | Target |
|---|---|
| Time to a usable current-state map | From 1–5 days to under half a day |
| Page and action coverage vs manual | Over 90% |
| Notes usable without editing | Over 80% |
| Designers who would use it again | Over 80% |
| Consistency across designers | Maps share the same structure and naming |
| Which segment shows the strongest pull | Evidence to decide priority segment |
| Willingness to pay | Evidence to inform pricing research |

---

## 11. Technical approach (initial view)

| Component | Approach |
|---|---|
| **Browser** | Automated Chromium browser (e.g. Playwright) running on Daniel's Mac. Desktop and mobile viewport sizes. |
| **Page understanding** | Read the HTML and accessibility tree for elements, labels and links; combine with the screenshot. Much richer and more reliable than reading pixels alone. |
| **Agent brain** | A vision-capable AI model that looks at the screenshot and page structure, decides the next action and writes the notes. |
| **Accessibility checks** | Automated library such as axe-core for factual flags. |
| **Map store** | Structured record of pages, states, actions and connections — the single source for all outputs. |
| **Figma publishing** | A Figma plugin that builds pages, frames, connectors and annotation layers from the map. |
| **Starting points** | Review open-source browser-agent and audit projects (e.g. [Deep-UX](https://github.com/agencekoeki/Deep-UX)) for capture patterns before building from scratch. |
| **Later: native apps** | Android Studio emulator (already being installed) and iPhone via Xcode in Phase 4. |

---

## 12. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Sites block automated browsing | Choose pilot sites carefully; pace requests; detect and report blocks |
| Agent submits a real form or order | Default no-submit rule; forbidden-action list; test data only; no payment details anywhere |
| Agent misses pages or loops | Clear task scoping, page limits, coverage report |
| Pop-ups and cookie banners obscure screens | Detect, record and dismiss; capture the banner state once |
| Figma output feels messy or inconsistent | Fixed templates and naming; designers test early versions |
| Web makes Mapii look like existing audit tools | Lead on autonomous capture into Figma, functional notes, consistency and change over time |
| Public-only scope misses the most valuable journeys | Choose sites with rich public journeys; add logged-in experiences in Phase 4 |
| Website terms of use | Light, polite usage; screenshots used for internal design reference, not republished |
| Blurring personal IP and employer work | Personal time, own laptop and accounts, public non-Lloyds sites only; agree terms in writing before any Lloyds pilot |

---

## 13. Decisions made and still open

### Decided

| Topic | Decision |
|---|---|
| Origin | Lloyds design community: hundreds of designers mapping manually |
| Core value | Capture how the product works and publish it to Figma |
| MVP platform | Public websites, no logins, desktop and mobile viewports |
| Later platforms | Logged-in websites; native apps on Android emulator, then iPhone |
| Test products | Public, non-Lloyds websites |
| Pilot industry and journey | Travel — hotel booking as a guest, ending at the payment page |
| Pilot sites | Haven & Pine (local), HOTEL PLANISPHERE, Shady Meadows B&B — all built for test automation practice |
| Figma output | Screenshots with notes and annotations; no editable layers yet |
| Snapshot vs ongoing | Effortless snapshot first, then scheduled re-runs showing change |
| Evaluation basis | Own framework built from market best practice, published for consistency |
| Evaluation tone | Objective; flags, options and recommendations; the designer decides |
| Ambition | A practical tool for colleagues, tested first in a Lloyds context |
| Ownership | Daniel's own IP, built on his own laptop; Lloyds would be a pilot customer, not the owner |

### Still open

1. Priority segment: established products or new AI-built products — decide through testing.
2. Pricing — research after the product proves useful.
3. Whether to add a designer-led recording mode for real sites that don't allow automation (e.g. Premier Inn, Travelodge, IHG).
4. Which designers take part, and how the baseline is timed.
5. Terms for a future Lloyds pilot (licence, data handling, feedback ownership).

---

## 14. Next steps

1. **Keep the IP boundary clean:** personal time, own laptop and accounts, public sites only.
2. **Install Haven & Pine on your Mac** (Node.js, then `npm install`, `npm run dev:api` and `npm run dev`).
3. **Design the Figma template** around the hotel booking journey — cover, overview, annotated page, end points, page inventory, naming convention. This is the deliverable designers will judge.
4. **Build a thin slice:** Haven & Pine, search to payment page, captured and published to Figma.
5. **Recruit 5–10 designers** and time their manual baseline.
6. **Commit the first code** to the Mapii repository.
