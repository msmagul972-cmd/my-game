from pathlib import Path
import random
import shutil
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets"
SCALE = 4
random.seed(7)


def canvas(name, size):
    img = Image.new("RGBA", (size[0] * SCALE, size[1] * SCALE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")
    return img, draw


def pts(points):
    return [(int(x * SCALE), int(y * SCALE)) for x, y in points]


def box(x, y, w, h):
    return [int(x * SCALE), int(y * SCALE), int((x + w) * SCALE), int((y + h) * SCALE)]


def ellipse(draw, x, y, w, h, fill, outline=None, width=1):
    draw.ellipse(box(x, y, w, h), fill=fill, outline=outline, width=width * SCALE)


def rect(draw, x, y, w, h, fill, outline=None, width=1):
    draw.rectangle(box(x, y, w, h), fill=fill, outline=outline, width=width * SCALE)


def poly(draw, points, fill, outline=None):
    draw.polygon(pts(points), fill=fill)
    if outline:
        draw.line(pts(points + [points[0]]), fill=outline, width=SCALE)


def line(draw, points, fill, width=1):
    draw.line(pts(points), fill=fill, width=width * SCALE)


def dot_noise(draw, area, colors, count):
    x, y, w, h = area
    for _ in range(count):
        px = random.randint(x, x + w)
        py = random.randint(y, y + h)
        color = random.choice(colors)
        draw.rectangle(box(px, py, 1, 1), fill=color)


def roof_tiles(draw, left, top, right, bottom, color=(111, 47, 34, 120)):
    y = top + 4
    while y < bottom:
        line(draw, [(left + 2, y), (right - 2, y + 1)], color, 1)
        x = left + 5
        while x < right:
            line(draw, [(x, y - 2), (x - 2, y + 5)], color, 1)
            x += 8
        y += 6


def stone_lines(draw, x, y, w, h, block_w=8, block_h=5):
    yy = y + block_h
    while yy < y + h:
        line(draw, [(x, yy), (x + w, yy)], (42, 40, 35, 130), 1)
        yy += block_h
    row = 0
    yy = y
    while yy < y + h:
        xx = x + (block_w // 2 if row % 2 else 0)
        while xx < x + w:
            line(draw, [(xx, yy), (xx, min(yy + block_h, y + h))], (42, 40, 35, 120), 1)
            xx += block_w
        row += 1
        yy += block_h


def wood_lines(draw, x, y, w, h):
    for xx in range(x + 7, x + w, 8):
        line(draw, [(xx, y), (xx - 2, y + h)], (42, 26, 17, 150), 1)
    line(draw, [(x + 2, y + 3), (x + w - 3, y + 3)], (255, 226, 170, 35), 1)


def save(name, img):
    OUT.mkdir(exist_ok=True)
    img = img.resize((img.width // SCALE, img.height // SCALE), Image.Resampling.LANCZOS)
    if name not in {"grass", "grass2", "path"}:
      img = outline_sprite(img)
    img.save(OUT / f"{name}.png")


def copy_asset(name, folder):
    target = OUT / folder
    target.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(OUT / f"{name}.png", target / f"{name}.png")


def make_unit_sheet(name):
    base = Image.open(OUT / f"{name}.png").convert("RGBA")
    frame_w, frame_h = base.size
    sheet = Image.new("RGBA", (frame_w * 4, frame_h), (0, 0, 0, 0))
    for frame in range(4):
        variant = Image.new("RGBA", base.size, (0, 0, 0, 0))
        y_offset = 1 if frame % 2 else 0
        x_offset = -1 if frame == 1 else 1 if frame == 3 else 0
        variant.alpha_composite(base, (x_offset, y_offset))
        d = ImageDraw.Draw(variant, "RGBA")
        if name == "worker":
            d.line([(31 + x_offset, 27), (43 + x_offset, 40 + frame % 2)], fill=(238, 224, 186, 230), width=2)
        elif name == "soldier":
            d.line([(29 + x_offset, 22), (44 + x_offset, 5 + frame % 2)], fill=(226, 222, 197, 235), width=2)
        else:
            d.line([(18, 22), (13 + x_offset, 31)], fill=(82, 31, 29, 230), width=2)
            d.line([(30, 22), (36 - x_offset, 31)], fill=(82, 31, 29, 230), width=2)
        sheet.alpha_composite(variant, (frame * frame_w, 0))

    target = OUT / "units"
    target.mkdir(parents=True, exist_ok=True)
    sheet.save(target / f"{name}_sheet.png")


def organize_assets():
    for name in ["grass", "grass2", "path"]:
        copy_asset(name, "tiles")
    for name in ["keep", "wall", "tower", "barracks", "mage"]:
        copy_asset(name, "buildings")
    for name in ["tree", "stone", "gold", "mountain"]:
        copy_asset(name, "resources")
    for name in ["worker", "soldier", "monster"]:
        copy_asset(name, "units")
        make_unit_sheet(name)


def outline_sprite(img, alpha_threshold=12):
    alpha = img.getchannel("A")
    outline = Image.new("RGBA", img.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(outline, "RGBA")
    px = alpha.load()
    for y in range(1, img.height - 1):
        for x in range(1, img.width - 1):
            if px[x, y] > alpha_threshold:
                continue
            if px[x - 1, y] > alpha_threshold or px[x + 1, y] > alpha_threshold or px[x, y - 1] > alpha_threshold or px[x, y + 1] > alpha_threshold:
                od.point((x, y), fill=(18, 14, 10, 95))
    return Image.alpha_composite(outline, img)


def tile(name, fill, stroke):
    img, d = canvas(name, (40, 22))
    poly(d, [(20, 1), (39, 11), (20, 21), (1, 11)], fill, stroke)
    dot_noise(d, (4, 6, 31, 11), [(38, 66, 36, 90), (88, 122, 58, 90), (22, 38, 22, 70)], 34)
    for x, y in [(8, 12), (13, 15), (28, 13), (32, 15)]:
        line(d, [(x, y), (x + 2, y - 5)], (132, 170, 88, 255), 1)
        line(d, [(x + 2, y), (x + 5, y - 3)], (94, 130, 64, 210), 1)
    ellipse(d, 14, 10, 3, 3, (30, 45, 25, 90))
    save(name, img)


def path_tile():
    img, d = canvas("path", (40, 22))
    poly(d, [(20, 1), (39, 11), (20, 21), (1, 11)], (90, 77, 48, 255), (47, 40, 25, 255))
    dot_noise(d, (4, 6, 31, 11), [(65, 54, 34, 110), (126, 111, 68, 90), (35, 29, 19, 80)], 38)
    ellipse(d, 9, 8, 4, 4, (43, 36, 24, 60))
    ellipse(d, 27, 12, 3, 3, (43, 36, 24, 60))
    line(d, [(4, 12), (12, 14), (24, 14), (36, 12)], (120, 104, 63, 85), 1)
    save("path", img)


def mountain():
    img, d = canvas("mountain", (48, 46))
    ellipse(d, 7, 35, 36, 10, (0, 0, 0, 70))
    poly(d, [(5, 39), (23, 4), (44, 39)], (89, 100, 91, 255))
    poly(d, [(23, 4), (9, 39), (24, 31)], (139, 147, 137, 255))
    poly(d, [(23, 4), (44, 39), (27, 39)], (63, 71, 63, 190))
    poly(d, [(23, 4), (17, 17), (29, 17)], (226, 228, 210, 190))
    line(d, [(20, 18), (15, 30), (21, 27)], (54, 59, 55, 120), 1)
    line(d, [(29, 18), (36, 34)], (37, 42, 38, 130), 1)
    dot_noise(d, (11, 18, 24, 17), [(95, 104, 96, 120), (41, 48, 43, 110)], 22)
    save("mountain", img)


def tree():
    img, d = canvas("tree", (58, 68))
    ellipse(d, 12, 52, 36, 12, (0, 0, 0, 75))
    poly(d, [(25, 58), (29, 28), (37, 28), (41, 58)], (91, 53, 27, 255))
    rect(d, 31, 31, 4, 25, (122, 74, 36, 255))
    ellipse(d, 6, 13, 30, 30, (31, 85, 44, 255))
    ellipse(d, 23, 12, 30, 30, (50, 111, 53, 255))
    ellipse(d, 13, 0, 34, 34, (42, 100, 49, 255))
    ellipse(d, 15, 2, 24, 24, (61, 134, 60, 255))
    ellipse(d, 10, 22, 18, 14, (26, 73, 36, 255))
    ellipse(d, 31, 20, 18, 14, (37, 92, 42, 255))
    ellipse(d, 18, 6, 8, 8, (204, 231, 141, 90))
    dot_noise(d, (10, 7, 36, 30), [(92, 147, 67, 115), (20, 57, 27, 120), (129, 170, 76, 90)], 55)
    ellipse(d, 32, 27, 16, 16, (12, 26, 14, 50))
    save("tree", img)


def stone(name="stone", gold=False):
    img, d = canvas(name, (52, 42))
    ellipse(d, 7, 31, 38, 10, (0, 0, 0, 75))
    if gold:
        poly(d, [(6, 34), (17, 7), (38, 12), (48, 33)], (85, 70, 38, 255))
        poly(d, [(16, 25), (23, 8), (37, 19), (30, 35)], (212, 155, 47, 255))
        poly(d, [(23, 8), (37, 19), (31, 25), (18, 21)], (242, 200, 93, 255))
        poly(d, [(26, 12), (32, 18), (26, 24), (20, 19)], (255, 240, 161, 255))
        poly(d, [(36, 20), (48, 33), (31, 35)], (138, 102, 38, 255))
        line(d, [(17, 7), (23, 8), (18, 21)], (255, 226, 98, 170), 1)
        line(d, [(37, 19), (48, 33)], (82, 62, 25, 130), 1)
        dot_noise(d, (14, 12, 27, 20), [(255, 230, 109, 140), (111, 79, 26, 120)], 18)
    else:
        poly(d, [(6, 34), (16, 9), (30, 3), (47, 31)], (66, 75, 73, 255))
        poly(d, [(10, 33), (18, 11), (26, 32)], (144, 152, 145, 255))
        poly(d, [(26, 32), (33, 5), (47, 31)], (109, 119, 115, 255))
        poly(d, [(18, 11), (30, 3), (33, 8), (25, 13)], (184, 189, 179, 255))
        line(d, [(18, 11), (26, 32)], (32, 36, 24, 110), 1)
        line(d, [(33, 5), (26, 32)], (32, 36, 24, 110), 1)
        line(d, [(16, 9), (30, 3), (47, 31)], (201, 207, 193, 80), 1)
        dot_noise(d, (10, 9, 31, 22), [(175, 183, 174, 95), (54, 61, 58, 120)], 24)
    save(name, img)


def keep():
    img, d = canvas("keep", (86, 92))
    ellipse(d, 11, 69, 64, 18, (0, 0, 0, 75))
    poly(d, [(10, 43), (43, 14), (76, 43), (70, 82), (16, 82)], (49, 33, 20, 255))
    rect(d, 17, 43, 52, 38, (137, 97, 61, 255))
    wood_lines(d, 17, 43, 52, 38)
    rect(d, 17, 43, 52, 5, (164, 118, 72, 95))
    poly(d, [(12, 45), (43, 14), (74, 45)], (194, 133, 69, 255))
    roof_tiles(d, 14, 24, 72, 44)
    poly(d, [(43, 14), (74, 45), (55, 45)], (255, 255, 255, 30))
    rect(d, 37, 60, 13, 21, (42, 29, 19, 255))
    rect(d, 40, 63, 7, 18, (85, 54, 31, 255))
    for x in [24, 54]:
        rect(d, x, 52, 10, 10, (215, 195, 154, 255), (74, 50, 32, 255))
        line(d, [(x + 5, 52), (x + 5, 62)], (74, 50, 32, 180), 1)
        line(d, [(x, 57), (x + 10, 57)], (74, 50, 32, 180), 1)
    rect(d, 41, 4, 7, 22, (216, 178, 95, 255))
    poly(d, [(48, 5), (66, 11), (48, 17)], (143, 47, 40, 255))
    line(d, [(10, 43), (43, 14), (76, 43), (70, 82), (16, 82), (10, 43)], (35, 23, 14, 190), 1)
    save("keep", img)


def simple_building(name, size):
    img, d = canvas(name, size)
    w, h = size
    ellipse(d, 6, h - 12, w - 12, 9, (0, 0, 0, 70))
    if name == "wall":
        rect(d, 8, 15, 32, 18, (95, 91, 80, 255), (57, 54, 47, 255))
        for x in [9, 20, 31]:
            rect(d, x, 10, 8, 8, (135, 129, 116, 255))
        line(d, [(8, 22), (40, 22)], (57, 54, 47, 255), 1)
        line(d, [(17, 15), (17, 33)], (57, 54, 47, 255), 1)
        line(d, [(28, 15), (28, 33)], (57, 54, 47, 255), 1)
        stone_lines(d, 9, 16, 30, 16, 8, 5)
        dot_noise(d, (10, 13, 27, 18), [(155, 148, 132, 100), (55, 52, 45, 90)], 22)
    elif name == "tower":
        rect(d, 16, 24, 22, 29, (104, 100, 90, 255), (45, 34, 27, 255))
        stone_lines(d, 17, 25, 20, 27, 7, 6)
        poly(d, [(12, 25), (27, 7), (43, 25)], (154, 125, 76, 255))
        roof_tiles(d, 14, 15, 41, 25, (82, 58, 35, 140))
        rect(d, 24, 34, 6, 11, (35, 26, 20, 255))
        rect(d, 19, 28, 5, 6, (34, 26, 20, 255))
        rect(d, 31, 28, 5, 6, (34, 26, 20, 255))
    elif name == "mage":
        rect(d, 17, 25, 20, 30, (52, 47, 88, 255), (33, 29, 58, 255))
        stone_lines(d, 18, 27, 18, 26, 7, 6)
        poly(d, [(11, 26), (27, 8), (43, 26)], (117, 106, 207, 255))
        roof_tiles(d, 13, 17, 41, 26, (55, 44, 123, 135))
        ellipse(d, 22, 18, 10, 10, (200, 183, 255, 255))
        ellipse(d, 17, 13, 20, 20, (0, 0, 0, 0), (159, 140, 255, 255))
        ellipse(d, 20, 16, 14, 14, (174, 126, 255, 45))
    save(name, img)


def barracks():
    img, d = canvas("barracks", (88, 82))
    ellipse(d, 10, 62, 68, 16, (0, 0, 0, 70))
    rect(d, 14, 36, 60, 34, (74, 48, 36, 255), (32, 21, 15, 255))
    wood_lines(d, 14, 36, 60, 34)
    rect(d, 14, 36, 60, 5, (112, 72, 44, 100))
    poly(d, [(9, 38), (44, 14), (79, 38)], (169, 86, 52, 255))
    roof_tiles(d, 12, 24, 77, 38, (83, 42, 29, 130))
    poly(d, [(44, 14), (79, 38), (58, 38)], (255, 255, 255, 30))
    rect(d, 38, 53, 12, 17, (42, 27, 20, 255))
    rect(d, 23, 45, 11, 9, (189, 163, 117, 255))
    rect(d, 56, 45, 11, 9, (189, 163, 117, 255))
    line(d, [(23, 50), (34, 50)], (64, 42, 28, 180), 1)
    line(d, [(56, 50), (67, 50)], (64, 42, 28, 180), 1)
    poly(d, [(11, 40), (20, 35), (20, 70), (14, 70)], (42, 27, 19, 160))
    save("barracks", img)


def unit(name):
    img, d = canvas(name, (48, 58))
    ellipse(d, 9, 46, 30, 9, (0, 0, 0, 75))
    if name == "worker":
        rect(d, 17, 32, 5, 13, (47, 34, 24, 255))
        rect(d, 25, 32, 5, 13, (47, 34, 24, 255))
        rect(d, 13, 29, 5, 10, (92, 59, 35, 255))
        rect(d, 30, 29, 5, 10, (92, 59, 35, 255))
        rect(d, 15, 22, 16, 15, (138, 90, 50, 255))
        rect(d, 18, 25, 10, 5, (184, 122, 67, 255))
        ellipse(d, 15, 6, 16, 16, (208, 160, 107, 255))
        poly(d, [(13, 12), (22, 3), (34, 12), (30, 16), (16, 16)], (59, 39, 25, 255))
        ellipse(d, 19, 13, 2, 2, (31, 23, 18, 255))
        ellipse(d, 26, 13, 2, 2, (31, 23, 18, 255))
        line(d, [(20, 19), (26, 19)], (104, 58, 42, 190), 1)
        line(d, [(31, 27), (43, 40)], (222, 208, 177, 255), 2)
        line(d, [(43, 40), (48, 35)], (122, 91, 53, 255), 2)
        line(d, [(17, 23), (14, 30)], (103, 68, 39, 255), 2)
    elif name == "soldier":
        rect(d, 16, 25, 13, 18, (143, 147, 147, 255))
        rect(d, 18, 27, 9, 5, (195, 199, 196, 120))
        rect(d, 17, 42, 4, 8, (56, 53, 48, 255))
        rect(d, 25, 42, 4, 8, (56, 53, 48, 255))
        ellipse(d, 15, 9, 14, 14, (201, 193, 173, 255))
        poly(d, [(14, 13), (22, 6), (31, 13), (28, 9), (18, 9)], (151, 154, 150, 255))
        line(d, [(29, 22), (44, 5)], (216, 208, 184, 255), 2)
        poly(d, [(12, 30), (22, 23), (32, 30), (22, 37)], (43, 92, 168, 255))
        poly(d, [(16, 31), (22, 27), (28, 31), (22, 34)], (220, 230, 255, 100))
    else:
        rect(d, 15, 26, 18, 16, (109, 45, 43, 255))
        rect(d, 17, 42, 5, 8, (55, 24, 23, 255))
        rect(d, 27, 42, 5, 8, (55, 24, 23, 255))
        ellipse(d, 14, 6, 20, 20, (157, 72, 62, 255))
        ellipse(d, 19, 15, 4, 4, (34, 17, 15, 255))
        ellipse(d, 29, 15, 4, 4, (34, 17, 15, 255))
        poly(d, [(15, 10), (6, 3), (11, 17)], (216, 194, 161, 255))
        poly(d, [(33, 10), (42, 3), (37, 17)], (216, 194, 161, 255))
        line(d, [(18, 22), (14, 30)], (70, 27, 25, 255), 2)
        line(d, [(30, 22), (35, 30)], (70, 27, 25, 255), 2)
        line(d, [(20, 22), (28, 22)], (45, 19, 18, 180), 1)
    save(name, img)


def main():
    tile("grass", (52, 84, 46, 255), (26, 42, 24, 255))
    tile("grass2", (43, 72, 42, 255), (26, 42, 24, 255))
    path_tile()
    mountain()
    tree()
    stone("stone")
    stone("gold", gold=True)
    keep()
    simple_building("wall", (48, 42))
    simple_building("tower", (54, 62))
    simple_building("mage", (54, 66))
    barracks()
    unit("worker")
    unit("soldier")
    unit("monster")
    organize_assets()


if __name__ == "__main__":
    main()
