#!/usr/bin/env python3
"""Draw flat Shot Clock PNG icons without third-party libraries."""
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "src"


def png(path, size, maskable=False):
    px = bytearray(size * size * 4)
    purple = (91, 75, 219, 255)
    white = (255, 255, 255, 255)
    gold = (255, 224, 138, 255)
    bg = purple if maskable else (0, 0, 0, 0)

    def setp(x, y, color):
        if 0 <= x < size and 0 <= y < size:
            i = (y * size + x) * 4
            px[i:i + 4] = bytes(color)

    def fill_rect(x0, y0, x1, y1, color, radius=0):
        for y in range(y0, y1):
            for x in range(x0, x1):
                if radius:
                    dx = 0
                    dy = 0
                    if x < x0 + radius and y < y0 + radius:
                        dx, dy = x0 + radius - x, y0 + radius - y
                    elif x >= x1 - radius and y < y0 + radius:
                        dx, dy = x - (x1 - radius - 1), y0 + radius - y
                    elif x < x0 + radius and y >= y1 - radius:
                        dx, dy = x0 + radius - x, y - (y1 - radius - 1)
                    elif x >= x1 - radius and y >= y1 - radius:
                        dx, dy = x - (x1 - radius - 1), y - (y1 - radius - 1)
                    if dx * dx + dy * dy > radius * radius:
                        continue
                setp(x, y, color)

    def ring(cx, cy, r, w, color):
        r2 = r * r
        inner = (r - w) * (r - w)
        for y in range(cy - r - 1, cy + r + 2):
            for x in range(cx - r - 1, cx + r + 2):
                d = (x - cx) * (x - cx) + (y - cy) * (y - cy)
                if inner <= d <= r2:
                    setp(x, y, color)

    def line(x0, y0, x1, y1, w, color):
        steps = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(steps + 1):
            x = round(x0 + (x1 - x0) * i / steps)
            y = round(y0 + (y1 - y0) * i / steps)
            for dy in range(-w, w + 1):
                for dx in range(-w, w + 1):
                    if dx * dx + dy * dy <= w * w:
                        setp(x + dx, y + dy, color)

    for i in range(size * size):
        px[i * 4:i * 4 + 4] = bytes(bg)

    pad = int(size * (0.18 if maskable else 0.06))
    fill_rect(pad, pad, size - pad, size - pad, purple, radius=int(size * 0.18))
    cx = cy = size // 2
    ring(cx, cy, int(size * 0.28), max(3, size // 18), white)
    line(cx, cy - int(size * 0.16), cx, cy, max(2, size // 28), white)
    line(cx, cy, cx + int(size * 0.12), cy + int(size * 0.08), max(2, size // 28), white)
    sx = int(size * 0.70)
    sy = int(size * 0.16)
    fill_rect(sx, sy, sx + max(6, size // 10), sy + max(12, size // 5), gold, radius=max(1, size // 64))
    fill_rect(sx + size // 40, sy - size // 28, sx + size // 16, sy, gold, radius=1)

    raw = b"".join(b"\x00" + px[y * size * 4:(y + 1) * size * 4] for y in range(size))
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def main():
    png(ROOT / "icon-192.png", 192)
    png(ROOT / "icon-512.png", 512)
    png(ROOT / "icon-maskable-512.png", 512, maskable=True)
    png(ROOT / "apple-touch-icon.png", 180)
    png(ROOT / "favicon.png", 48)
    png(ROOT / "favicon-48.png", 48)
    print("icons written")


if __name__ == "__main__":
    main()
