"""Alvis skeletons. Every letter is drawn here as centre lines; nothing is
taken from another font. Units: 1000 per em, baseline 0.

Each entry returns (strokes, fills, sides). `strokes` are swept by the nib,
`fills` are solid shapes (round dots, ink drops), `sides` is the spacing class
of the left and right edge: S straight, R round, D diagonal, T tight.
"""

from engine import arc, curve, disc, drop, join, line, oval, poly, transform

X, C, A, D = 520, 700, 750, -220  # x-height, cap height, ascender, descender
ALIAS: dict[str, str] = {}  # Cyrillic/Greek glyphs that share a Latin skeleton
O = 12  # overshoot


def build(r: float, flick: float = 1.0):
    """r: radius of a round dot for this weight; flick: size of the entry and exit strokes."""
    g = {}
    f = flick

    # Vietnamese school strokes: "nét móc xuôi" leads into a stem, "nét móc ngược" lifts out of it
    def entry(x, top):
        return curve(x - 74 * f, top - 60 * f, x - 46 * f, top - 32 * f, x - 20 * f, top - 8 * f, x, top)

    def hooked(x, top):
        return join(line(x, top, x, 74 * f), curve(x, 74 * f, x, 24 * f, x + 26 * f, -O, x + 66 * f, -O,
                                                    x + 92 * f, -O, x + 114 * f, 12 * f, x + 130 * f, 32 * f))

    def led(x, top, bottom=0, hook=False):
        return join(entry(x, top), hooked(x, top) if hook else line(x, top, x, bottom))

    def dot(x, y=None):
        return disc(x, r if y is None else y, r)

    def comma(x, y):
        return drop((x - r * 0.8, y - r * 3.3), (x, y), r * 1.04)

    def quote(x, y, up=True):
        # a comma-shaped drop high on the line; `up` turns it for opening quotes
        if up:
            return drop((x + r * 0.8, y + r * 3.3), (x, y), r * 0.98)
        return drop((x - r * 0.8, y - r * 3.3), (x, y), r * 0.98)

    # ---------- lowercase ----------
    bowl = oval(242, 262, 230, 255)
    g["o"] = ([oval(250, 262, 238, 256)], [], "RR")
    g["a"] = ([bowl, hooked(474, 535)], [], "RT")
    g["d"] = ([bowl, hooked(474, A)], [], "RT")
    g["q"] = ([bowl, line(474, 535, 474, D)], [], "RS")
    g["b"] = ([line(10, A, 10, 0), oval(248, 262, 238, 255)], [], "SR")
    g["p"] = ([led(10, 535, D), oval(248, 262, 238, 255)], [], "DR")
    g["g"] = ([bowl, curve(474, 535, 474, 200, 474, 0, 474, -80, 474, -175, 400, -228, 268, -228, 170, -228, 100, -198, 58, -150)], [], "RS")
    g["c"] = ([arc(248, 262, 236, 256, 44, 316)], [], "RT")
    g["e"] = ([join(line(14, 268, 478, 268), arc(246, 262, 232, 256, 1.5, 318))], [], "RT")
    g["n"] = ([led(10, 535), join(arc(232, 330, 222, 192, 180, 0), hooked(454, 330))], [], "DT")
    g["h"] = ([line(10, A, 10, 0), join(arc(232, 330, 222, 192, 180, 0), hooked(454, 330))], [], "ST")
    g["m"] = ([led(10, 535), join(arc(176, 338, 166, 184, 180, 0), line(342, 338, 342, 0)),
               join(arc(508, 338, 166, 184, 180, 0), hooked(674, 338))], [], "DT")
    g["u"] = ([join(entry(10, 520), line(10, 520, 10, 190), arc(232, 190, 222, 180, 180, 360)), hooked(454, 520)], [], "DT")
    g["r"] = ([led(10, 535), arc(214, 330, 204, 192, 180, 62)], [], "DT")
    g["i"] = ([led(10, 520, hook=True)], [dot(10, 700)], "DT")
    g["dotlessi"] = ([led(10, 520, hook=True)], [], "DT")
    g["j"] = ([join(entry(10, 520), line(10, 520, 10, -110), arc(-118, -110, 128, 108, 0, -112))], [dot(10, 700)], "TS")
    g["l"] = ([curve(-96, 150, 40, 262, 252, 512, 252, 640,
                     252, 712, 214, 748, 168, 748, 112, 748, 70, 706, 62, 620,
                     52, 520, 44, 330, 44, 170, 44, 50, 84, -12, 152, -12, 204, -12, 244, 18, 274, 58)], [], "TT")
    g["t"] = ([curve(112, 660, 112, 400, 112, 200, 112, 100, 112, 25, 150, -10, 214, -10, 254, -10, 284, 8, 302, 30),
               line(0, 520, 300, 520)], [], "TT")
    g["f"] = ([curve(118, 0, 118, 300, 118, 480, 118, 570, 118, 690, 176, 752, 266, 752, 306, 752, 336, 738, 356, 718),
               line(0, 520, 310, 520)], [], "TT")
    g["k"] = ([line(10, A, 10, 0), line(434, 520, 10, 186), line(176, 318, 458, 0)], [], "SD")
    g["v"] = ([poly(0, 520, 226, 0, 452, 520)], [], "DD")
    g["w"] = ([poly(0, 520, 168, 0, 338, 452, 508, 0, 676, 520)], [], "DD")
    g["x"] = ([line(0, 520, 444, 0), line(444, 520, 0, 0)], [], "DD")
    g["y"] = ([line(0, 520, 248, 26), curve(462, 520, 362, 270, 262, 30, 206, -100, 176, -170, 134, -222, 66, -222)], [], "DD")
    g["z"] = ([poly(10, 520, 414, 520, 0, 0, 424, 0)], [], "TT")
    g["s"] = ([curve(398, 468, 368, 512, 310, 535, 240, 535, 132, 535, 52, 482, 52, 402,
                     52, 322, 122, 297, 240, 272, 370, 246, 440, 210, 440, 135, 440, 45, 350, -14, 228, -14, 138, -14, 68, 22, 28, 76)], [], "RR")

    # ---------- uppercase ----------
    g["H"] = ([line(10, 0, 10, C), line(546, 0, 546, C), line(10, 362, 546, 362)], [], "SS")
    g["I"] = ([line(10, 0, 10, C)], [], "SS")
    g["L"] = ([poly(10, C, 10, 0, 446, 0)], [], "ST")
    g["E"] = ([poly(452, C, 10, C, 10, 0, 462, 0), line(10, 366, 412, 366)], [], "ST")
    g["F"] = ([poly(452, C, 10, C, 10, 0), line(10, 366, 412, 366)], [], "ST")
    g["T"] = ([line(0, C, 566, C), line(283, C, 283, 0)], [], "TT")
    g["A"] = ([poly(0, 0, 293, C, 586, 0), line(106, 232, 480, 232)], [], "DD")
    g["V"] = ([poly(0, C, 302, 0, 604, C)], [], "DD")
    g["W"] = ([poly(0, C, 208, 0, 424, 620, 640, 0, 848, C)], [], "DD")
    g["X"] = ([line(0, C, 566, 0), line(566, C, 0, 0)], [], "DD")
    g["Y"] = ([poly(0, C, 288, 352, 576, C), line(288, 352, 288, 0)], [], "DD")
    g["Z"] = ([poly(22, C, 526, C, 0, 0, 536, 0)], [], "TT")
    g["N"] = ([poly(10, 0, 10, C, 566, 0, 566, C)], [], "SS")
    g["M"] = ([poly(10, 0, 10, C, 352, 116, 694, C, 694, 0)], [], "SS")
    g["K"] = ([line(10, 0, 10, C), line(506, C, 10, 248), line(194, 420, 536, 0)], [], "SD")
    g["O"] = ([oval(372, 350, 360, 352)], [], "RR")
    g["Q"] = ([oval(372, 350, 360, 352), curve(420, 140, 476, 60, 566, -54, 692, -112)], [], "RR")
    g["C"] = ([arc(366, 350, 354, 352, 46, 314)], [], "RT")
    g["G"] = ([arc(366, 350, 354, 352, 46, 344), poly(430, 330, 712, 330, 712, 120)], [], "RS")
    g["D"] = ([join(line(10, 0, 10, C), line(10, C, 300, C), curve(300, C, 526, C, 664, 560, 664, 350, 664, 140, 526, 0, 300, 0), line(300, 0, 10, 0))], [], "SR")
    g["P"] = ([join(line(10, 0, 10, C), line(10, C, 300, C), curve(300, C, 444, C, 524, 622, 524, 520, 524, 418, 444, 340, 300, 340), line(300, 340, 10, 340))], [], "ST")
    g["R"] = ([join(line(10, 0, 10, C), line(10, C, 300, C), curve(300, C, 444, C, 524, 622, 524, 520, 524, 418, 444, 340, 300, 340), line(300, 340, 10, 340)),
               line(306, 340, 546, 0)], [], "SD")
    g["B"] = ([join(line(10, 0, 10, C), line(10, C, 282, C), curve(282, C, 412, C, 482, 640, 482, 546, 482, 452, 412, 386, 282, 386), line(282, 386, 10, 386)),
               join(line(10, 386, 300, 386), curve(300, 386, 452, 386, 534, 310, 534, 200, 534, 80, 452, 0, 300, 0), line(300, 0, 10, 0))], [], "SR")
    g["S"] = ([curve(512, 610, 472, 672, 400, 712, 300, 712, 158, 712, 68, 640, 68, 540, 68, 430, 170, 396, 300, 366,
                     452, 330, 542, 284, 542, 180, 542, 58, 432, -12, 290, -12, 168, -12, 78, 38, 28, 110)], [], "RR")
    g["U"] = ([join(line(10, C, 10, 244), curve(10, 244, 10, 80, 130, -12, 292, -12, 454, -12, 574, 80, 574, 244), line(574, 244, 574, C))], [], "SS")
    g["J"] = ([curve(384, C, 384, 400, 384, 250, 384, 182, 384, 52, 302, -12, 192, -12, 102, -12, 40, 28, 0, 88)], [], "TS")

    # ---------- figures ----------
    six_bowl = oval(282, 232, 248, 242)
    six = [six_bowl, curve(444, 692, 404, 706, 354, 712, 304, 712, 140, 712, 34, 560, 34, 330, 34, 290, 36, 262, 40, 236)]
    g["zero"] = ([oval(290, 350, 278, 352)], [], "RR")
    g["one"] = ([poly(84, 556, 306, C, 306, 0)], [], "TS")
    g["two"] = ([join(curve(58, 560, 90, 662, 180, 712, 290, 712, 412, 712, 502, 632, 502, 522, 502, 412, 424, 334, 254, 204), poly(254, 204, 30, 0, 514, 0))], [], "TT")
    g["three"] = ([curve(66, 604, 108, 672, 190, 712, 282, 712, 404, 712, 484, 642, 484, 546, 484, 442, 392, 386, 262, 386),
                   curve(262, 386, 424, 386, 524, 302, 524, 190, 524, 68, 422, -12, 282, -12, 180, -12, 90, 38, 48, 110)], [], "TR")
    g["four"] = ([poly(404, 0, 404, C, 0, 222, 546, 222)], [], "TT")
    g["five"] = ([join(poly(484, C, 114, C, 82, 400), curve(82, 400, 142, 440, 212, 456, 282, 456, 424, 456, 524, 362, 524, 226, 524, 86, 424, -12, 282, -12, 180, -12, 90, 30, 48, 100))], [], "TR")
    g["six"] = (six, [], "RR")
    g["seven"] = ([poly(20, C, 504, C, 172, 0)], [], "TT")
    g["eight"] = ([oval(282, 536, 216, 176), oval(282, 190, 252, 202)], [], "RR")
    g["nine"] = ([transform(s, rot=180, cx=282, cy=350) for s in six], [], "RR")

    # ---------- punctuation ----------
    g["space"] = ([], [], "--")
    g["period"] = ([], [dot(r)], "TT")
    g["comma"] = ([], [comma(r, r * 1.05)], "TT")
    g["colon"] = ([], [dot(r), dot(r, X - r)], "TT")
    g["semicolon"] = ([], [comma(r, r * 1.05), dot(r, X - r)], "TT")
    g["exclam"] = ([line(r, C, r, 236)], [dot(r)], "TT")
    g["question"] = ([curve(52, 560, 84, 662, 176, 712, 276, 712, 400, 712, 480, 642, 480, 546, 480, 442, 380, 402, 304, 362,
                            276, 346, 270, 322, 270, 236)], [dot(270)], "TT")
    g["quotesingle"] = ([line(0, A, 0, 520)], [], "TT")
    g["quotedbl"] = ([line(0, A, 0, 520), line(150, A, 150, 520)], [], "TT")
    g["quoteleft"] = ([], [quote(r, 560, True)], "TT")
    g["quoteright"] = ([], [quote(r, 700, False)], "TT")
    g["quotedblleft"] = ([], [quote(r, 560, True), quote(r * 3.4, 560, True)], "TT")
    g["quotedblright"] = ([], [quote(r, 700, False), quote(r * 4.0, 700, False)], "TT")
    g["hyphen"] = ([line(0, 286, 270, 286)], [], "TT")
    g["endash"] = ([line(0, 286, 500, 286)], [], "TT")
    g["emdash"] = ([line(0, 286, 920, 286)], [], "TT")
    g["parenleft"] = ([arc(360, 280, 320, 560, 132, 228)], [], "TT")
    g["parenright"] = ([arc(-130, 280, 320, 560, 48, -48)], [], "TT")
    g["bracketleft"] = ([poly(130, A + 20, 10, A + 20, 10, -140, 130, -140)], [], "ST")
    g["bracketright"] = ([poly(0, A + 20, 120, A + 20, 120, -140, 0, -140)], [], "TS")
    g["slash"] = ([line(0, -120, 340, A + 20)], [], "DD")
    g["backslash"] = ([line(340, -120, 0, A + 20)], [], "DD")
    g["bar"] = ([line(0, A + 20, 0, -180)], [], "SS")
    g["underscore"] = ([line(0, -120, 500, -120)], [], "TT")
    g["plus"] = ([line(0, 300, 450, 300), line(225, 75, 225, 525)], [], "TT")
    g["minus"] = ([line(0, 300, 450, 300)], [], "TT")
    g["equal"] = ([line(0, 390, 450, 390), line(0, 210, 450, 210)], [], "TT")
    g["less"] = ([poly(430, 540, 0, 300, 430, 60)], [], "TT")
    g["greater"] = ([poly(0, 540, 430, 300, 0, 60)], [], "TT")
    g["asterisk"] = ([line(170, 740, 170, 440), line(40, 665, 300, 515), line(40, 515, 300, 665)], [], "TT")
    g["numbersign"] = ([line(150, 0, 230, C), line(370, 0, 450, C), line(40, 462, 556, 462), line(10, 240, 526, 240)], [], "TT")
    g["percent"] = ([oval(146, 560, 136, 146), oval(582, 140, 136, 146), line(640, C, 90, 0)], [], "RR")
    g["ampersand"] = ([curve(560, 0, 380, 200, 190, 400, 150, 480, 110, 560, 130, 712, 260, 712, 360, 712, 400, 640, 400, 580,
                             400, 490, 320, 440, 220, 380, 100, 310, 40, 250, 40, 170, 40, 60, 140, -12, 260, -12, 400, -12, 500, 80, 556, 260)], [], "RT")
    g["at"] = ([oval(340, 300, 120, 130), curve(462, 430, 462, 300, 462, 230, 462, 180, 462, 120, 500, 92, 560, 92, 660, 92, 712, 200, 712, 300,
                                                712, 520, 540, 660, 340, 660, 150, 660, -10, 500, -10, 300, -10, 80, 160, -60, 360, -60, 460, -60, 540, -40, 600, -10)], [], "RR")
    g["dollar"] = (g["S"][0] + [line(290, 800, 290, -100)], [], "RR")
    g["asciicircum"] = ([poly(0, 440, 210, C, 420, 440)], [], "TT")
    g["asciitilde"] = ([curve(0, 260, 60, 360, 160, 360, 230, 300, 300, 240, 400, 240, 460, 340)], [], "TT")
    g["grave"] = ([], [drop((70, 560), (-50, 720), r * 1.05)], "TT")
    g["braceleft"] = ([curve(170, A + 20, 90, A + 20, 70, 690, 70, 620, 70, 520, 70, 420, 70, 380, 70, 330, 40, 300, 0, 300),
                       curve(0, 300, 40, 300, 70, 270, 70, 220, 70, 180, 70, 80, 70, -20, 70, -90, 90, -140, 170, -140)], [], "TT")
    g["braceright"] = ([transform(s, sx=-1, dx=170) for s in g["braceleft"][0]], [], "TT")
    g["ellipsis"] = ([], [dot(r), dot(r * 4.6), dot(r * 8.2)], "TT")
    g["periodcentered"] = ([], [dot(r, 300)], "TT")
    g["bullet"] = ([], [disc(r * 1.6, 300, r * 1.6)], "TT")
    g["arrowright"] = ([line(0, 300, 620, 300), poly(420, 470, 620, 300, 420, 130)], [], "TT")
    g["arrowleft"] = ([line(0, 300, 620, 300), poly(200, 470, 0, 300, 200, 130)], [], "TT")
    g["multiply"] = ([line(0, 480, 360, 120), line(360, 480, 0, 120)], [], "TT")
    g["degree"] = ([oval(120, 600, 110, 110)], [], "TT")
    g["copyright"] = ([oval(372, 350, 360, 352), arc(380, 350, 170, 176, 46, 314)], [], "RR")

    # ---------- italic f: the stem drops below the line like a pen stroke ----------
    g["f.italic"] = ([curve(-96, -168, -76, -206, -40, -228, 6, -228, 80, -228, 118, -160, 118, -60,
                            118, 100, 118, 480, 118, 570, 118, 694, 166, 752, 240, 752, 270, 752, 294, 744, 312, 730),
                      line(-6, 520, 290, 520)], [], "HT")

    # ---------- ff ligature: one shared crossbar instead of two that almost touch ----------
    fu, fi_ = g["f"][0][0], g["f.italic"][0][0]
    g["f_f"] = ([fu, transform(fu, dx=330), line(0, 520, 640, 520)], [], "TT")
    g["f_f.italic"] = ([fi_, transform(fi_, dx=300), line(-6, 520, 590, 520)], [], "HT")

    # ---------- the quieter l for running text: straight stem, school-hand flick at the foot ----------
    g["l.plain"] = ([hooked(10, A)], [], "ST")
    g["lslash"] = ([hooked(10, A), line(-80, 320, 110, 450)], [], "TT")
    g["lslash.plain"] = ([hooked(10, A), line(-80, 320, 110, 450)], [], "TT")
    g["ldot"] = (g["l"][0], [dot(252 + r + 70, 340)], "TT")
    g["ldot.plain"] = ([hooked(10, A)], [dot(10 + r + 150, 340)], "ST")

    # ---------- extended Latin, lowercase ----------
    e = g["e"][0]
    g["dotlessj"] = ([g["j"][0][0]], [], "TS")
    g["germandbls"] = ([join(line(10, 0, 10, 560), curve(10, 560, 10, 690, 90, 752, 206, 752, 316, 752, 392, 688, 392, 600,
                                                          392, 520, 336, 470, 250, 462, 380, 448, 470, 370, 470, 240,
                                                          470, 90, 380, -12, 260, -12, 220, -12, 190, -6, 166, 4))], [], "SR")
    g["ae"] = ([bowl, line(474, 520, 474, 200)] + [transform(s, dx=460) for s in e], [], "RT")
    g["oe"] = ([oval(250, 262, 238, 256)] + [transform(s, dx=470) for s in e], [], "RT")
    g["oslash"] = ([oval(250, 262, 238, 256), line(30, -40, 470, 564)], [], "RR")
    g["eth"] = ([oval(250, 262, 238, 256), curve(486, 262, 486, 520, 380, 690, 200, 770), line(170, 610, 420, 724)], [], "RR")
    g["thorn"] = ([line(10, A, 10, D), oval(248, 262, 238, 255)], [], "SR")
    g["hbar"] = (g["h"][0] + [line(-70, 640, 220, 640)], [], "TT")
    g["tbar"] = (g["t"][0] + [line(30, 310, 200, 310)], [], "TT")
    g["eng"] = ([led(10, 535), join(arc(232, 330, 222, 192, 180, 0),
                                    curve(454, 330, 454, 160, 454, -60, 454, -110, 454, -180, 410, -228, 330, -228, 290, -228, 262, -218, 240, -204))], [], "DS")
    g["kgreenlandic"] = ([line(10, 520, 10, 0), line(410, 520, 10, 230), line(150, 340, 430, 0)], [], "SD")
    g["longs"] = ([g["f"][0][0]], [], "TT")
    g["ij"] = (g["i"][0] + [transform(s, dx=250) for s in g["j"][0]], [dot(10, 700), dot(260, 700)], "DS")

    # ---------- extended Latin, uppercase ----------
    g["AE"] = ([line(0, 0, 400, C), poly(830, C, 400, C, 400, 0, 840, 0), line(400, 366, 790, 366), line(110, 232, 400, 232)], [], "DT")
    g["OE"] = ([join(line(1040, C, 370, C), curve(370, C, 150, C, 12, 560, 12, 350, 12, 140, 150, 0, 370, 0), line(370, 0, 1050, 0)),
                line(640, 0, 640, C), line(640, 366, 1000, 366)], [], "RT")
    g["Oslash"] = ([oval(372, 350, 360, 352), line(30, -40, 714, 740)], [], "RR")
    g["Thorn"] = ([line(10, 0, 10, C), join(line(10, 550, 300, 550), curve(300, 550, 444, 550, 524, 472, 524, 370, 524, 268, 444, 190, 300, 190),
                                           line(300, 190, 10, 190))], [], "ST")
    g["Lslash"] = (g["L"][0] + [line(-60, 280, 190, 430)], [], "TT")
    g["Hbar"] = (g["H"][0] + [line(-60, 560, 616, 560)], [], "TT")
    g["Tbar"] = (g["T"][0] + [line(150, 350, 416, 350)], [], "TT")
    g["Eng"] = ([line(10, 0, 10, C), curve(10, 560, 70, 660, 170, 712, 290, 712, 450, 712, 566, 610, 566, 430,
                                          566, 300, 566, 100, 566, 0, 566, -110, 510, -180, 400, -180)], [], "SS")
    g["Ldot"] = (g["L"][0], [dot(260, 360)], "ST")
    g["IJ"] = (g["I"][0] + [transform(s, dx=150) for s in g["J"][0]], [], "SS")

    # ---------- symbols ----------
    def small(key, s=0.58, dx=0, dy=300):
        return [transform(p, sx=s, sy=s, dx=dx, dy=dy) for p in g[key][0]]

    g["Euro"] = ([arc(420, 350, 330, 352, 46, 314), line(0, 420, 430, 420), line(0, 280, 410, 280)], [], "TT")
    g["sterling"] = ([curve(476, 606, 450, 676, 384, 712, 306, 712, 206, 712, 140, 650, 140, 550, 140, 380, 150, 120, 40, 0),
                      line(40, 0, 500, 0), line(20, 350, 380, 350)], [], "TT")
    g["yen"] = (g["Y"][0] + [line(80, 300, 496, 300), line(80, 170, 496, 170)], [], "DD")
    g["cent"] = ([arc(248, 262, 236, 256, 44, 316), line(258, 620, 258, -110)], [], "RT")
    g["currency"] = ([oval(240, 300, 150, 150), line(134, 194, 40, 100), line(346, 194, 440, 100),
                      line(134, 406, 40, 500), line(346, 406, 440, 500)], [], "TT")
    g["brokenbar"] = ([line(0, A + 20, 0, 380), line(0, 180, 0, -180)], [], "SS")
    top_s = curve(380, 650, 350, 694, 300, 712, 240, 712, 160, 712, 100, 670, 100, 610, 100, 540, 170, 516, 250, 488,
                  350, 452, 410, 410, 410, 340, 410, 286, 376, 246, 310, 226)
    g["section"] = ([top_s, transform(top_s, rot=180, cx=255, cy=250)], [], "TT")
    g["ordfeminine"] = (small("a", 0.55, 0, 330) + [line(10, 250, 300, 250)], [], "TT")
    g["ordmasculine"] = (small("o", 0.55, 0, 330) + [line(10, 250, 290, 250)], [], "TT")
    g["logicalnot"] = ([poly(0, 380, 450, 380, 450, 200)], [], "TT")
    g["onesuperior"] = (small("one"), [], "TT")
    g["twosuperior"] = (small("two"), [], "TT")
    g["threesuperior"] = (small("three"), [], "TT")
    g["mu"] = ([join(line(10, 520, 10, 190), arc(232, 190, 222, 180, 180, 360)), line(10, 190, 10, D), hooked(454, 520)], [], "ST")
    g["paragraph"] = ([line(330, C, 330, -140), line(470, C, 470, -140), line(330, C, 470, C)],
                      [[(330, C)] + arc(330, 520, 200, 180, 90, 270) + [(330, 340)]], "TS")
    g["onehalf"] = (small("one", 0.5, 0, 350) + [line(150, -10, 470, 710)] + small("two", 0.5, 380, 0), [], "TT")
    g["onequarter"] = (small("one", 0.5, 0, 350) + [line(150, -10, 470, 710)] + small("four", 0.5, 380, 0), [], "TT")
    g["threequarters"] = (small("three", 0.5, 0, 350) + [line(240, -10, 560, 710)] + small("four", 0.5, 470, 0), [], "TT")
    q_strokes, q_fills, _ = g["question"]
    g["questiondown"] = ([transform(s, rot=180, cx=276, cy=256) for s in q_strokes],
                         [transform(f_, rot=180, cx=276, cy=256) for f_ in q_fills], "TT")
    g["exclamdown"] = ([transform(s, rot=180, cx=r, cy=256) for s in g["exclam"][0]],
                       [transform(f_, rot=180, cx=r, cy=256) for f_ in g["exclam"][1]], "TT")
    g["plusminus"] = ([line(0, 380, 450, 380), line(225, 160, 225, 600), line(0, 40, 450, 40)], [], "TT")
    g["divide"] = ([line(0, 300, 450, 300)], [dot(225, 470), dot(225, 130)], "TT")
    g["perthousand"] = (g["percent"][0] + [oval(1010, 140, 136, 146)], [], "RR")
    g["guilsinglleft"] = ([poly(190, 440, 20, 260, 190, 80)], [], "TT")
    g["guilsinglright"] = ([poly(20, 440, 190, 260, 20, 80)], [], "TT")
    g["guillemotleft"] = ([poly(190, 440, 20, 260, 190, 80), poly(370, 440, 200, 260, 370, 80)], [], "TT")
    g["guillemotright"] = ([poly(20, 440, 190, 260, 20, 80), poly(200, 440, 370, 260, 200, 80)], [], "TT")
    g["quotesinglbase"] = ([], [comma(r, r * 1.05)], "TT")
    g["quotedblbase"] = ([], [comma(r, r * 1.05), comma(r * 4.0, r * 1.05)], "TT")
    g["dagger"] = ([line(200, C, 200, -170), line(40, 500, 360, 500)], [], "TT")
    g["daggerdbl"] = ([line(200, C, 200, -170), line(40, 500, 360, 500), line(40, 140, 360, 140)], [], "TT")
    g["minute"] = ([line(70, A, 20, 540)], [], "TT")
    g["second"] = ([line(70, A, 20, 540), line(200, A, 150, 540)], [], "TT")
    g["arrowup"] = ([transform(s, rot=90, cx=310, cy=300) for s in g["arrowright"][0]], [], "TT")
    g["arrowdown"] = ([transform(s, rot=-90, cx=310, cy=300) for s in g["arrowright"][0]], [], "TT")
    g["trademark"] = ([line(0, C, 250, C), line(125, C, 125, 400), poly(380, 400, 380, C, 530, 470, 680, C, 680, 400)], [], "TT")
    g["registered"] = ([oval(372, 350, 360, 352)] + small("R", 0.46, 248, 190), [], "RR")
    g["checkmark"] = ([poly(0, 300, 170, 100, 520, 620)], [], "TT")
    g["notequal"] = (g["equal"][0] + [line(120, 40, 330, 560)], [], "TT")
    g["lessequal"] = ([poly(430, 600, 0, 390, 430, 180), line(0, 40, 430, 40)], [], "TT")
    g["greaterequal"] = ([poly(0, 600, 430, 390, 0, 180), line(0, 40, 430, 40)], [], "TT")
    g["approxequal"] = ([transform(g["asciitilde"][0][0], dy=80), transform(g["asciitilde"][0][0], dy=-90)], [], "TT")
    g["fraction"] = ([line(0, -20, 360, 720)], [], "DD")

    # ---------- Cyrillic & Greek: shared shapes reuse the Latin skeletons ----------
    same = {
        0x410: "A", 0x412: "B", 0x415: "E", 0x41A: "K", 0x41C: "M", 0x41D: "H", 0x41E: "O", 0x420: "P", 0x421: "C",
        0x422: "T", 0x425: "X", 0x405: "S", 0x406: "I", 0x408: "J", 0x430: "a", 0x435: "e", 0x43E: "o", 0x440: "p",
        0x441: "c", 0x443: "y", 0x445: "x", 0x455: "s", 0x456: "i", 0x458: "j",
        0x391: "A", 0x392: "B", 0x395: "E", 0x396: "Z", 0x397: "H", 0x399: "I", 0x39A: "K", 0x39C: "M", 0x39D: "N",
        0x39F: "O", 0x3A1: "P", 0x3A4: "T", 0x3A5: "Y", 0x3A7: "X", 0x3BF: "o", 0x3BC: "mu", 0x3B9: "dotlessi",
    }
    for cp, latin in same.items():
        g[f"uni{cp:04X}"] = g[latin]
        ALIAS[f"uni{cp:04X}"] = latin

    def u(cp, strokes, fills=(), sides="SS"):
        g[f"uni{cp:04X}"] = (strokes, list(fills), sides)

    soft = lambda x0, top, x1: join(line(x0, top, x1 - 40, top), curve(x1 - 40, top, x1 + 120, top, x1 + 200, top - 80, x1 + 200, top / 2,
                                                                      x1 + 200, 80, x1 + 120, 0, x1 - 40, 0), line(x1 - 40, 0, x0, 0))
    b_up = lambda w: join(line(10, 410, w, 410), curve(w, 410, w + 150, 410, w + 230, 330, w + 230, 205, w + 230, 80, w + 150, 0, w, 0), line(w, 0, 10, 0))
    b_lo = lambda w: join(line(10, 300, w, 300), curve(w, 300, w + 115, 300, w + 175, 240, w + 175, 150, w + 175, 60, w + 115, 0, w, 0), line(w, 0, 10, 0))
    mirror = lambda pts, axis: transform(pts, sx=-1, dx=2 * axis)

    # Cyrillic capitals
    u(0x411, [poly(470, C, 10, C, 10, 0), b_up(270)], sides="SR")
    u(0x413, [poly(450, C, 10, C, 10, 0)], sides="ST")
    u(0x490, [poly(10, 0, 10, C, 430, C, 430, C + 140)], sides="ST")
    u(0x414, [join(curve(50, 0, 96, 200, 112, 480, 112, C), line(112, C, 510, C), line(510, C, 510, 0)), poly(-10, -150, -10, 0, 620, 0, 620, -150)], sides="DD")
    u(0x416, [line(330, 0, 330, C), line(30, C, 330, 362), line(630, C, 330, 362), line(330, 362, 0, 0), line(330, 362, 660, 0)], sides="DD")
    u(0x417, g["three"][0], sides="TR")
    u(0x418, [poly(10, C, 10, 0, 566, C, 566, 0)])
    u(0x41B, [join(curve(-14, 8, 70, 0, 120, 180, 136, C), line(136, C, 560, C), line(560, C, 560, 0))], sides="DS")
    u(0x41F, [poly(10, 0, 10, C, 546, C, 546, 0)])
    u(0x423, [line(0, C, 302, 236), join(line(604, C, 302, 236), curve(302, 236, 256, 120, 214, 20, 168, -2, 132, -18, 96, -16, 64, -8))], sides="DD")
    u(0x424, [oval(360, 372, 330, 236), line(360, C + 30, 360, -30)], sides="RR")
    u(0x426, [poly(10, C, 10, 0, 546, 0), line(546, C, 546, 0), poly(546, 0, 636, 0, 636, -150)], sides="SD")
    u(0x427, [join(line(10, C, 10, 430), curve(10, 430, 10, 340, 80, 300, 210, 300), line(210, 300, 500, 300)), line(500, C, 500, 0)])
    u(0x428, [poly(10, C, 10, 0, 780, 0, 780, C), line(395, C, 395, 0)])
    u(0x429, [poly(10, C, 10, 0, 780, 0, 780, C), line(395, C, 395, 0), poly(780, 0, 866, 0, 866, -150)], sides="SD")
    u(0x42A, [line(0, C, 170, C), line(170, C, 170, 0), transform(b_up(260), dx=160)], sides="TR")
    u(0x42C, [line(10, C, 10, 0), b_up(260)], sides="SR")
    u(0x42B, [line(10, C, 10, 0), b_up(240), line(700, C, 700, 0)])
    u(0x42D, [mirror(arc(366, 350, 354, 352, 46, 314), 366), line(250, 356, 712, 356)], sides="TR")
    u(0x404, [arc(366, 350, 354, 352, 46, 314), line(20, 356, 480, 356)], sides="RT")
    u(0x42E, [line(10, 0, 10, C), line(10, 356, 236, 356), oval(530, 350, 296, 352)], sides="SR")
    u(0x42F, [mirror(s_, 278) for s_ in g["R"][0]], sides="DS")
    u(0x2116, [poly(10, 0, 10, C, 500, 0, 500, C), oval(704, 500, 92, 118), line(600, 300, 808, 300)], sides="ST")

    # Cyrillic lowercase
    u(0x431, [oval(250, 262, 238, 256), curve(26, 300, 30, 560, 110, 690, 410, 764)], sides="RR")
    u(0x432, [join(line(10, 0, 10, 520), line(10, 520, 250, 520), curve(250, 520, 350, 520, 410, 470, 410, 402, 410, 334, 350, 288, 250, 288),
                   line(250, 288, 10, 288)), join(line(10, 288, 270, 288), curve(270, 288, 380, 288, 450, 232, 450, 146, 450, 56, 380, 0, 270, 0),
                                                   line(270, 0, 10, 0))], sides="SR")
    u(0x433, [led(10, 520), line(10, 520, 380, 520)], sides="DT")
    u(0x491, [led(10, 520), poly(10, 520, 370, 520, 370, 640)], sides="DT")
    u(0x434, [join(curve(40, 0, 84, 150, 100, 360, 100, 520), line(100, 520, 440, 520), line(440, 520, 440, 0)), poly(-20, -140, -20, 0, 530, 0, 530, -140)], sides="DD")
    u(0x436, [line(290, 0, 290, 520), line(20, 520, 290, 268), line(560, 520, 290, 268), line(290, 268, 0, 0), line(290, 268, 580, 0)], sides="DD")
    u(0x437, [curve(40, 440, 80, 502, 150, 532, 232, 532, 332, 532, 400, 480, 400, 406, 400, 332, 332, 290, 232, 290),
              curve(232, 290, 352, 290, 432, 236, 432, 150, 432, 56, 352, -12, 232, -12, 140, -12, 70, 26, 30, 82)], sides="TR")
    u(0x438, [led(10, 520), line(10, 0, 454, 520), hooked(454, 520)], sides="DT")
    u(0x43A, [led(10, 520), line(404, 520, 10, 220), line(150, 330, 430, 0)], sides="DD")
    u(0x43B, [join(curve(-12, 8, 60, 0, 100, 150, 110, 520), line(110, 520, 444, 520)), hooked(444, 520)], sides="DT")
    u(0x43C, [poly(10, 0, 10, 520, 264, 96, 518, 520, 518, 0)])
    u(0x43D, [led(10, 520), line(10, 270, 444, 270), hooked(444, 520)], sides="DT")
    u(0x43F, [led(10, 520), line(10, 520, 444, 520), hooked(444, 520)], sides="DT")
    u(0x442, [line(0, 520, 424, 520), line(212, 520, 212, 0)], sides="TT")
    u(0x444, [oval(300, 262, 262, 232), line(300, A, 300, D)], sides="RR")
    u(0x446, [join(entry(10, 520), line(10, 520, 10, 0), line(10, 0, 444, 0)), line(444, 520, 444, 0), poly(444, 0, 520, 0, 520, -140)], sides="DD")
    u(0x447, [join(entry(10, 520), line(10, 520, 10, 330), curve(10, 330, 10, 250, 70, 220, 170, 220), line(170, 220, 424, 220)), hooked(424, 520)], sides="DT")
    u(0x448, [join(entry(10, 520), line(10, 520, 10, 0), line(10, 0, 650, 0)), line(330, 520, 330, 0), line(650, 520, 650, 0)], sides="DS")
    u(0x449, [join(entry(10, 520), line(10, 520, 10, 0), line(10, 0, 650, 0)), line(330, 520, 330, 0), line(650, 520, 650, 0), poly(650, 0, 726, 0, 726, -140)], sides="DD")
    u(0x44A, [line(0, 520, 140, 520), line(140, 520, 140, 0), transform(b_lo(230), dx=130)], sides="TR")
    u(0x44C, [led(10, 520), b_lo(230)], sides="DR")
    u(0x44B, [led(10, 520), b_lo(210), line(560, 520, 560, 0)], sides="DS")
    u(0x44D, [mirror(arc(248, 262, 236, 256, 44, 316), 248), line(200, 268, 480, 268)], sides="TR")
    u(0x454, [arc(248, 262, 236, 256, 44, 316), line(16, 268, 300, 268)], sides="RT")
    u(0x44E, [led(10, 520), line(10, 268, 200, 268), oval(404, 262, 232, 256)], sides="DR")
    u(0x44F, [join(line(424, 0, 424, 520), line(424, 520, 204, 520), curve(204, 520, 94, 520, 34, 470, 34, 392, 34, 314, 94, 264, 204, 264),
                   line(204, 264, 424, 264)), line(204, 264, 14, 0)], sides="DS")

    # Greek capitals
    g["uni0393"] = g["uni0413"]
    g["uni03A0"] = g["uni041F"]
    g["uni03A6"] = g["uni0424"]
    u(0x394, [poly(0, 0, 300, C, 600, 0, 0, 0)], sides="DD")
    u(0x398, [oval(372, 350, 360, 352), line(210, 350, 534, 350)], sides="RR")
    u(0x39B, [poly(0, 0, 293, C, 586, 0)], sides="DD")
    u(0x39E, [line(30, C, 526, C), line(96, 360, 460, 360), line(10, 0, 546, 0)], sides="TT")
    u(0x3A3, [poly(526, C, 30, C, 300, 350, 20, 0, 536, 0)], sides="TT")
    u(0x3A8, [line(330, C, 330, 0), join(line(10, C, 10, 430), curve(10, 430, 10, 280, 140, 210, 330, 210, 520, 210, 650, 280, 650, 430), line(650, 430, 650, C))])
    u(0x3A9, [join(line(30, 0, 230, 0), curve(230, 0, 90, 80, 22, 200, 22, 360, 22, 570, 180, 712, 372, 712, 564, 712, 722, 570, 722, 360,
                                          722, 200, 654, 80, 514, 0), line(514, 0, 714, 0))], sides="TT")

    # Greek lowercase
    u(0x3B1, [bowl, curve(500, 535, 476, 380, 456, 160, 474, 80, 486, 20, 514, -8, 548, -6)], sides="RT")
    u(0x3B2, [join(line(10, D, 10, 540), curve(10, 540, 10, 690, 90, 752, 200, 752, 310, 752, 384, 690, 384, 604, 384, 514, 316, 464, 214, 456),
                   curve(214, 456, 364, 446, 452, 364, 452, 232, 452, 82, 362, -12, 232, -12, 132, -12, 60, 30, 10, 100))], sides="SR")
    u(0x3B3, [poly(0, 520, 226, 20), curve(452, 520, 330, 250, 236, 30, 226, -80, 220, -150, 240, -200, 256, -220)], sides="DD")
    u(0x3B4, [oval(250, 262, 238, 256), curve(250, 518, 120, 564, 84, 640, 124, 700, 166, 756, 300, 764, 404, 722)], sides="RR")
    u(0x3B5, [arc(250, 392, 184, 128, 28, 272), arc(262, 150, 214, 162, 90, 334)], sides="RT")
    u(0x3B6, [line(60, A, 404, A), curve(404, A, 200, 600, 40, 400, 40, 222, 40, 92, 120, 40, 262, 30, 384, 20, 404, -60, 330, -180)], sides="RT")
    u(0x3B7, [led(10, 520), join(arc(232, 330, 222, 192, 180, 0), line(454, 330, 454, D))], sides="DS")
    u(0x3B8, [oval(250, 376, 230, 386), line(30, 380, 470, 380)], sides="RR")
    u(0x3BA, [line(10, 520, 10, 0), line(404, 520, 10, 220), line(150, 330, 430, 0)], sides="SD")
    u(0x3BB, [curve(0, A, 80, A, 130, 700, 160, 620), line(160, 620, 452, 0), line(244, 440, 10, 0)], sides="DD")
    u(0x3BD, [curve(0, 520, 60, 400, 160, 120, 222, 0), curve(222, 0, 334, 150, 452, 320, 452, 520)], sides="DD")
    u(0x3BE, [line(60, A, 404, A), curve(330, A, 160, A, 100, 690, 100, 620, 100, 550, 170, 500, 290, 500),
              curve(290, 500, 140, 500, 40, 440, 40, 330, 40, 200, 140, 140, 300, 130, 400, 120, 420, 40, 330, -180)], sides="RT")
    u(0x3C0, [line(0, 520, 540, 520), curve(140, 520, 136, 300, 126, 120, 110, 0), hooked(404, 520)], sides="TT")
    u(0x3C1, [oval(250, 262, 238, 256), line(12, 262, 12, D)], sides="SR")
    u(0x3C2, [curve(470, 480, 420, 520, 340, 535, 270, 535, 120, 535, 20, 430, 20, 270, 20, 140, 110, 60, 250, 40, 380, 20, 410, -60, 330, -170)], sides="RT")
    u(0x3C3, [oval(240, 250, 228, 262), line(240, 512, 526, 512)], sides="RT")
    u(0x3C4, [line(0, 520, 404, 520), hooked(192, 520)], sides="TT")
    u(0x3C5, [join(entry(10, 520), line(10, 520, 10, 236), curve(10, 236, 10, 82, 110, -12, 232, -12, 352, -12, 452, 82, 452, 252, 452, 380, 424, 470, 392, 520))], sides="DR")
    u(0x3C6, [oval(300, 262, 262, 250), line(300, 620, 300, D)], sides="RR")
    u(0x3C7, [line(0, 520, 444, D), line(444, 520, 0, D)], sides="DD")
    u(0x3C8, [join(entry(10, 520), line(10, 520, 10, 262), curve(10, 262, 10, 100, 140, 40, 300, 40, 460, 40, 590, 100, 590, 262), line(590, 262, 590, 520)),
              line(300, 620, 300, D)], sides="DD")
    u(0x3C9, [curve(62, 520, 22, 420, 12, 320, 12, 240, 12, 90, 82, -12, 182, -12, 262, -12, 312, 40, 332, 140,
                    352, 40, 402, -12, 482, -12, 582, -12, 652, 90, 652, 240, 652, 320, 642, 420, 602, 520), line(332, 140, 332, 330)], sides="RR")
    return g


CENTRE = {"a": 242, "d": 242, "q": 242, "g": 242, "l": 168, "l.plain": 10, "ae": 242}
LIGHT = {"onehalf", "onequarter", "threequarters", "onesuperior", "twosuperior", "threesuperior", "perthousand",
         "ordfeminine", "ordmasculine", "trademark", "registered", "uni2116"}  # small figures drawn with a finer pen


def mono(r: float, flick: float = 1.0):
    """Alvis Mono: the same skeletons, plus the few shapes code needs to be unambiguous."""
    g = build(r, flick)
    hook = g["l.plain"][0][0]
    short = [(10, 520)] + [p for p in hook if p[1] < 520]
    g["l"] = ([join(line(-130, A, 10, A), hook)], [], "TT")
    g["lslash"] = ([join(line(-130, A, 10, A), hook), line(-90, 320, 120, 450)], [], "TT")
    g["ldot"] = ([join(line(-130, A, 10, A), hook)], [disc(10 + r + 130, 340, r)], "TT")
    g["i"] = ([join(line(-120, 520, 10, 520), short)], [disc(10, 700, r)], "TT")
    g["dotlessi"] = ([join(line(-120, 520, 10, 520), short)], [], "TT")
    g["j"] = ([join(line(-100, 520, 60, 520), line(60, 520, 60, -110), arc(-68, -110, 128, 108, 0, -112))], [disc(60, 700, r)], "TS")
    g["dotlessj"] = ([g["j"][0][0]], [], "TS")
    g["I"] = ([line(0, 0, 0, C), line(-170, C, 170, C), line(-170, 0, 170, 0)], [], "TT")
    g["one"] = ([poly(84, 556, 306, C, 306, 0), line(110, 0, 500, 0)], [], "TT")
    g["zero"] = ([oval(290, 350, 250, 352), line(150, 120, 430, 580)], [], "RR")
    g["r"] = ([join(line(-90, 520, 10, 520), line(10, 520, 10, 0)), arc(214, 330, 204, 192, 180, 62), line(-90, 0, 160, 0)], [], "TT")
    g["f"] = (g["f"][0] + [line(-20, 0, 260, 0)], [], "TT")
    g["trademark"] = ([line(0, C, 190, C), line(95, C, 95, 430), poly(320, 430, 320, C, 425, 520, 530, C, 530, 430)], [], "TT")
    g["perthousand"] = ([oval(110, 560, 84, 116), line(440, C, 40, 0), oval(250, 140, 74, 116), oval(470, 140, 74, 116)], [], "RR")
    for k in ("l.plain", "lslash.plain", "ldot.plain", "f_f", "f_f.italic"):
        g.pop(k)
    return g


# Vietnamese and other combining marks, drawn around (0, 0) = foot of the mark.
def marks(r: float, cap: bool):
    k = 0.86 if cap else 1.0
    m = {
        "circumflex": ([poly(-112, 0, 0, 118 * k, 112, 0)], []),
        "breve": ([arc(0, 112 * k, 108, 102 * k, 204, 336)], []),
        "tilde": ([curve(-124, 18, -86, 104 * k, -34, 96 * k, 0, 58 * k, 34, 22, 84, 12, 124, 96 * k)], []),
        "hook": ([curve(-58, 108 * k, -46, 158 * k, -10, 172 * k, 22, 172 * k, 72, 172 * k, 96, 140 * k, 96, 112 * k,
                        96, 80 * k, 60, 62 * k, 18, 52 * k, 10, 50 * k, 10, 26 * k, 10, 0)], []),
        "acute": ([], [drop((-52, 0), (58, 150 * k), r * 1.05)]),
        "grave": ([], [drop((52, 0), (-58, 150 * k), r * 1.05)]),
        "dotbelow": ([], [disc(0, -150, r)]),
        "dieresis": ([], [disc(-95, r, r), disc(95, r, r)]),
        "macron": ([line(-112, 50 * k, 112, 50 * k)], []),
        "caron": ([poly(-112, 118 * k, 0, 0, 112, 118 * k)], []),
        "ring": ([oval(0, 66 * k, 62, 62 * k)], []),
        "dotaccent": ([], [disc(0, r, r)]),
        "hungarumlaut": ([], [drop((-130, 0), (-30, 150 * k), r), drop((40, 0), (140, 150 * k), r)]),
        "cedilla": ([curve(0, 6, 0, -36, 26, -56, 60, -70, 100, -86, 110, -146, 70, -176, 40, -198, -10, -204, -60, -190)], []),
        "ogonek": ([curve(70, 6, 10, -30, -30, -80, -30, -120, -30, -170, 10, -200, 70, -200, 90, -200, 106, -196, 120, -188)], []),
        "commaaccent": ([], [drop((-r * 0.8, -110 - r * 3.3), (0, -110), r * 1.04)]),
        "commaturned": ([], [drop((r * 0.8, 40 + r * 3.3), (0, 40), r * 1.04)]),
        "caronalt": ([], [drop((-r * 0.8, -r * 3.3), (0, 0), r * 0.98)]),
        "horn": ([curve(0, 0, 50, 14, 86, 50, 82, 114)], []),
    }
    return m
