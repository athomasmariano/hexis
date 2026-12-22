# Ícones do Hexis 1.0: cobalto profundo com uma luz fria vindo de cima,
# "H" feito de duas anilhas brancas e uma barra azul-gelo.
from PIL import Image, ImageDraw, ImageFilter
import sys
out = sys.argv[1]
S = 1024

def lerp(a, b, t): return tuple(int(a[i] + (b[i]-a[i])*t) for i in range(3))

def background():
    img = Image.new("RGB", (S, S))
    px = img.load()
    top, bottom = (19, 36, 92), (8, 14, 36)
    for y in range(S):
        col = lerp(top, bottom, (y / S) ** 0.9)
        for x in range(S):
            px[x, y] = col
    # luz de cobalto no topo, centralizada
    glow = Image.new("L", (S, S), 0)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([S*0.05, -S*0.55, S*0.95, S*0.38], fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(150))
    cobalt = Image.new("RGB", (S, S), (70, 112, 255))
    return Image.composite(cobalt, img, glow)

BG = background()

def icon(size, pad=0.0, name="icon.png"):
    img = BG.copy().convert("RGBA")
    k = 1 - pad
    def sc(v): return S/2 + (v - S/2) * k
    # sombra das anilhas
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    for (x0, y0, x1, y1) in [(282, 262, 402, 762), (622, 262, 742, 762)]:
        sd.rounded_rectangle([sc(x0), sc(y0 + 28), sc(x1), sc(y1 + 28)], radius=46*k, fill=(0, 4, 20, 140))
    sh = sh.filter(ImageFilter.GaussianBlur(30))
    img = Image.alpha_composite(img, sh)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([sc(282), sc(262), sc(402), sc(762)], radius=46*k, fill=(255, 255, 255, 255))
    d.rounded_rectangle([sc(622), sc(262), sc(742), sc(762)], radius=46*k, fill=(255, 255, 255, 255))
    d.rounded_rectangle([sc(402), sc(472), sc(622), sc(552)], radius=20*k, fill=(143, 176, 255, 255))
    img = img.convert("RGB").resize((size, size), Image.LANCZOS)
    img.save(f"{out}/{name}")

icon(192, name="icon-192.png")
icon(512, name="icon-512.png")
icon(512, pad=0.2, name="icon-maskable-512.png")
icon(180, name="apple-touch-icon.png")
icon(64, name="favicon.png")
