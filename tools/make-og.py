#!/usr/bin/env python3
"""OG 이미지(og-image.png, 1200×630) 생성 — 소셜 공유 미리보기용.

    python3 tools/make-og.py

결과물은 저장소 루트의 og-image.png 이고, tools/build.py 가 dist/ 로 복사한다.
한글 폰트는 Noto Sans CJK KR 을 기본으로 찾고, 없으면 다른 한글 폰트를 쓴다.
"""
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "og-image.png"
W, H = 1200, 630

FONT_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "C:/Windows/Fonts/malgun.ttf",
]


def find_font():
    for path in FONT_CANDIDATES:
        if pathlib.Path(path).exists():
            return path
    sys.exit("한글 폰트를 찾지 못했습니다. FONT_CANDIDATES 에 경로를 추가하세요.")


FONT_PATH = find_font()


def font(size):
    return ImageFont.truetype(FONT_PATH, size)


def text_w(draw, text, f, stroke=0):
    box = draw.textbbox((0, 0), text, font=f, stroke_width=stroke)
    return box[2] - box[0]


def gradient(top, bottom):
    img = Image.new("RGB", (W, H), top)
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / (H - 1)
        color = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (W, y)], fill=color)
    return img


img = gradient((20, 42, 92), (10, 23, 51))
draw = ImageDraw.Draw(img, "RGBA")

# 오른쪽 위 장식 — 큰 반투명 원 두 개
draw.ellipse([860, -180, 1340, 300], fill=(29, 78, 216, 90))
draw.ellipse([980, 250, 1300, 570], fill=(96, 165, 250, 45))
# 왼쪽 강조 바
draw.rounded_rectangle([72, 96, 84, 300], radius=6, fill=(96, 165, 250, 255))

MARGIN = 128
y = 92

# 상단 라벨
label = "무료 · 회원가입 없음 · 입력값 서버 전송 없음"
f_label = font(26)
label_w = text_w(draw, label, f_label)
draw.rounded_rectangle([MARGIN, y, MARGIN + label_w + 44, y + 48], radius=24, fill=(255, 255, 255, 28))
draw.text((MARGIN + 22, y + 10), label, font=f_label, fill=(200, 218, 250, 255))
y += 78

# 제목
f_title = font(96)
draw.text((MARGIN, y), "2027 제도 계산기", font=f_title, fill=(255, 255, 255, 255), stroke_width=1)
y += 128

# 부제
f_sub = font(40)
draw.text((MARGIN, y), "2027년 달라지는 제도, 공식 수치로 바로 계산", font=f_sub, fill=(178, 200, 240, 255))
y += 76

# 계산기 칩 (8종)
chips = ["아이맞이지원금·아동기본수당", "2027 최저임금", "우리아이자립펀드", "청년미래적금",
         "아동수당", "육아휴직급여", "청년월세", "4대보험료"]
f_chip = font(28)
cx, cy = MARGIN, y + 6
for name in chips:
    w = text_w(draw, name, f_chip)
    box_w = w + 40
    if cx + box_w > W - 90:      # 넘치면 다음 줄로
        cx, cy = MARGIN, cy + 62
    draw.rounded_rectangle([cx, cy, cx + box_w, cy + 50], radius=14, fill=(255, 255, 255, 30),
                           outline=(120, 160, 230, 120), width=1)
    draw.text((cx + 18, cy + 9), name, font=f_chip, fill=(226, 236, 255, 255))
    cx += box_w + 12

# 하단 — 2027 신설·개편
f_foot = font(28)
foot = "2027.7 아이맞이지원금·아동기본수당 시행 · 2027 하반기 자립펀드 · 기준일 2026.12.14"
draw.text((MARGIN, H - 70), foot, font=f_foot, fill=(150, 176, 220, 255))

img.save(OUT, "PNG", optimize=True)
print(f"저장: {OUT} ({OUT.stat().st_size / 1024:.1f} KB, {W}×{H})")
