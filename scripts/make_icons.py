# Ícones do Hexis: fundo em gradiente azul-marinho → royal, "H" branco feito de duas anilhas e uma barra azul-céu.
from PIL import Image, ImageDraw, ImageFilter
import sys, math
out = sys.argv[1]
S = 1024

def lerp(a, b, t): return tuple(int(a[i] + (b[i]-a[i])*t) for i in range(3))

def background():
    img = Image.new("RGB", (S, S))
    px = img.load()
    c0, c1, c2 = (7, 21, 52), (13, 35, 83), (38, 92, 230)
    for y in range(S):
        for x in range(S):
            t = (x*0.45 + y*0.75) / (S*1.2)
            col = lerp(c0, c1, t/0.5) if t < 0.5 else lerp(c1, c2, (t-0.5)/0.5)
            px[x, y] = col
    # brilho no canto superior direito
    glow = Image.new("L", (S, S), 0)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([S*0.45, -S*0.35, S*1.35, S*0.55], fill=120)
    glow = glow.filter(ImageFilter.GaussianBlur(140))
    sky = Image.new("RGB", (S, S), (70, 140, 255))
    img = Image.composite(sky, img, glow)
    return img

BG = background()

def icon(size, pad=0.0, name="icon.png"):
    img = BG.copy().convert("RGBA")
    d = ImageDraw.Draw(img)
    k = 1 - pad
    def sc(v): return S/2 + (v - S/2) * k
    def rect(x0, y0, x1, y1, r, fill): d.rounded_rectangle([sc(x0), sc(y0), sc(x1), sc(y1)], radius=r*k, fill=fill)
    # sombra suave
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    for (x0, y0, x1, y1) in [(270, 262, 400, 790), (624, 262, 754, 790)]:
        sd.rounded_rectangle([sc(x0), sc(y0+24), sc(x1), sc(y1+24)], radius=52*k, fill=(0, 8, 30, 120))
    sh = sh.filter(ImageFilter.GaussianBlur(28))
    img = Image.alpha_composite(img, sh)
    d = ImageDraw.Draw(img)
    rect(270, 250, 400, 774, 52, (255, 255, 255, 255))
    rect(624, 250, 754, 774, 52, (255, 255, 255, 255))
    rect(400, 470, 624, 554, 22, (120, 190, 255, 255))
    img = img.convert("RGB").resize((size, size), Image.LANCZOS)
    img.save(f"{out}/{name}")

icon(192, name="icon-192.png")
icon(512, name="icon-512.png")
icon(512, pad=0.2, name="icon-maskable-512.png")
icon(180, name="apple-touch-icon.png")
icon(64, name="favicon.png")
