"""Генерирует иконки Android (PNG) из SVG-слоёв через Playwright. Запуск: python3 assets/make_icon.py"""
import os, random
from playwright.sync_api import sync_playwright
random.seed(7)
OUT = os.path.join(os.path.dirname(__file__), 'icons'); os.makedirs(OUT, exist_ok=True)

def stars():
    s = ''
    for _ in range(140):
        x, y = random.uniform(0, 1024), random.uniform(0, 1024)
        r = random.choice([1.2, 1.6, 2, 2.6, 3.4]); o = random.uniform(.4, 1)
        c = random.choice(['#ffffff', '#ffe9b0', '#bcd0ff'])
        s += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="{c}" opacity="{o:.2f}"/>'
    return s

def jupiter(cx=512, cy=560, R=340):
    pal = ['#d6b084', '#a87048', '#ecd6b2', '#8c583a', '#e0be96', '#be8256', '#f6e8ce', '#78503c']
    bands = ''; n = 17; h = 2 * R / n
    for i in range(n + 2):
        c = pal[(i * 3 + (i // 4)) % len(pal)]
        bands += f'<rect x="{cx-R-20}" y="{cy-R+(i-0.5)*h:.1f}" width="{2*R+40}" height="{h*1.15:.1f}" fill="{c}"/>'
    return f'''
<defs>
 <clipPath id="jc"><circle cx="{cx}" cy="{cy}" r="{R}"/></clipPath>
 <filter id="jb"><feGaussianBlur stdDeviation="7"/></filter>
 <filter id="jb2"><feGaussianBlur stdDeviation="3"/></filter>
 <radialGradient id="shade" cx="34%" cy="28%" r="72%">
  <stop offset="0" stop-color="#fff2d8" stop-opacity=".28"/><stop offset=".3" stop-color="#000" stop-opacity="0"/>
  <stop offset=".75" stop-color="#0a0410" stop-opacity=".55"/><stop offset="1" stop-color="#05020a" stop-opacity=".92"/>
 </radialGradient>
 <radialGradient id="halo" cx="50%" cy="50%" r="50%">
  <stop offset=".78" stop-color="#ff9a50" stop-opacity=".45"/><stop offset="1" stop-color="#ff9a50" stop-opacity="0"/>
 </radialGradient>
</defs>
<circle cx="{cx}" cy="{cy}" r="{R*1.28}" fill="url(#halo)"/>
<g clip-path="url(#jc)">
 <g filter="url(#jb)">{bands}</g>
 <g filter="url(#jb2)" opacity=".7">
  <ellipse cx="{cx+130}" cy="{cy+120}" rx="78" ry="36" fill="#b3321c"/><ellipse cx="{cx+130}" cy="{cy+120}" rx="52" ry="22" fill="#d2603a"/>
  <ellipse cx="{cx+130}" cy="{cy+120}" rx="112" ry="52" fill="none" stroke="#ffe6c8" stroke-opacity=".5" stroke-width="5"/>
 </g>
 <rect x="{cx-R}" y="{cy-R}" width="{2*R}" height="{2*R}" fill="url(#shade)"/>
</g>'''

def key():
    # ключ: голова-диск r=128 в (512,360), наклон -10°
    return '''
<defs>
 <linearGradient id="gold" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ffe45a"/><stop offset=".5" stop-color="#ffcc10"/><stop offset="1" stop-color="#c88f00"/></linearGradient>
 <linearGradient id="goldv" x1="0" x2="1"><stop offset="0" stop-color="#b98300"/><stop offset=".35" stop-color="#ffd62a"/><stop offset=".6" stop-color="#ffcc10"/><stop offset="1" stop-color="#a87300"/></linearGradient>
 <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffc810" stop-opacity=".55"/><stop offset="1" stop-color="#ffc810" stop-opacity="0"/></radialGradient>
 <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="14" dy="20" stdDeviation="14" flood-color="#000" flood-opacity=".6"/></filter>
</defs>
<g transform="rotate(-10 512 512)">
 <circle cx="512" cy="360" r="250" fill="url(#glow)"/>
 <g filter="url(#sh)">
  <!-- задняя грань (объём) -->
  <g transform="translate(16 16)" fill="#7a5200">
   <rect x="484" y="450" width="56" height="400" rx="6"/>
   <rect x="540" y="560" width="92" height="40"/><rect x="540" y="640" width="54" height="40"/><rect x="540" y="720" width="84" height="40"/><rect x="540" y="800" width="58" height="46"/>
   <circle cx="512" cy="360" r="132"/>
  </g>
  <!-- стержень -->
  <rect x="484" y="450" width="56" height="400" rx="6" fill="url(#goldv)"/>
  <rect x="470" y="500" width="84" height="26" rx="4" fill="#d9a200"/><rect x="470" y="548" width="84" height="26" rx="4" fill="#d9a200"/>
  <!-- бородка -->
  <g fill="url(#gold)" stroke="#a87300" stroke-width="3">
   <rect x="540" y="620" width="92" height="40" rx="3"/><rect x="540" y="700" width="54" height="40" rx="3"/>
   <rect x="540" y="780" width="84" height="40" rx="3"/><rect x="484" y="836" width="56" height="20" rx="3" fill="#d9a200"/>
  </g>
  <!-- кольцо-петля -->
  <circle cx="512" cy="212" r="26" fill="none" stroke="#d9a200" stroke-width="12"/>
  <!-- голова -->
  <circle cx="512" cy="360" r="132" fill="#d9a200"/>
  <circle cx="512" cy="360" r="120" fill="url(#gold)"/>
  <ellipse cx="462" cy="296" rx="60" ry="34" fill="#fff6b0" opacity=".45" transform="rotate(-30 462 296)"/>
 </g>
 <!-- лицо -->
 <g>
  <ellipse cx="465" cy="352" rx="34" ry="38" fill="#fdfdf2" stroke="#6b4a00" stroke-width="3"/>
  <ellipse cx="559" cy="352" rx="34" ry="38" fill="#fdfdf2" stroke="#6b4a00" stroke-width="3"/>
  <circle cx="474" cy="358" r="15" fill="#0a0300"/><circle cx="550" cy="358" r="15" fill="#0a0300"/>
  <circle cx="479" cy="352" r="5" fill="#fff"/><circle cx="555" cy="352" r="5" fill="#fff"/>
  <path d="M430 300 L492 322" stroke="#0a0300" stroke-width="13" stroke-linecap="round"/>
  <path d="M594 300 L532 322" stroke="#0a0300" stroke-width="13" stroke-linecap="round"/>
  <path d="M438 396 Q512 470 586 396 Q512 416 438 396 Z" fill="#1a0500"/>
  <g fill="#fffbe8"><rect x="454" y="396" width="17" height="22"/><rect x="480" y="404" width="17" height="26"/><rect x="506" y="406" width="17" height="30"/><rect x="532" y="404" width="17" height="26"/><rect x="558" y="396" width="17" height="22"/></g>
 </g>
</g>'''

def svg(layers, bg=False):
    b = '<rect width="1024" height="1024" fill="#050308"/><radialGradient id="bgr" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#1c1030"/><stop offset="1" stop-color="#050308"/></radialGradient><rect width="1024" height="1024" fill="url(#bgr)"/>' + stars() if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{b}{layers}</svg>'

BG = svg(jupiter(), bg=True)          # адаптивный фон
FG = svg(key())                       # адаптивный передний план (ключ)
FULL = svg(jupiter() + key(), bg=True)

SIZES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
FSIZES = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1024, 'height': 1024})
    def shot(s, path, size, transparent=False):
        pg.set_viewport_size({'width': size, 'height': size})
        pg.set_content(f'<body style="margin:0;background:transparent"><div style="width:{size}px;height:{size}px">{s.replace("width=\"1024\" height=\"1024\"", f"width=\"{size}\" height=\"{size}\"", 1)}</div></body>')
        pg.screenshot(path=path, omit_background=transparent)
    shot(FULL, f'{OUT}/icon-1024.png', 1024)
    shot(FG, f'{OUT}/foreground-1024.png', 1024, True)
    shot(BG, f'{OUT}/background-1024.png', 1024)
    for d, s in SIZES.items():
        os.makedirs(f'{OUT}/mipmap-{d}', exist_ok=True)
        shot(FULL, f'{OUT}/mipmap-{d}/ic_launcher.png', s)
        shot(FULL, f'{OUT}/mipmap-{d}/ic_launcher_round.png', s)
    for d, s in FSIZES.items():
        shot(FG, f'{OUT}/mipmap-{d}/ic_launcher_foreground.png', s, True)
        shot(BG, f'{OUT}/mipmap-{d}/ic_launcher_background.png', s)
    b.close()
print('ok')
