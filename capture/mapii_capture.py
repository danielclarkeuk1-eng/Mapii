"""Mapii capture engine.

Walks a public website journey in a real browser, captures every screen and
state, records what each element is and what it does, and writes one map
(map.json plus screenshots). Every Mapii output, including the Figma plugin,
is built from that map.

Usage:
    python capture/mapii_capture.py --journey haven_pine --base-url http://localhost:5173 --out examples/haven-pine
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import importlib
import io
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

from PIL import Image
from playwright.sync_api import Locator, Page, sync_playwright

MAPII_VERSION = "0.1.0"
EXTRACT_JS = (Path(__file__).parent / "extract.js").read_text()
FIGMA_MAX_IMAGE = 4096  # Figma rejects images larger than 4096 px on either side

VIEWPORTS = {
    "desktop": {"width": 1440, "height": 900, "scale": 1, "mobile": False},
    "mobile": {"width": 390, "height": 844, "scale": 2, "mobile": True},
}


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def short(text: str, n: int = 70) -> str:
    text = (text or "").strip()
    return text if len(text) <= n else text[: n - 1].rstrip() + "…"


@dataclass
class Screen:
    id: str
    viewport: str
    stage: str
    name: str
    kind: str  # "page" or "state"
    parent: str | None
    url: str
    path: str
    image: dict
    data: dict
    description: str = ""
    actions: list = field(default_factory=list)  # interactions tried on this screen
    tests: list = field(default_factory=list)  # edge cases and what happened


class Recorder:
    """Holds the browser page and records screens, actions and transitions."""

    def __init__(self, page: Page, viewport: str, base_url: str, out_dir: Path):
        self.page = page
        self.viewport = viewport
        self.base_url = base_url.rstrip("/")
        self.out_dir = out_dir
        self.screens: list[Screen] = []
        self.transitions: list[dict] = []
        self.log: list[dict] = []
        self.current: Screen | None = None
        (out_dir / "screens").mkdir(parents=True, exist_ok=True)

    # ---- navigation -------------------------------------------------
    def goto(self, path: str):
        # Real sites keep analytics connections open, so wait for the document, then settle.
        self.page.goto(self.base_url + path, wait_until="domcontentloaded", timeout=45000)
        self._settle()

    def _settle(self):
        try:
            self.page.wait_for_load_state("networkidle", timeout=5000)
        except Exception:
            pass
        self.page.wait_for_timeout(350)

    # ---- capture ----------------------------------------------------
    def capture(self, stage: str, name: str, kind: str = "page", description: str = "", top_only: bool = False) -> Screen:
        """Screenshot the page. top_only keeps the first screen's height, for states on very long pages."""
        parent = None
        if kind == "state":
            pages = [s for s in self.screens if s.kind == "page"]
            parent = pages[-1].id if pages else None
        idx = len(self.screens) + 1
        sid = f"{self.viewport}-{idx:02d}-{slug(stage)}-{slug(name)}"
        self.page.evaluate("window.scrollTo(0, 0)")
        self.page.wait_for_timeout(150)
        data = self.page.evaluate(EXTRACT_JS)
        file = f"screens/{sid}.png"
        vp = self.page.viewport_size
        scale = VIEWPORTS[self.viewport]["scale"]
        longest = FIGMA_MAX_IMAGE // scale  # tallest page Figma can take at full resolution
        cut = None
        if top_only:
            png = self.page.screenshot(animations="disabled")
            cut = vp["height"]
        elif data["page"]["height"] > longest:
            # Very long pages: keep full sharpness and capture the top part, rather than shrinking the lot
            png = self.page.screenshot(full_page=True, animations="disabled",
                                       clip={"x": 0, "y": 0, "width": vp["width"], "height": longest})
            cut = longest
            more = f'Long page: the first {longest:,} px of {data["page"]["height"]:,} px are shown.'
            description = (description + " " + more).strip()
        else:
            png = self.page.screenshot(full_page=True, animations="disabled")
        if cut:
            inside = lambda o: o.get("box") and o["box"]["y"] < cut
            for k in ("elements", "headings", "alerts", "images", "landmarks"):
                data[k] = [o for o in data[k] if not isinstance(o, dict) or "box" not in o or inside(o)]
            data["page"]["height"] = cut
        img = Image.open(io.BytesIO(png))
        if max(img.size) > FIGMA_MAX_IMAGE:
            ratio = FIGMA_MAX_IMAGE / max(img.size)
            img = img.resize((int(img.width * ratio), int(img.height * ratio)), Image.LANCZOS)
        img.save(self.out_dir / file, optimize=True)
        css_w = data["page"]["width"]
        css_h = data["page"]["height"]
        url = self.page.url
        screen = Screen(
            id=sid, viewport=self.viewport, stage=stage, name=name, kind=kind, parent=parent,
            url=url, path=re.sub(r"^https?://[^/]+", "", url).split("?")[0] or "/",
            image={"file": file, "cssWidth": css_w, "cssHeight": css_h, "pixelWidth": img.width, "pixelHeight": img.height},
            data=data, description=description,
        )
        self.screens.append(screen)
        if kind == "page":
            if self.log and self.log[-1].get("navigates"):
                last = self.log[-1]
                origin = next((s for s in self.screens if s.id == last["screen"]), None)
                from_page = origin.parent if origin and origin.kind == "state" else (origin.id if origin else None)
                self.transitions.append({
                    "viewport": self.viewport, "from": from_page, "fromScreen": last["screen"], "to": sid,
                    "trigger": last["target"], "action": last["verb"],
                })
                last["leadsTo"] = sid
        self.current = screen
        self.log.append({"step": len(self.log) + 1, "verb": "capture", "target": f"{stage} › {name}", "screen": sid})
        print(f"  [{self.viewport}] captured {stage} › {name} ({kind})")
        return screen

    # ---- interactions ----------------------------------------------
    def _describe(self, loc: Locator) -> dict:
        try:
            info = loc.evaluate(
                """el => { const r = el.getBoundingClientRect();
                const tag = el.tagName.toLowerCase(), role = el.getAttribute('role') || '';
                const native = ['a','button','input','select','textarea','summary','option'].includes(tag) && !(tag === 'a' && !el.hasAttribute('href'))
                  || ['button','link','checkbox','radio','switch','tab','menuitem','option','combobox','slider'].includes(role)
                  || !!el.querySelector(':scope > input, :scope > button');
                return { testId: el.getAttribute('data-test-id') || el.getAttribute('data-testid'), tag, native,
                         focusable: el.tabIndex >= 0,
                         box: { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) },
                         text: (el.getAttribute('aria-label') || el.innerText || el.value || '').replace(/\\s+/g,' ').trim() } }"""
            )
        except Exception:
            info = {"testId": None, "box": None, "text": "", "tag": None, "native": True, "focusable": True}
        return info

    def _act(self, verb: str, loc: Locator, label: str, navigates: bool, value=None, fn=None):
        info = self._describe(loc)
        entry = {
            "step": len(self.log) + 1, "verb": verb, "target": label, "value": value,
            "testId": info["testId"], "box": info["box"], "screen": self.current.id if self.current else None,
            "navigates": navigates, "tag": info.get("tag"), "native": info.get("native", True),
            "focusable": info.get("focusable", True),
        }
        fn()
        self._settle()
        self.log.append(entry)
        if self.current:
            self.current.actions.append(entry)
        return entry

    def click(self, loc: Locator, label: str, navigates: bool = False):
        before = self.page.url
        entry = self._act("click", loc, label, navigates, fn=lambda: loc.click())
        if navigates and self.page.url == before:
            # Single-page apps change the address after their own loading step; allow time.
            try:
                self.page.wait_for_function("u => location.href !== u", arg=before, timeout=45000)
                self._settle()
            except Exception:
                pass
        if navigates and self.page.url == before:
            raise RuntimeError(f'"{label}" was expected to open a new page but the address did not change ({before}).')
        return entry

    def fill(self, loc: Locator, label: str, value: str):
        return self._act("type", loc, label, False, value=value, fn=lambda: loc.fill(value))

    def select(self, loc: Locator, label: str, value: str):
        return self._act("choose", loc, label, False, value=value, fn=lambda: loc.select_option(label=value))

    def check(self, loc: Locator, label: str):
        return self._act("tick", loc, label, False, fn=lambda: loc.check())

    def set_range(self, loc: Locator, label: str, value: str):
        return self._act("set", loc, label, False, value=value, fn=lambda: loc.fill(value))

    def test(self, what: str, expected: str | None = None):
        """Record the outcome of an edge case on the current screen."""
        seen = [short(a["text"], 160) for a in self.page.evaluate(EXTRACT_JS)["alerts"]]
        result = {"what": what, "observed": seen or ["No message shown"], "expected": expected}
        self.current.tests.append(result)
        acts = [a for a in self.current.actions if not a.get("navigates")]
        if acts:
            acts[-1]["observed"] = result["observed"]
        return result


# ---- notes and flags -------------------------------------------------------
ROLE_WORD = {
    "button": "Button", "link": "Link", "textbox": "Text field", "combobox": "Dropdown",
    "checkbox": "Checkbox", "radio": "Option", "slider": "Slider", "iframe": "Embedded frame",
    "file upload": "File upload", "switch": "Switch", "tab": "Tab", "listbox": "List",
}


def describe_element(el: dict) -> str:
    word = ROLE_WORD.get(el["role"], el["role"].capitalize())
    name = short(el["name"]) if el["name"] else "(no accessible name)"
    parts = [f'{word} "{name}"' + (f' ({short(el["context"], 40)})' if el.get("context") else "")]
    r = el["role"]
    if r == "combobox" and el.get("options"):
        parts.append(f'{len(el["options"])} options: {", ".join(short(o, 24) for o in el["options"][:6])}{"…" if len(el["options"]) > 6 else ""}')
        if el.get("value"):
            parts.append(f'shows "{short(el["value"], 30)}"')
    elif r == "slider":
        parts.append(f'range {el.get("min")} to {el.get("max")}, step {el.get("step") or 1}, set to {el.get("value")}')
    elif r in ("checkbox", "radio", "switch"):
        parts.append("selected" if el.get("checked") else "not selected")
    elif r == "textbox":
        t = el.get("inputType") or "text"
        if t != "text":
            parts.append(f"{t} input")
        if el.get("placeholder"):
            parts.append(f'placeholder "{short(el["placeholder"], 30)}"')
        if el.get("autocomplete"):
            parts.append(f'autocomplete "{el["autocomplete"]}"')
    elif r == "link" and el.get("href"):
        parts.append(f'goes to {el["href"]}')
    if el.get("expanded") is not None:
        parts.append("expanded" if el["expanded"] else "collapsed")
    if el.get("required"):
        parts.append("required")
    if el.get("disabled"):
        parts.append("disabled at capture")
    return ", ".join(parts) + "."


def element_flags(el: dict, viewport: str) -> list[dict]:
    flags = []
    if not el["name"] and el["role"] != "generic":
        flags.append({"rule": "WCAG 2.2 SC 4.1.2 Name, Role, Value", "text": "No accessible name found."})
    b = el["box"]
    labelled_choice = el["role"] in ("checkbox", "radio") and el["name"]
    if el["role"] in ("button", "checkbox", "radio", "switch", "tab") and not labelled_choice and (b["w"] < 24 or b["h"] < 24):
        flags.append({"rule": "WCAG 2.2 SC 2.5.8 Target Size (Minimum)", "text": f'Target is {b["w"]}×{b["h"]} px, below 24×24 px.'})
    return flags


def same_element(a: dict, action: dict) -> bool:
    if action.get("testId") and a.get("testId"):
        return action["testId"] == a["testId"]
    ab, bb = a["box"], action.get("box")
    return bool(bb) and abs(ab["x"] - bb["x"]) < 3 and abs(ab["y"] - bb["y"]) < 3


def build_annotations(screen: Screen, screen_names: dict) -> tuple[list, list]:
    """Turn raw extraction into numbered markers with notes, plus screen-level flags."""
    data = screen.data
    markers, groups = [], {}
    for el in data["elements"]:
        if el.get("group"):
            g = groups.setdefault(el["group"], {"items": [], "box": el["groupBox"], "label": el.get("groupLabel", "")})
            g["items"].append(el)
            continue
        if el["role"] == "generic":
            continue
        note = describe_element(el)
        tested = [a for a in screen.actions if same_element(el, a)]
        for a in tested:
            if a.get("leadsTo"):
                note += f' Tested: {a["verb"]} opens {screen_names.get(a["leadsTo"], a["leadsTo"])}.'
            elif a.get("observed"):
                note += f' Tested: {a["verb"]} shows "{"; ".join(a["observed"])}".'
            else:
                v = f' "{a["value"]}"' if a.get("value") else ""
                note += f' Tested: {a["verb"]}{v}.'
        markers.append({
            "kind": "element", "role": el["role"], "name": el["name"], "testId": el.get("testId"),
            "box": el["box"], "note": note, "flags": element_flags(el, screen.viewport), "tested": bool(tested),
        })
    for g in groups.values():
        names = [i["name"] for i in g["items"]]
        label = g["label"] or "Grouped controls"
        markers.append({
            "kind": "group", "role": g["items"][0]["role"], "name": label, "testId": None, "box": g["box"],
            "note": f'{label}: {len(names)} {ROLE_WORD.get(g["items"][0]["role"], "control").lower()}s, from "{names[0]}" to "{names[-1]}". '
                    f'{sum(1 for i in g["items"] if i.get("disabled"))} disabled at capture.',
            "flags": [], "tested": any(same_element(i, a) for i in g["items"] for a in screen.actions),
        })
    # Things Mapii clicked that are not real controls (eg a div used as a button)
    for a in screen.actions:
        if a["verb"] != "click" or a.get("native", True) or not a.get("box") or a["box"]["w"] == 0 \
                or a["box"]["y"] >= screen.image["cssHeight"]:
            continue
        if any(same_element(m, a) for m in markers):
            continue
        kb = "It can receive keyboard focus" if a.get("focusable") else "It cannot receive keyboard focus"
        note = (f'Clickable {a["tag"]} "{short(a["target"], 50)}" acting as a control, with no button, link or form role. '
                f'{kb}. Tested: click' + (f' opens {screen_names.get(a["leadsTo"], a["leadsTo"])}.' if a.get("leadsTo") else "."))
        markers.append({"kind": "element", "role": "clickable", "name": a["target"], "testId": a.get("testId"), "box": a["box"],
                        "note": note, "tested": True,
                        "flags": [{"rule": "WCAG 2.2 SC 4.1.2 Name, Role, Value",
                                   "text": "Acts as a control but has no control role, so screen readers may not announce it."}]
                                 + ([] if a.get("focusable") else [{"rule": "WCAG 2.2 SC 2.1.1 Keyboard",
                                   "text": "Not focusable, so keyboard users may not be able to use it."}])})
    for a in data["alerts"]:
        markers.append({"kind": "message", "role": a["role"], "name": short(a["text"], 60), "testId": None,
                        "box": a["box"], "note": f'Message shown: "{short(a["text"], 160)}"', "flags": [], "tested": True})
    # Reading order: top to bottom, then left to right
    markers.sort(key=lambda m: (round(m["box"]["y"] / 12), m["box"]["x"]))
    for i, m in enumerate(markers, 1):
        m["n"] = i

    screen_flags = []
    for img in data["images"]:
        if img["alt"] is None:
            screen_flags.append({"rule": "WCAG 2.2 SC 1.1.1 Non-text Content", "text": "Image without an alt attribute.", "box": img["box"]})
    h1 = [h for h in data["headings"] if h["level"] == 1]
    if len(h1) != 1:
        screen_flags.append({"rule": "Heading structure", "text": f"{len(h1)} level-one headings on the page (one is expected).", "box": None})
    if not data["lang"]:
        screen_flags.append({"rule": "WCAG 2.2 SC 3.1.1 Language of Page", "text": "Page language is not set.", "box": None})
    if screen.viewport == "mobile" and data["page"]["width"] > VIEWPORTS["mobile"]["width"] + 2:
        screen_flags.append({"rule": "WCAG 2.2 SC 1.4.10 Reflow", "text": f'Page is {data["page"]["width"]} px wide at a 390 px viewport, so it scrolls sideways.', "box": None})
    return markers, screen_flags


# ---- output ----------------------------------------------------------------
def run(journey_name: str, base_url: str, out_dir: Path, viewports: list[str]):
    journey = importlib.import_module(f"journeys.{journey_name}")
    out_dir.mkdir(parents=True, exist_ok=True)
    all_screens, all_transitions, logs = [], [], {}
    with sync_playwright() as p:
        p.selectors.set_test_id_attribute(getattr(journey, "TEST_ID_ATTRIBUTE", "data-testid"))
        browser = p.chromium.launch()
        for vp in viewports:
            cfg = VIEWPORTS[vp]
            ctx = browser.new_context(
                viewport={"width": cfg["width"], "height": cfg["height"]}, device_scale_factor=cfg["scale"],
                is_mobile=cfg["mobile"], has_touch=cfg["mobile"], locale="en-GB", timezone_id="Europe/London",
            )
            page = ctx.new_page()
            page.set_default_timeout(10000)
            rec = Recorder(page, vp, base_url, out_dir)
            print(f"Walking {journey.PRODUCT['name']} at {vp} ({cfg['width']} px)")
            journey.walk(rec)
            all_screens += rec.screens
            all_transitions += rec.transitions
            logs[vp] = rec.log
            ctx.close()
        browser.close()

    names = {s.id: f"{s.stage} › {s.name}" for s in all_screens}
    screens_out = []
    signatures = {}
    for s in all_screens:
        markers, flags = build_annotations(s, names)
        sig = lambda m: (m["kind"], m["role"], m["name"], m["note"].split(" Tested:")[0])
        signatures[s.id] = {sig(m) for m in markers}
        if s.kind == "state" and s.parent in signatures:
            for m in markers:
                m["changed"] = sig(m) not in signatures[s.parent]
        d = s.data
        screens_out.append({
            "id": s.id, "viewport": s.viewport, "journey": journey.JOURNEY["name"], "stage": s.stage, "name": s.name,
            "kind": s.kind, "parent": s.parent, "url": s.url, "path": s.path, "title": d["title"],
            "description": s.description, "image": s.image,
            "headings": d["headings"], "markers": markers, "flags": flags, "tests": s.tests,
            "actions": [{k: a[k] for k in ("step", "verb", "target", "value") if a.get(k) is not None} | ({"leadsTo": a["leadsTo"]} if a.get("leadsTo") else {}) for a in s.actions],
            "counts": {
                "interactive": len([e for e in d["elements"] if e["role"] != "generic"]),
                "inputs": len([e for e in d["elements"] if e["role"] in ("textbox", "combobox", "checkbox", "radio", "slider", "file upload")]),
                "actions": len([e for e in d["elements"] if e["role"] in ("button", "link")]),
                "headings": len(d["headings"]), "images": len(d["images"]), "messages": len(d["alerts"]),
            },
            "copy": d["copy"], "landmarks": d["landmarks"],
        })

    the_map = {
        "mapii": MAPII_VERSION,
        "product": journey.PRODUCT,
        "journey": journey.JOURNEY,
        "capturedAt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "baseUrl": base_url,
        "viewports": {vp: VIEWPORTS[vp] for vp in viewports},
        "stages": journey.STAGES,
        "screens": screens_out,
        "transitions": all_transitions,
        "log": logs,
        "method": {
            "capture": "Playwright (Chromium). Full-page screenshots after the page settles.",
            "structure": "DOM and accessibility properties read in the page: roles, accessible names, states, positions.",
            "flags": "Deterministic checks only, each citing its rule. Flags are prompts for the designer, not verdicts.",
        },
    }
    (out_dir / "map.json").write_text(json.dumps(the_map, indent=2, ensure_ascii=False))

    # Single-file bundle for the Figma plugin: the map plus every screenshot as base64
    bundle = dict(the_map)
    bundle["images"] = {s["image"]["file"]: base64.b64encode((out_dir / s["image"]["file"]).read_bytes()).decode() for s in screens_out}
    (out_dir / "mapii-bundle.json").write_text(json.dumps(bundle, ensure_ascii=False))
    print(f"Wrote {len(screens_out)} screens, {len(all_transitions)} transitions to {out_dir}")


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).parent))
    ap = argparse.ArgumentParser(description="Mapii capture engine")
    ap.add_argument("--journey", default="haven_pine")
    ap.add_argument("--base-url", default="http://localhost:5173")
    ap.add_argument("--out", default="examples/haven-pine")
    ap.add_argument("--viewports", default="desktop,mobile")
    a = ap.parse_args()
    run(a.journey, a.base_url, Path(a.out), a.viewports.split(","))
