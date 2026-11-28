"""Browser checks for readability, the Echo lesson and the timer warnings.

Start the dev server on port 3001 (START-LOCAL.cmd or `vite --port=3001`), then:
    pip install playwright && python tools/ui_test.py
Screenshots go to tools/ui-test-shots/. Exits 1 if any check fails.
"""
import os, sys
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:3001/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ui-test-shots')
os.makedirs(OUT, exist_ok=True)
results = []

def check(name, ok, detail=''):
    results.append((name, ok, detail))
    print(('PASS ' if ok else 'FAIL ') + name + (f' :: {detail}' if detail else ''))

SMALL_TEXT = """(root) => {
  const out = [];
  for (const el of document.querySelectorAll(root + ' *')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ');
    if (text.length < 2) continue;
    const fs = parseFloat(cs.fontSize);
    if (fs < 13.9) out.push(fs + 'px "' + text.slice(0, 24) + '"');
  }
  return [...new Set(out)].slice(0, 8);
}"""

OVERFLOW = """() => {
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const hasText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (hasText && el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'visible' && cs.textOverflow !== 'ellipsis')
      out.push('clipX ' + el.className + ' "' + el.textContent.trim().slice(0, 24) + '"');
    if (hasText && cs.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 3 && cs.webkitLineClamp === 'none')
      out.push('clipY ' + el.className + ' "' + el.textContent.trim().slice(0, 24) + '"');
  }
  return [...new Set(out)].slice(0, 8);
}"""

def boot(page):
    page.goto(URL)
    page.wait_for_load_state('networkidle')
    page.wait_for_function('() => !!window.__engine', timeout=20000)
    page.wait_for_timeout(1500)
    page.evaluate("() => document.querySelector('.studio-splash')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))")
    page.wait_for_timeout(400)

def start_level(page, index):
    page.evaluate(f"() => {{ const e = window.__engine; e.goToLobby(); try {{ e.selectLevel({index}); }} catch {{}} try {{ e.requestBattleStart({index}); }} catch {{}} }}")
    page.wait_for_function("() => window.__engine.screen === 'playing'", timeout=30000)
    page.wait_for_timeout(800)

def run(width, height):
    tag = f'{width}x{height}'
    with sync_playwright() as p:
        # Uses CHROME_PATH if set (any installed Chromium), else the browser from `playwright install chromium`.
        browser = p.chromium.launch(headless=True, executable_path=os.environ.get('CHROME_PATH') or None)
        page = browser.new_page(viewport={'width': width, 'height': height})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        boot(page)

        # Dev mode so the rune pack and level 2 are reachable on a fresh save.
        page.evaluate("() => { window.__engine.unlockDevMode(); window.__engine.goToLobby(); }"); page.wait_for_timeout(900)
        check(f'{tag} lobby text >= 14px', not (s := page.evaluate(SMALL_TEXT, '.adventure-app')), str(s))
        check(f'{tag} lobby no clipped text', not (o := page.evaluate(OVERFLOW)), str(o))
        camp = page.evaluate("() => { const a = document.querySelector('.journey-camp'); return [a.clientHeight, a.scrollHeight]; }")
        check(f'{tag} camp column fits without scrolling', camp[1] <= camp[0] + 2, f'{camp[0]}/{camp[1]}')

        page.evaluate("() => [...document.querySelectorAll('.rest-prepare')].find(b => /rune/i.test(b.textContent))?.click()")
        page.wait_for_timeout(800)
        if page.locator('.rune-pack').count():
            check(f'{tag} rune pack text >= 14px', not (s := page.evaluate(SMALL_TEXT, '.rune-pack')), str(s))
            check(f'{tag} rune pack has no "Chưa có" badges', 'Chưa có' not in page.inner_text('.rune-pack'))
            box = page.locator('.rune-pack').bounding_box()
            check(f'{tag} rune pack fits the window', box['height'] <= height + 1 and box['width'] <= width, f"{round(box['width'])}x{round(box['height'])}")
            check(f'{tag} rune pack no clipped text', not (o := page.evaluate(OVERFLOW)), str(o))
            bd = page.evaluate("() => { const b = document.querySelector('.rune-loadout-backdrop'); return [b.clientHeight, b.scrollHeight]; }")
            check(f'{tag} rune pack needs no page scroll', bd[1] <= bd[0] + 2, f'{bd[0]}/{bd[1]}')
            page.screenshot(path=os.path.join(OUT, f'rune-{tag}.png'))
            page.evaluate("() => [...document.querySelectorAll('.rune-pack button')].find(b => /Xong|Done/.test(b.textContent))?.click()")
            page.wait_for_timeout(300)
        else:
            check(f'{tag} rune pack opens', False, 'rune button not found')

        page.evaluate("() => window.__engine.openShop()"); page.wait_for_timeout(1500)
        check(f'{tag} shop text >= 14px', not (s := page.evaluate(SMALL_TEXT, '.adventure-app')), str(s))
        page.screenshot(path=os.path.join(OUT, f'shop-{tag}.png'))

        # The guide can replay the Echo lesson.
        page.evaluate("() => window.__engine.goToLobby()"); page.wait_for_timeout(500)
        page.evaluate("() => document.querySelector('.camp-guide')?.click()"); page.wait_for_timeout(700)
        page.get_by_role('button', name='Xem Echo').click(); page.wait_for_timeout(400)
        check(f'{tag} guide replays the Echo lesson', page.locator('.player-guide .echo-lesson, .player-guide-backdrop .echo-lesson').count() == 1)
        page.keyboard.press('Escape'); page.wait_for_timeout(300)
        check(f'{tag} Esc closes the lesson, guide stays', page.locator('.echo-lesson').count() == 0 and page.locator('.player-guide').count() == 1)
        page.keyboard.press('Escape'); page.wait_for_timeout(300)

        # Echo lesson on level 1 (practice ground): reaching the Echo station pauses play with the lesson.
        page.evaluate("() => localStorage.removeItem('second-me-echo-lesson-v1')")
        start_level(page, 0)
        page.evaluate("() => { window.__engine.player.x = 900; }")
        page.wait_for_timeout(600)
        check(f'{tag} Echo lesson opens at the Echo station', page.locator('.echo-lesson').is_visible())
        page.screenshot(path=os.path.join(OUT, f'echo-lesson-{tag}.png'))
        page.keyboard.press('Enter'); page.wait_for_timeout(400)
        check(f'{tag} Enter closes the Echo lesson', page.locator('.echo-lesson').count() == 0)
        check(f'{tag} Echo step bar shows', page.locator('.echo-steps').count() == 1)
        page.evaluate("() => { window.__engine.player.x = 900; }"); page.wait_for_timeout(400)
        check(f'{tag} Echo lesson does not reopen once seen', page.locator('.echo-lesson').count() == 0)

        # Timer warnings on level 2 (dev mode keeps the timeout from ending the run).
        start_level(page, 1)
        check(f'{tag} arena clock shows', page.locator('.arena-clock').is_visible())
        page.evaluate("() => { window.__engine.legTimeRemaining = 8.4; }"); page.wait_for_timeout(300)
        check(f'{tag} amber warning at 8s', page.locator('.arena-clock-warn').count() == 1 and page.locator('.arena-countdown-warn').count() == 1)
        page.evaluate("() => { window.__engine.legTimeRemaining = 3.6; }"); page.wait_for_timeout(300)
        urgent = page.locator('.arena-countdown-urgent b')
        check(f'{tag} red countdown at 3s', urgent.count() == 1 and page.locator('.arena-time-vignette').count() == 1,
              urgent.inner_text() if urgent.count() else 'missing')
        page.screenshot(path=os.path.join(OUT, f'timer-{tag}.png'))
        check(f'{tag} HUD text >= 14px', not (s := page.evaluate(SMALL_TEXT, '.level-one-hud')), str(s))
        check(f'{tag} no page errors', not errors, '; '.join(errors[:3]))
        browser.close()

for w, h in [(1366, 768), (2000, 1080)]:
    run(w, h)
failed = [r for r in results if not r[1]]
print(f'\n{len(results) - len(failed)}/{len(results)} passed')
sys.exit(1 if failed else 0)
