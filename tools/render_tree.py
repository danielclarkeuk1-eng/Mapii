"""Draws a preview PNG of the layer tree written by tools/figma_mock.js.

Approximate only (fonts and wrapping differ from Figma), but good enough to
check layout, overlaps and spacing without opening Figma.
    python tools/render_tree.py /tmp/tree.json examples/haven-pine out.png "Cover" 0.5
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONTS = {
    "Regular": "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "Medium": "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "Semi Bold": "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "Bold": "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
}
_cache = {}


def font(style, size):
    key = (style, size)
    if key not in _cache:
        _cache[key] = ImageFont.truetype(FONTS.get(style, FONTS["Regular"]), max(4, int(size)))
    return _cache[key]


def colour(fill):
    c = fill["color"]
    a = fill.get("opacity", 1)
    return (int(c["r"] * 255), int(c["g"] * 255), int(c["b"] * 255), int(a * 255))


def wrap(draw, text, f, width):
    lines = []
    for para in text.split("\n"):
        cur = ""
        for word in para.split(" "):
            trial = (cur + " " + word).strip()
            if draw.textlength(trial, font=f) > width and cur:
                lines.append(cur)
                cur = word
            else:
                cur = trial
        lines.append(cur)
    return lines


def render(node, img, draw, ox, oy, s, base):
    x, y = ox + node["x"] * s, oy + node["y"] * s
    w, h = node["w"] * s, node["h"] * s
    t = node["type"]
    if t in ("FRAME", "RECTANGLE", "ELLIPSE"):
        for f in node.get("fills", []):
            if f["type"] == "SOLID":
                if t == "ELLIPSE":
                    draw.ellipse([x, y, x + w, y + h], fill=colour(f))
                else:
                    draw.rounded_rectangle([x, y, x + w, y + h], radius=node.get("r", 0) * s, fill=colour(f))
            elif f["type"] == "IMAGE" and f.get("file"):
                src = Image.open(base / f["file"]).convert("RGB")
                tw = max(1, int(w))
                th = max(1, int(src.height * tw / src.width))
                src = src.resize((tw, th))
                src = src.crop((0, 0, tw, min(th, max(1, int(h)))))
                img.paste(src, (int(x), int(y))) if img.mode == "RGB" else img.paste(src.convert("RGBA"), (int(x), int(y)))
        for st in node.get("strokes", []):
            if t == "ELLIPSE":
                draw.ellipse([x, y, x + w, y + h], outline=colour(st), width=max(1, int(2 * s)))
            else:
                draw.rounded_rectangle([x, y, x + w, y + h], radius=node.get("r", 0) * s, outline=colour(st), width=max(1, int(2 * s)))
    elif t == "TEXT":
        f = font(node["style"], node["size"] * s)
        text = node["text"].upper() if node.get("upper") else node["text"]
        fill = colour(node["fills"][0]) if node.get("fills") else (0, 0, 0, 255)
        lines = text.split("\n") if node.get("hug") else wrap(draw, text, f, w + 2)
        lh = node["lh"] * s
        for i, line in enumerate(lines):
            lx = x
            if node.get("align") == "CENTER":
                lx = x + (w - draw.textlength(line, font=f)) / 2
            draw.text((lx, y + i * lh + (lh - node["size"] * s) / 2), line, font=f, fill=fill)
    elif t == "VECTOR" and node.get("network"):
        v = node["network"]["vertices"]
        col = colour(node["strokes"][0]) if node.get("strokes") else (0, 0, 0, 255)
        x2, y2 = x + v[1]["x"] * s, y + v[1]["y"] * s
        draw.line([x, y, x2, y2], fill=col, width=max(1, int(2 * s)))
        a = 10 * s
        draw.line([x2, y2, x2 - a, y2 - a * 0.7], fill=col, width=max(1, int(2 * s)))
        draw.line([x2, y2, x2 - a, y2 + a * 0.7], fill=col, width=max(1, int(2 * s)))
    if node.get("clip") and node.get("children"):
        layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer, "RGBA")
        for c in node["children"]:
            render(c, layer, ld, x, y, s, base)
        box = tuple(int(v) for v in (x, y, x + w, y + h))
        region = layer.crop(box)
        img.paste(region, box[:2], region)
        return
    for c in node.get("children", []):
        render(c, img, draw, x, y, s, base)


def main(tree_path, base, out, name, scale):
    tree = json.loads(Path(tree_path).read_text())
    base = Path(base)
    if name == "PAGE":
        nodes = tree["children"]
    else:
        nodes = [n for n in tree["children"] if n["name"] == name or n["name"].startswith(name)][:1]
    minx = min(n["x"] for n in nodes); miny = min(n["y"] for n in nodes)
    maxx = max(n["x"] + n["w"] for n in nodes); maxy = max(n["y"] + n["h"] for n in nodes)
    W, H = int((maxx - minx) * scale) + 2, int((maxy - miny) * scale) + 2
    img = Image.new("RGB", (W, H), (229, 229, 229))
    draw = ImageDraw.Draw(img, "RGBA")
    for n in nodes:
        render(n, img, draw, -minx * scale, -miny * scale, scale, base)
    img.save(out)
    print(out, img.size)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], float(sys.argv[5]))
