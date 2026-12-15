# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools[woff]==4.60.1", "skia-pathops==0.9.2", "ttfautohint-py==0.6.1"]
# ///
"""Build the Vũ family from the skeletons in glyphs.py.
Run: uv run scripts/vu/build.py [out_dir]"""

import io
import math
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from fontTools.agl import AGL2UV
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from ttfautohint import ttfautohint

import glyphs as G
from engine import Nib, curve, line, sweep, to_quadratic_contours

ROOT = Path(__file__).resolve().parents[2]

CUTS = {
    "vu-display": {"family": "Vu Display", "angle": 18, "flick": 1.0, "word": 300, "space": {"S": 60, "R": 42, "D": 8, "T": 24},
                      "weights": {200: (23, 2.4), 300: (29, 3.4)}, "loop_l": True},
    "vu-sans": {"family": "Vu Sans", "angle": 20, "flick": 0.78, "word": 285, "space": {"S": 72, "R": 52, "D": 14, "T": 32},
                   "weights": {400: (40, 20), 500: (49, 24.5), 600: (60, 29)}, "loop_l": False},
    "vu-sans-italic": {"family": "Vu Sans", "italic": 9, "angle": 22, "flick": 0.9, "word": 270,
                          "space": {"S": 62, "R": 44, "D": 10, "T": 26}, "weights": {400: (40, 20), 600: (60, 29)}, "loop_l": True},
    "vu-display-italic": {"family": "Vu Display", "italic": 9, "angle": 20, "flick": 1.05, "word": 285,
                             "space": {"S": 52, "R": 36, "D": 6, "T": 20}, "weights": {200: (23, 2.4), 300: (29, 3.4)}, "loop_l": True},
    "vu-mono": {"family": "Vu Mono", "mono": 600, "angle": 20, "flick": 0.78, "space": {},
                   "weights": {400: (43, 22), 500: (51, 26)}},
}

NAMES = {
    " ": "space", ".": "period", ",": "comma", ":": "colon", ";": "semicolon", "!": "exclam", "?": "question",
    "'": "quotesingle", '"': "quotedbl", "\u2018": "quoteleft", "\u2019": "quoteright", "\u201c": "quotedblleft",
    "\u201d": "quotedblright", "-": "hyphen", "\u2013": "endash", "\u2014": "emdash", "(": "parenleft", ")": "parenright",
    "[": "bracketleft", "]": "bracketright", "{": "braceleft", "}": "braceright", "/": "slash", "\\": "backslash",
    "|": "bar", "_": "underscore", "+": "plus", "\u2212": "minus", "=": "equal", "<": "less", ">": "greater",
    "*": "asterisk", "#": "numbersign", "%": "percent", "&": "ampersand", "@": "at", "$": "dollar", "^": "asciicircum",
    "~": "asciitilde", "`": "grave", "\u2026": "ellipsis", "\u00b7": "periodcentered", "\u2022": "bullet",
    "\u2192": "arrowright", "\u2190": "arrowleft", "\u00d7": "multiply", "\u00b0": "degree", "\u00a9": "copyright",
    "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine",
}
EXTRA_UV = {"onesuperior": 0xB9, "twosuperior": 0xB2, "threesuperior": 0xB3, "dotlessj": 0x237, "checkmark": 0x2713}
MARK_CHARS = {"\u0300": "grave", "\u0301": "acute", "\u0302": "circumflex", "\u0303": "tilde", "\u0304": "macron",
              "\u0306": "breve", "\u0307": "dotaccent", "\u0308": "dieresis", "\u030a": "ring", "\u030b": "hungarumlaut",
              "\u030c": "caron", "\u0309": "hook", "\u0323": "dotbelow", "\u0326": "commaaccent", "\u0327": "cedilla",
              "\u0328": "ogonek", "\u031b": "horn"}
BELOW = {"dotbelow", "cedilla", "ogonek", "commaaccent"}
SPACING = {0xB4: "acute", 0xA8: "dieresis", 0xAF: "macron", 0xB8: "cedilla", 0x2C6: "circumflex", 0x2C7: "caron",
           0x2D8: "breve", 0x2D9: "dotaccent", 0x2DA: "ring", 0x2DB: "ogonek", 0x2DC: "tilde", 0x2DD: "hungarumlaut"}
HORN = {
    "o": curve(424, 438, 474, 452, 510, 492, 508, 556),
    "u": curve(454, 486, 504, 494, 534, 530, 530, 596),
    "O": curve(648, 598, 708, 616, 746, 662, 742, 742),
    "U": curve(574, 668, 630, 680, 664, 720, 660, 804),
}
ASCENDING = set("bdhkl")
COMMA_BELOW = set("GKLNRgklnr")  # Latvian/Romanian letters take a comma, not a cedilla
CASE = {"hyphen": 64, "endash": 64, "emdash": 64, "parenleft": 70, "parenright": 70, "bracketleft": 70, "bracketright": 70,
        "braceleft": 70, "braceright": 70, "guillemotleft": 90, "guillemotright": 90, "guilsinglleft": 90, "guilsinglright": 90,
        "periodcentered": 60, "bullet": 60}
# Each cut ships as two files; the browser only fetches the second when a page uses Greek or Cyrillic.
SPLIT = {
    "": [(0x0, 0x24F), (0x2B0, 0x36F), (0x1E00, 0x1EFF), (0x2000, 0x20CF), (0x2100, 0x22FF), (0x2700, 0x27BF)],
    "-ext": [(0x370, 0x3FF), (0x400, 0x4FF)],
}
FIGURES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]


def charset():
    """Vietnamese, Latin-1 and Latin Extended-A, plus Romanian comma letters."""
    out = set()
    for v in ["a", "a\u0306", "a\u0302", "e", "e\u0302", "i", "o", "o\u0302", "o\u031b", "u", "u\u031b", "y"]:
        for t in ["", "\u0300", "\u0301", "\u0309", "\u0303", "\u0323"]:
            out.add(unicodedata.normalize("NFC", v + t))
            out.add(unicodedata.normalize("NFC", v.upper() + t))
    for cp in list(range(0xC0, 0x180)) + [0x218, 0x219, 0x21A, 0x21B, 0x1EBC, 0x1EBD] + list(range(0x386, 0x3D0)) + list(range(0x400, 0x460)):
        c = chr(cp)
        d = unicodedata.normalize("NFD", c)
        if len(d) > 1 and all(m in MARK_CHARS for m in d[1:]):
            out.add(c)
    return sorted(out)


def shear(pts, k):
    return [(x + y * k, y) for x, y in pts] if k else pts


class Font:
    def __init__(self, cut: str, weight: int):
        spec = CUTS[cut]
        a, b = spec["weights"][weight]
        self.nib = Nib(a, b, spec["angle"])
        self.light = Nib(a * 0.78, b * 0.78, spec["angle"])
        self.rev = {}
        self.stem = self.nib.thickness(90)
        self.r = self.stem * 0.62
        self.space = spec["space"]
        self.flick = spec["flick"]
        self.mono = spec.get("mono")
        self.italic = spec.get("italic", 0)
        self.k = math.tan(math.radians(self.italic))
        self.loop_l = spec.get("loop_l", False)
        self.word = spec.get("word", 250)
        self.cut, self.weight, self.family = cut, weight, spec["family"]
        self.glyphs, self.metrics, self.cmap, self.info = {}, {}, {}, {}
        self.rings, self.parts, self.subs = {}, {}, {}
        self.ccmp = []

    def outline(self, strokes, fills, nib=None):
        rings = sweep([shear(s, self.k) for s in strokes], nib or self.nib, [shear(f, self.k) for f in fills])
        return rings, to_quadratic_contours(rings)

    def _emit(self, contours, dx):
        pen = TTGlyphPen(None)
        for c in contours:
            pts = [p for _, seg in c for p in seg]
            if max(p[0] for p in pts) - min(p[0] for p in pts) < 4 and max(p[1] for p in pts) - min(p[1] for p in pts) < 4:
                continue  # rounding specks
            start = c[0][1][0]
            pen.moveTo((round(start[0] + dx), round(start[1])))
            for _, pts in c:
                pen.qCurveTo(*[(round(x + dx), round(y)) for x, y in pts[1:]])
            pen.closePath()
        return pen.glyph()

    def draw(self, name, strokes, fills, sides, centre_x=None, uni=None):
        pts = [p for s in strokes + list(fills) for p in s]
        if pts and centre_x is None:
            centre_x = (min(p[0] for p in pts) + max(p[0] for p in pts)) / 2
        nib = self.light if name in G.LIGHT else self.nib
        rings, contours = self.outline(strokes, fills, nib)
        if rings and self.mono:
            room = self.mono - 2 * 56
            width = max(p[0] for r in rings for p in r) - min(p[0] for r in rings for p in r)
            if width > room:
                # squeeze the skeleton, not the outline, so the pen keeps its weight
                f = (room - self.stem) / (width - self.stem)
                x0 = min(p[0] for p in pts)
                sq = lambda s: [(x0 + (x - x0) * f, y) for x, y in s]
                strokes, fills = [sq(s) for s in strokes], [sq(s) for s in fills]
                centre_x = x0 + (centre_x - x0) * f
                rings, contours = self.outline(strokes, fills, nib)
        if rings:
            xmin = min(p[0] for r in rings for p in r)
            xmax = max(p[0] for r in rings for p in r)
            if self.mono:
                dx = (self.mono - (xmax - xmin)) / 2 - xmin
                adv = self.mono
            else:
                # "H": a descender tail that may hang under the previous letter
                hang = sides[0] == "H"
                left = min(p[0] for r in rings for p in r if p[1] >= 0) if hang else xmin
                lsb = self.space.get("T" if hang else sides[0], 0)
                dx = lsb - left
                adv = round(xmax - left + lsb + self.space.get(sides[1], 0))
            self.glyphs[name] = self._emit(contours, dx)
            self.rings[name] = [[(x + dx, y) for x, y in r] for r in rings]
            self.info[name] = {"xmin": xmin + dx, "xmax": xmax + dx, "centre": centre_x + dx}
        else:
            adv = self.mono or (self.word if name in ("space", "nbspace") else 0)
            self.glyphs[name] = TTGlyphPen(None).glyph()
            self.info[name] = {"xmin": 0, "xmax": adv, "centre": adv / 2}
        self.metrics[name] = adv
        if uni is not None:
            self.cmap[uni] = name

    def mark(self, name, strokes, fills):
        rings, contours = self.outline(strokes, fills)
        self.rings[name] = rings
        self.glyphs[name] = self._emit(contours, 0)
        self.metrics[name] = 0

    def composite(self, name, parts, adv, uni=None):
        pen = TTGlyphPen(self.glyphs)
        for glyph, dx, dy in parts:
            pen.addComponent(glyph, (1, 0, 0, 1, round(dx), round(dy)))
        self.glyphs[name] = pen.glyph()
        self.metrics[name] = adv
        if uni is not None:
            self.cmap[uni] = name
        self.parts[name] = parts

    # ---------- kerning ----------
    BAND = 20

    def all_rings(self, name):
        if name in self.parts:
            return [[(x + dx, y + dy) for x, y in r] for g, dx, dy in self.parts[name] for r in self.all_rings(g)]
        return self.rings.get(name, [])

    def profile(self, name):
        prof = {}
        for r in self.all_rings(name):
            n = len(r)
            for i in range(n):
                (x1, y1), (x2, y2) = r[i], r[(i + 1) % n]
                lo, hi = sorted((y1, y2))
                for b in range(math.ceil(lo / self.BAND), math.floor(hi / self.BAND) + 1):
                    y = b * self.BAND
                    xs = (x1, x2) if y1 == y2 else (x1 + (y - y1) * (x2 - x1) / (y2 - y1),)
                    for x in xs:
                        cur = prof.get(b)
                        prof[b] = (min(cur[0], x), max(cur[1], x)) if cur else (x, x)
        return prof

    def uv_of(self, name):
        if self.rev.get(None) != len(self.cmap):
            self.rev = {g: u_ for u_, g in sorted(self.cmap.items(), reverse=True)}
            self.rev[None] = len(self.cmap)
        return self.rev.get(name)

    def is_upper(self, name):
        base = self.parts[name][0][0] if name in self.parts else name
        uv = self.uv_of(base.split(".")[0])
        return uv is not None and unicodedata.category(chr(uv)) == "Lu"

    def script(self, name):
        base = self.parts[name][0][0] if name in self.parts else name
        uv = self.uv_of(base.split(".")[0])
        word = unicodedata.name(chr(uv), "LATIN").split()[0] if uv else "LATIN"
        return word if word in ("GREEK", "CYRILLIC") else "LATIN"

    def kerning(self):
        """Class kerning: glyphs that share a base and the same kind of marks share a class.
        Each class carries the union of its members' outlines, so marks can never collide."""
        letter_uv = {g for u, g in self.cmap.items() if unicodedata.category(chr(u)).startswith("L")}
        letter_uv |= {"f_f"} if "f_f" in self.glyphs else set()
        letters = sorted(letter_uv | {n for n in self.glyphs if n.endswith(".ss01") and n in self.rings or n in self.parts and n.endswith(".ss01")})
        after = ["period", "comma", "colon", "semicolon", "quoteright", "quotedblright", "parenright", "hyphen", "guillemotright"]
        before = ["quoteleft", "quotedblleft", "parenleft", "hyphen", "guillemotleft"]

        def key(n):
            if n not in self.parts:
                return (n, "")
            kinds = sorted({("b" if g.split(".")[0] in BELOW else "r" if g == "caronalt" else "t") for g, _, _ in self.parts[n][1:]})
            return (self.parts[n][0][0], "".join(kinds))

        groups = {}
        for n in letters:
            groups.setdefault(key(n), []).append(n)
        for n in set(after + before):
            groups.setdefault((n, "p"), [n])
        prof = {}
        for k, members in groups.items():
            u = {}
            for m in members:
                for b, (lo, hi) in self.profile(m).items():
                    cur = u.get(b)
                    u[b] = (min(cur[0], lo), max(cur[1], hi)) if cur else (lo, hi)
            prof[k] = u
        upper = {k: self.is_upper(k[0]) for k in groups}
        script = {k: self.script(k[0]) for k in groups}
        adv = {k: self.metrics[groups[k][0]] for k in groups}

        def gap(l, r, zone, cap=None):
            cap = cap or self.gap_cap
            pl, pr = prof[l], prof[r]
            gaps, tightest = [], 1e9
            for b in range(zone[0] // self.BAND, zone[1] // self.BAND + 1):
                gaps.append(min(adv[l] - pl[b][1] + pr[b][0], cap) if b in pl and b in pr else cap)
            below = 1e9
            for b in set(pl) & set(pr):
                d = adv[l] - pl[b][1] + pr[b][0]
                if b >= 0:
                    tightest = min(tightest, d)
                else:
                    below = min(below, d)
            # under the baseline (italic f, g, j, y tails) letters only need to not touch
            if below < 1e8:
                tightest = min(tightest, below + safe_for[True] - self.stem * 0.4)
            return sum(gaps) / len(gaps), tightest

        zl, zu = (0, G.X), (0, G.C)
        self.gap_cap = 400
        safe_for = {True: 0}
        target = {False: gap(("n", ""), ("n", ""), zl)[0], True: gap(("H", ""), ("H", ""), zu)[0]}
        # open shapes (E F L T K) read as more white than they are: count at most 1.45x the
        # target per band, and never let two letters come closer than ~70% of the normal gap
        self.gap_cap = 1.45 * max(target.values())
        safe_for = {big: max(self.stem * 0.9, (0.7 if big else 0.42) * target[big]) for big in target}
        lefts = [k for k in groups if k[1] != "p" or k[0] in before]
        rights = [k for k in groups if k[1] != "p" or k[0] in after]
        pairs = {}
        for l in lefts:
            for r in rights:
                if l[1] == "p" and r[1] == "p":
                    continue
                if l[1] != "p" and r[1] != "p" and script[l] != script[r]:
                    continue
                big = (upper[l] if l[1] != "p" else True) or (upper[r] if r[1] != "p" else True)
                eff, tight = gap(l, r, zu if big else zl)
                k = max(-130, min(50, (target[big] - eff) * 0.7))
                safe = safe_for[big]
                if tight + k < safe and tight < 1e8:
                    k = min(safe - tight, 50)
                k = int(round(k / 5) * 5)
                if abs(k) >= 10:
                    pairs[(l, r)] = k
        cls = lambda side, k: f"@{side}_{k[0].replace('.', '_')}_{k[1]}"
        used_l = {l for l, _ in pairs}
        used_r = {r for _, r in pairs}
        fea = "".join(f"{cls('L', k)} = [{' '.join(groups[k])}];\n" for k in sorted(used_l))
        fea += "".join(f"{cls('R', k)} = [{' '.join(groups[k])}];\n" for k in sorted(used_r))
        fea += "feature kern {\n" + "".join(f"  pos {cls('L', l)} {cls('R', r)} {k};\n" for (l, r), k in sorted(pairs.items())) + "} kern;\n"
        return fea, len(pairs)

    # ---------- assembly ----------
    def build(self):
        base = (G.mono if self.mono else G.build)(self.r, self.flick)
        centre = dict(G.CENTRE)
        if not self.mono:
            alt = {"l": "l.plain", "lslash": "lslash.plain", "ldot": "ldot.plain"}
            for k, plain in alt.items():
                loop = base[k]
                base[k], base[k + ".ss01"] = (loop, base[plain]) if self.loop_l else (base[plain], loop)
                del base[plain]
            centre["l"], centre["l.ss01"] = (168, 10) if self.loop_l else (10, 168)
        else:
            centre["l"] = 10
        if self.italic:
            base["f"], base["f_f"] = base["f.italic"], base["f_f.italic"]
        base.pop("f.italic", None)
        base.pop("f_f.italic", None)
        uv = dict(AGL2UV)
        uv.update(EXTRA_UV)
        by_name = {n: c for c, n in NAMES.items()}
        for name, (strokes, fills, sides) in base.items():
            char = by_name.get(name, name if len(name) == 1 else None)
            code = ord(char) if char else (uv.get(name) if "." not in name else None)
            if code is None and name.startswith("uni") and len(name) == 7:
                code = int(name[3:], 16)
            self.draw(name, strokes, fills, sides, centre.get(name, centre.get(G.ALIAS.get(name))), code)
        self.cmap[0x37E] = "semicolon"
        self.cmap[0x387] = "periodcentered"
        self.draw("nbspace", [], [], "--", None, 0xA0)
        for b, horn in HORN.items():
            strokes, fills, sides = base[b]
            self.draw(f"{b}horn", strokes + [horn], fills, sides, centre.get(b), ord(unicodedata.normalize("NFC", b + "\u031b")))
        self.draw("dcroat", base["d"][0] + [line(300, 640, 560, 640)], [], "RT", centre["d"], ord("đ"))
        self.draw("Dcroat", base["D"][0] + [line(-96, 350, 200, 350)], [], "SR", None, ord("Đ"))
        self.cmap[0xD0] = "Dcroat"
        self.cmap[0xAD] = "hyphen"
        for cap in (False, True):
            for m, (strokes, fills) in G.marks(self.r, cap).items():
                self.mark(m + "comb" + (".cap" if cap else ""), strokes, fills)
        for ch, m in MARK_CHARS.items():
            self.cmap[ord(ch)] = m + "comb"
        for ch in charset():
            self.compose(ch)
        if not self.mono:
            for n in [n for n, p in self.parts.items() if p[0][0] in ("l", "lslash")]:
                self.compose(chr(next(u for u, g in self.cmap.items() if g == n)), ss01=True)
        q = self.metrics["quoteright"]
        self.composite("napostrophe", [("quoteright", 0, 0), ("n", q - (self.space.get("T", 0) if not self.mono else 0), 0)],
                       self.mono or q + self.metrics["n"] - self.space.get("T", 0), 0x149)
        for code, m in SPACING.items():
            dy = 0 if m in BELOW else G.X + 104
            self.composite(m, [(m + "comb", 150 + dy * self.k, dy)], self.mono or 300, code)
        if not self.mono:
            width = max(self.metrics[f] for f in FIGURES)
            for f in FIGURES:
                shift = (width - self.metrics[f]) / 2
                self.composite(f + ".tnum", [(f, shift, 0)], width)
        for g, dy in CASE.items():
            self.composite(g + ".case", [(g, dy * self.k, dy)], self.metrics[g])
        self.glyphs[".notdef"] = TTGlyphPen(None).glyph()
        self.metrics[".notdef"] = self.mono or 500

    def foot(self, b, up=None):
        """Height at which marks above a base sit."""
        if up if up is not None else self.is_upper(b):
            return G.C + 96
        return G.A + 70 if b.split(".")[0] in ASCENDING else G.X + 104

    def compose(self, ch, ss01=False):
        parts = unicodedata.normalize("NFD", ch)
        b, ms = parts[0], [MARK_CHARS[m] for m in parts[1:]]
        if "horn" in ms:
            ms.remove("horn")
            b = f"{b}horn"
            if not ms:
                return
        if not ms:
            return
        letter = parts[0]
        up = letter.isupper()
        if not b.endswith("horn"):
            b = self.cmap.get(ord(letter))
            if b is None:
                return
        if letter in "ij\u0456\u0458" and any(m not in BELOW for m in ms):
            b = "dotlessi" if letter in "i\u0456" else "dotlessj"
        if ss01:
            b = b + ".ss01"
        if letter in COMMA_BELOW and "cedilla" in ms:
            ms[ms.index("cedilla")] = "commaturned" if letter == "g" else "commaaccent"
        if letter in "dLlt" and "caron" in ms:
            ms[ms.index("caron")] = "caronalt"
        info = self.info[b]
        cx = info["centre"]
        foot = self.foot(b, up)
        suffix = ".cap" if up or foot > G.A else ""
        k = self.k
        comps = [(b, 0, 0)]
        adv = self.metrics[b]
        if up and "GREEK" in unicodedata.name(letter) and "acute" in ms:
            # Greek capitals carry the tonos in front of the letter, not above it
            shift = 150
            comps = [(b, shift, 0), ("acutecomb.cap", 40 + (G.C - 120) * k, G.C - 120)]
            ms = [m for m in ms if m != "acute"]
            cx += shift
            adv += shift
        above = [m for m in ms if m not in BELOW]
        stacked = bool(above) and above[0] in ("circumflex", "breve")
        for i, m in enumerate(above):
            if m == "caronalt":
                x = info["xmax"] + (40 if letter != "L" else -120)
                y = (G.A if letter in "dlt" else G.C) - 4 * self.r
                if letter == "t":
                    x, y = info["xmax"] + 30, 600 - 4 * self.r
                comps.append(("caronaltcomb", x, y))
                continue
            if m == "commaturned":
                comps.append(("commaturnedcomb", cx + foot * k, G.X + 60))
                continue
            if m == "dieresis":
                y = foot - 40
            elif i == 0:
                y = foot
            elif stacked and above[0] == "circumflex" and m in ("acute", "grave", "hook"):
                comps.append((m + "comb" + suffix, cx + 186 + (foot + 96) * k, foot + 96))
                continue
            else:
                y = foot + (176 if stacked and m == "tilde" and above[0] == "circumflex" else 140)
            comps.append((m + "comb" + suffix, cx + y * k, y))
        for m in ms:
            if m == "dotbelow":
                comps.append(("dotbelowcomb", cx + (120 if letter == "y" else 0) - 150 * k, 0))
            elif m == "ogonek":
                x = info["xmax"] - (90 if up else 70) if letter not in "eE" else cx + 40
                comps.append(("ogonekcomb", x, 0))
            elif m in ("cedilla", "commaaccent"):
                comps.append((m + "comb", cx - 60 * k, 0))
        name = f"uni{ord(ch):04X}" + (".ss01" if ss01 else "")
        self.composite(name, comps, adv, None if ss01 else ord(ch))
        if not ss01:
            seq = [self.cmap[ord(c)] for c in parts]
            variants = {tuple(seq)}
            for n in range(2, len(parts)):
                pre = unicodedata.normalize("NFC", parts[:n])
                if len(pre) == 1 and ord(pre) in self.cmap:
                    variants.add(tuple([self.cmap[ord(pre)]] + seq[n:]))
            for v in variants:
                self.ccmp.append((v, name))

    def features(self):
        marks = [n for n in self.glyphs if n.endswith("comb") or n.endswith("comb.cap")]
        top = sorted(m for m in marks if m.split("comb")[0] not in BELOW | {"horn", "caronalt", "commaturned"})
        bottom = sorted(m for m in marks if m.split("comb")[0] in BELOW)
        lc_top = [m for m in top if not m.endswith(".cap")]
        bases = sorted(n for n in self.glyphs if n not in marks and n != ".notdef")
        uv_of = {g: u for u, g in self.cmap.items()}
        letters = [n for n in bases if n in uv_of and unicodedata.category(chr(uv_of[n])).startswith("L") and n not in self.parts]
        caps = [n for n in letters if unicodedata.category(chr(uv_of[n])) == "Lu"]
        fea = ["languagesystem DFLT dflt;", "languagesystem latn dflt;",
               f"table GDEF {{ GlyphClassDef [{' '.join(bases)}], , [{' '.join(marks)}], ; }} GDEF;",
               f"@TOP = [{' '.join(lc_top)}];", f"@TOPCAP = [{' '.join(m + '.cap' for m in lc_top)}];"]
        lig = "".join(f"    sub {' '.join(seq)} by {name};\n" for seq, name in sorted(self.ccmp, key=lambda x: -len(x[0])))
        fea.append("feature ccmp {\n  lookup ccmp_compose {\n" + lig + "  } ccmp_compose;\n"
                   "  lookup ccmp_dotless {\n    sub [i j]' @TOP by [dotlessi dotlessj];\n  } ccmp_dotless;\n"
                   f"  lookup ccmp_capmarks {{\n    sub [{' '.join(caps)}] @TOP' by @TOPCAP;\n  }} ccmp_capmarks;\n}} ccmp;")
        anchors = ["markClass [" + " ".join(top) + "] <anchor 0 0> @MT;", "markClass [" + " ".join(bottom) + "] <anchor 0 0> @MB;"]
        body = []
        for n in letters + ["dotlessi", "dotlessj"]:
            info = self.info[n]
            y = self.foot(n)
            body.append(f"  pos base {n} <anchor {round(info['centre'] + y * self.k)} {y}> mark @MT <anchor {round(info['centre'])} 0> mark @MB;")
        fea += anchors + ["feature mark {\n" + "\n".join(body) + "\n} mark;",
                          "feature mkmk {\n" + "\n".join(f"  pos mark {m} <anchor {round(140 * self.k)} 140> mark @MT;" for m in top) + "\n} mkmk;"]
        case = " ".join(CASE)
        fea.append(f"feature case {{\n  sub [{case}] by [{' '.join(g + '.case' for g in CASE)}];\n}} case;")
        if not self.mono:
            fea.append(f"feature tnum {{\n  sub [{' '.join(FIGURES)}] by [{' '.join(f + '.tnum' for f in FIGURES)}];\n}} tnum;")
            fea.append("feature liga {\n  sub f f by f_f;\n} liga;")
            alts = sorted(n for n in self.glyphs if n.endswith(".ss01"))
            label = "Plain l" if self.loop_l else "Looped l"
            fea.append("feature ss01 {\n  featureNames { name \"" + label + "\"; };\n"
                       f"  sub [{' '.join(a[:-5] for a in alts)}] by [{' '.join(alts)}];\n}} ss01;")
        return "\n".join(fea) + "\n"

    def save(self, out: Path):
        order = [".notdef"] + sorted(n for n in self.glyphs if n != ".notdef")
        fb = FontBuilder(1000, isTTF=True)
        fb.setupGlyphOrder(order)
        fb.setupCharacterMap(self.cmap)
        fb.setupGlyf(self.glyphs)
        glyf = fb.font["glyf"]
        hm = {}
        for n in order:
            g = glyf[n]
            g.recalcBounds(glyf)
            hm[n] = (self.metrics[n], getattr(g, "xMin", 0))
        fb.setupHorizontalMetrics(hm)
        fb.setupHorizontalHeader(ascent=960, descent=-270)
        style = {200: "ExtraLight", 300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold"}[self.weight]
        if self.italic:
            style = "Italic" if style == "Regular" else style + " Italic"
        ribbi = style in ("Regular", "Italic")
        ps = self.family.replace(" ", "") + "-" + style.replace(" ", "")
        fb.setupNameTable({
            "copyright": "Copyright 2026 anhtri2407. Drawn from scratch.",
            "familyName": self.family if ribbi else f"{self.family} {style.replace(' Italic', '')}",
            "styleName": "Italic" if self.italic else "Regular",
            "uniqueFontIdentifier": f"{ps};1.100",
            "fullName": f"{self.family} {style}",
            "psName": ps,
            "designer": "anhtri2407 (Vũ)",
            "version": "Version 1.100",
            "typographicFamily": self.family,
            "typographicSubfamily": style,
            "licenseDescription": "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
            "licenseInfoURL": "https://openfontlicense.org",
        })
        sel = (0x01 if self.italic else 0) | (0x40 if style == "Regular" else 0)
        fb.setupOS2(sTypoAscender=780, sTypoDescender=-240, sTypoLineGap=0, usWinAscent=1000, usWinDescent=300,
                    sxHeight=G.X, sCapHeight=G.C, usWeightClass=self.weight, achVendID="ANHT", fsType=0, fsSelection=sel)
        if self.mono:
            fb.font["OS/2"].panose.bFamilyType, fb.font["OS/2"].panose.bProportion = 2, 9
        fb.setupPost(italicAngle=-self.italic, isFixedPitch=1 if self.mono else 0)
        if self.italic:
            fb.font["head"].macStyle |= 0x02
            fb.font["hhea"].caretSlopeRise, fb.font["hhea"].caretSlopeRun = 1000, round(1000 * self.k)
        fea = self.features()
        kern_n = 0
        if not self.mono:
            kern, kern_n = self.kerning()
            fea += kern
        addOpenTypeFeaturesFromString(fb.font, fea)
        raw = io.BytesIO()
        fb.font.save(raw)
        font = TTFont(io.BytesIO(ttfautohint(in_buffer=raw.getvalue(), no_info=True, hint_composites=True)))
        hinted = self._bytes(font)
        sizes = []
        for suffix, ranges in SPLIT.items():
            part = TTFont(io.BytesIO(hinted))
            opts = subset.Options()
            opts.layout_features, opts.name_IDs, opts.name_languages = ["*"], ["*"], ["*"]
            opts.hinting, opts.notdef_outline, opts.glyph_names, opts.legacy_kern = True, True, False, False
            sub = subset.Subsetter(opts)
            sub.populate(unicodes=[c for c in self.cmap if any(lo <= c <= hi for lo, hi in ranges)])
            sub.subset(part)
            part.flavor = "woff2"
            path = out / f"{self.cut}-{self.weight}{suffix}.woff2"
            part.save(path)
            sizes.append(f"{path.name} {path.stat().st_size / 1024:.1f} KB")
        print(f"{self.cut}-{self.weight:<4} {len(order)} glyphs  {len(self.cmap)} chars  stem {self.stem:.0f}  {kern_n} kern class pairs  |  " + "  ".join(sizes))

    @staticmethod
    def _bytes(font):
        buf = io.BytesIO()
        font.save(buf)
        return buf.getvalue()


if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public" / "fonts"
    out.mkdir(parents=True, exist_ok=True)
    only = sys.argv[2:] or None
    for cut, spec in CUTS.items():
        for w in spec["weights"]:
            if only and f"{cut}-{w}" not in only:
                continue
            f = Font(cut, w)
            f.build()
            f.save(out)
