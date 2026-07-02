from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "source" / "ai_rts_atlas.png"
ASSETS = ROOT / "assets"

GRID_X = [6, 278, 519, 765, 1007, 1253, 1527]
GRID_Y = [5, 294, 619, 1016]

TARGETS = {
    "grass": ("tiles", (0, 0), (40, 22)),
    "grass2": ("tiles", (1, 0), (40, 22)),
    "path": ("tiles", (2, 0), (40, 22)),
    "tree": ("resources", (4, 0), (96, 96)),
    "stone": ("resources", (0, 1), (86, 68)),
    "gold": ("resources", (1, 1), (86, 68)),
    "mountain": ("resources", (2, 1), (96, 96)),
    "keep": ("buildings", (3, 1), (132, 140)),
    "wall": ("buildings", (4, 1), (110, 78)),
    "tower": ("buildings", (5, 1), (108, 132)),
    "mage": ("buildings", (0, 2), (108, 140)),
    "barracks": ("buildings", (1, 2), (136, 112)),
    "worker": ("units", (2, 2), (56, 74)),
    "soldier": ("units", (3, 2), (58, 82)),
    "monster": ("units", (4, 2), (68, 84)),
}


def crop_cell(atlas, col, row):
    pad = 8
    left = GRID_X[col] + pad
    top = GRID_Y[row] + pad
    right = GRID_X[col + 1] - pad
    bottom = GRID_Y[row + 1] - pad
    return atlas.crop((left, top, right, bottom)).convert("RGBA")


def remove_dark_background(img):
    pixels = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = pixels[x, y]
            brightness = (r + g + b) / 3
            saturation = max(r, g, b) - min(r, g, b)
            if brightness < 44 and saturation < 24:
                pixels[x, y] = (r, g, b, 0)
            elif brightness < 30:
                pixels[x, y] = (r, g, b, 0)
            else:
                pixels[x, y] = (r, g, b, 255)
    return img


def trim_alpha(img, padding=8):
    bbox = img.getchannel("A").getbbox()
    if not bbox:
        return img
    left, top, right, bottom = bbox
    left = max(0, left - padding)
    top = max(0, top - padding)
    right = min(img.width, right + padding)
    bottom = min(img.height, bottom + padding)
    return img.crop((left, top, right, bottom))


def fit_to_canvas(img, size):
    target_w, target_h = size
    scale = min(target_w / img.width, target_h / img.height)
    new_w = max(1, int(img.width * scale))
    new_h = max(1, int(img.height * scale))
    resized = img.resize((new_w, new_h), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.alpha_composite(resized, ((target_w - new_w) // 2, target_h - new_h))
    return out


def save_unit_sheet(name, img, folder):
    frame_w, frame_h = img.size
    sheet = Image.new("RGBA", (frame_w * 4, frame_h), (0, 0, 0, 0))
    for i in range(4):
        frame = Image.new("RGBA", img.size, (0, 0, 0, 0))
        x_offset = -1 if i == 1 else 1 if i == 3 else 0
        y_offset = 1 if i % 2 else 0
        frame.alpha_composite(img, (x_offset, y_offset))
        draw = ImageDraw.Draw(frame, "RGBA")
        if name == "worker":
            draw.line([(frame_w * 0.64, frame_h * 0.48), (frame_w * 0.85, frame_h * (0.72 + i * 0.01))], fill=(230, 210, 165, 160), width=2)
        elif name == "soldier":
            draw.line([(frame_w * 0.58, frame_h * 0.45), (frame_w * 0.70, frame_h * (0.12 + i * 0.01))], fill=(235, 235, 215, 150), width=2)
        else:
            draw.line([(frame_w * 0.33, frame_h * 0.42), (frame_w * (0.24 - i * 0.01), frame_h * 0.63)], fill=(60, 25, 22, 145), width=2)
        sheet.alpha_composite(frame, (i * frame_w, 0))
    sheet.save(folder / f"{name}_sheet.png")


def main():
    atlas = Image.open(SOURCE).convert("RGBA")
    for name, (folder_name, cell, size) in TARGETS.items():
        folder = ASSETS / folder_name
        folder.mkdir(parents=True, exist_ok=True)
        raw = crop_cell(atlas, *cell)
        cutout = trim_alpha(remove_dark_background(raw))
        final = fit_to_canvas(cutout, size)
        final.save(folder / f"{name}.png")
        if folder_name == "units":
            save_unit_sheet(name, final, folder)


if __name__ == "__main__":
    main()
