"""Build a portable, offline edition using only the Python standard library."""
import base64
from pathlib import Path

root = Path(__file__).resolve().parents[1]
docs = root / 'docs'
assets = docs / 'assets'

def uri(name, mime):
    data = base64.b64encode((assets / name).read_bytes()).decode('ascii')
    return f'data:{mime};base64,{data}'

def bundle():
    html = (docs / 'index.html').read_text(encoding='utf-8')
    css = (assets / 'landing.css').read_text(encoding='utf-8')
    js = (assets / 'planner.js').read_text(encoding='utf-8')
    license_text = (assets / 'OFL.txt').read_text(encoding='utf-8').replace('*/', '* /')
    for font in ['Lato_400Regular.ttf','Lato_700Bold.ttf']:
        css = css.replace('./' + font, uri(font, 'font/ttf'))
    html = html.replace('./assets/book.png', uri('book.png', 'image/png'))
    html = html.replace('<link rel="stylesheet" href="./assets/landing.css">',
                        f'<style>\n/*\n{license_text}\n*/\n{css}\n</style>')
    html = html.replace('<script src="./assets/planner.js" defer></script>', '')
    assert '</script' not in js.lower() and './assets' not in html and 'url("./' not in css
    return html.replace('</body>', f'<script>\n{js}\n</script>\n</body>')

if __name__ == '__main__':
    output = root / 'dist' / 'index.html'
    output.parent.mkdir(exist_ok=True)
    output.write_text(bundle(), encoding='utf-8')
    print('Created', output)
