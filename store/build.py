# Builds the Chrome Web Store images from real frames of the extension in use
# (store/frames/*.png, cut from the landing page recordings), then renders them
# with headless Chrome at the exact sizes the store asks for.
import base64, subprocess, pathlib

HERE = pathlib.Path(__file__).parent
def b64(p): return base64.b64encode(p.read_bytes()).decode()
ICON = b64(HERE.parent / 'icons' / 'icon128.png')
F = {p.stem: b64(p) for p in (HERE / 'frames').glob('*.png')}

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:%(w)spx;height:%(h)spx;overflow:hidden;background:#000;color:#fff;
 font-family:"Inter Tight",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{position:absolute;inset:0;display:flex;align-items:center;gap:56px;padding:0 0 0 76px}
.copy{flex:0 0 410px}
.brand{display:flex;align-items:center;gap:10px;font-size:17px;font-weight:700;letter-spacing:-.02em;color:#d4d4d8;margin-bottom:28px}
.brand img{width:30px;height:30px;border-radius:8px;border:1px solid #27272a}
h1{font-size:60px;line-height:1;font-weight:800;letter-spacing:-.05em}
h1 span{color:#6b6f76}
p{margin-top:22px;font-size:20px;line-height:1.45;color:#9a9ea5;letter-spacing:-.01em}
.tile{position:relative;flex:1;align-self:stretch;margin:64px 0;border-radius:28px 0 0 28px;overflow:hidden}
.tile img{position:absolute;display:block;border-radius:14px;box-shadow:0 30px 80px -20px rgba(0,0,0,.7)}
""".strip()

def page(w, h, inner):
    return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS % {"w": w, "h": h}}</style></head><body>{inner}</body></html>'

def copy(title, sub):
    return f'<div class="copy"><div class="brand"><img src="data:image/png;base64,{ICON}">Chirpkit</div><h1>{title}</h1><p>{sub}</p></div>'

def shot(frame, color, img_style):
    return f'<div class="tile" style="background:{color}"><img src="data:image/png;base64,{F[frame]}" style="{img_style}"></div>'

BLEED = 'left:44px;top:44px;width:720px'          # frame runs off the right/bottom edge
S = {
  'screenshot-1': (1280, 800, '<div class="wrap">' + copy('Views are<br>back.', 'The view count returns to every post, right after likes, where it used to be. Photos, GIFs and videos too.') + shot('views', '#14203f', BLEED) + '</div>'),
  'screenshot-2': (1280, 800, '<div class="wrap">' + copy('No ads.<br><span>No paid<br>partnerships.</span>', 'Promoted posts are removed on any plan. Paid partnerships fold into a thin strip you can open with Show.') + shot('paid', '#3a1622', BLEED) + '</div>'),
  'screenshot-3': (1280, 800, '<div class="wrap">' + copy('Save any<br>video.', 'A download button sits next to Share on every video and GIF. One click saves the best-quality MP4.') + shot('download', '#17290f', BLEED) + '</div>'),
  'screenshot-4': (1280, 800, '<div class="wrap">' + copy('Any post,<br>as an image.', 'A clean card that looks exactly like X, in light, dim or dark. Copy it or download a sharp PNG.') + shot('card', '#33280a', 'left:50%;top:50%;width:560px;transform:translate(-50%,-50%)') + '</div>'),
  'screenshot-5': (1280, 800, '<div class="wrap">' + copy('Export your<br>bookmarks.', 'The last 20, 100, 500 or all of them, as CSV, Markdown or JSON. Plus a country flag by every @handle.') + shot('export-dark', '#211a3d', 'left:50%;top:50%;width:330px;transform:translate(-50%,-50%);border-radius:18px') + '</div>'),
  'promo-small': (440, 280, f'''<div style="position:absolute;inset:0;padding:32px 34px;display:flex;flex-direction:column;justify-content:space-between;background:#000">
     <div class="brand" style="margin:0;font-size:22px;color:#fff"><img src="data:image/png;base64,{ICON}" style="width:40px;height:40px;border-radius:10px">Chirpkit</div>
     <div style="font-size:34px;font-weight:800;letter-spacing:-.045em;line-height:1.02">Views back.<br><span style="color:#6b6f76">No ads. Downloads.</span></div></div>'''),
  'promo-marquee': (1400, 560, '<div class="wrap" style="padding-left:90px">' + copy('Views are back.<br><span>Ads are gone.</span>', 'View counts, no ads, video downloads, post images and bookmark export. Free and open source.') + shot('views', '#14203f', 'left:44px;top:40px;width:700px') + '</div>'),
}

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
out = HERE / 'out'
out.mkdir(exist_ok=True)
for old in HERE.glob('*.html'):
    old.unlink()
for name, (w, h, inner) in S.items():
    html = HERE / f'{name}.html'
    html.write_text(page(w, h, inner))
    png = out / f'{name}.png'
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                    f'--window-size={w},{h}', f'--screenshot={png}', html.as_uri()], check=True, capture_output=True, timeout=60)
    print(name, png.stat().st_size)
