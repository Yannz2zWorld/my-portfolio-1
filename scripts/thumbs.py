"""Bake the avatar-catalogue pictures into sprite sheets (public/thumbs), so the editor shows them at once.
usage: start `npx vite preview --port 4175`, then `python3 scripts/thumbs.py`. Re-run after changing items."""
import asyncio, base64, io, json, hashlib, os, sys
from PIL import Image
from playwright.async_api import async_playwright

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'thumbs')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        await pg.goto('http://127.0.0.1:4175/?noadapt&skipintro&mode=day', wait_until='networkidle')
        for _ in range(200):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Avatar')"): break
        r = await pg.evaluate("()=>window.__stage.bakeAll(8)")
        await b.close()
    os.makedirs(OUT, exist_ok=True)
    h = hashlib.sha1()
    for i, url in enumerate(r['sheets']):
        im = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGBA')
        buf = io.BytesIO(); im.save(buf, 'WEBP', quality=86, method=6)
        data = buf.getvalue(); h.update(data)
        open(os.path.join(OUT, f'sheet-{i}.webp'), 'wb').write(data)
        print('sheet', i, len(data) // 1024, 'KB')
    json.dump({'sheets': len(r['sheets']), 'size': r['size'], 'perRow': r['perRow'], 'v': h.hexdigest()[:10], 'index': r['index']}, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    print(len(r['index']), 'pictures')

asyncio.run(main())
