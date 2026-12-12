"""Run with Python Playwright and its bundled Chrome for Testing, after npm run ext:build."""
from pathlib import Path
import json
import sys
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

def test_panel(dist, artifacts=None):
    manifest = json.loads((dist/'manifest.json').read_text('utf8'))
    errors, external = [], []
    checks = []
    def checked(name):
        checks.append(name)
    with TemporaryDirectory() as profile, sync_playwright() as playwright:
        ctx = playwright.chromium.launch_persistent_context(profile, channel="chromium", headless=True,
            args=[f"--disable-extensions-except={dist}",f"--load-extension={dist}"])
        try:
            sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker",timeout=12000)
            origin = sw.url.rsplit('/',1)[0]
            page = ctx.pages[0]
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: external.append(r.url) if r.url.startswith(('https:', 'http:')) else None)
            page.set_default_timeout(3500)
            page.set_viewport_size({"width":390,"height":780})
            page.goto(origin+"/panel.html")
            loc = page.locator
            def shot(name):
                if artifacts:
                    page.screenshot(path=artifacts/(name+'.png'),full_page=True)
            def fits():
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),page.viewport_size
            expect(loc('#engine-version')).to_have_text('v'+manifest['version'])
            expect(loc('#foresight')).to_be_visible()
            expect(loc('#classic')).to_be_hidden()
            assert sw.evaluate('chrome.contextMenus.onClicked.hasListeners()')
            assert sw.evaluate('chrome.sidePanel.getPanelBehavior()')['openPanelOnActionClick']
            checked('Loaded MV3 extension, toolbar and selection handler')
            shot("start")
            for width in (320,390,520):
                page.set_viewport_size({"width":width,"height":780})
                fits()
                loc('[data-eg=quote]').click()
                expect(loc('.fs-finding h4')).to_have_text('Training may cost extra')
                fits()
                if width == 390: shot("quote")
                loc('[data-eg=delivery]').click()
                expect(loc('.fs-finding h4')).to_have_text('Arrival date unconfirmed')
                fits()
                if width == 390: shot("delivery")
                loc('[data-eg=travel]').click()
                expect(loc('.fs-finding h4')).to_have_text('Check the stopover')
                fits()
                loc('#fs-clear').click()
                checked(f'Three sample comparisons at {width}px without horizontal overflow')
            page.set_viewport_size({"width":390,"height":780})
            request,reply = loc('#fs-request'),loc('#fs-reply')
            reply.fill("We can dispatch on Tuesday.")
            loc('#fs-check').click()
            expect(loc('#fs-error')).to_be_visible()
            request.fill("Deliver by Tuesday.")
            reply.press('Control+Enter')
            expect(loc('#fs-result')).to_contain_text('Arrival date unconfirmed')
            checked('Missing original, keyboard submission and dispatch wording')
            # Keep the real clipboard untouched while asserting the exact handoff.
            page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.copied=t}})")
            loc('#fs-copy').click()
            assert page.evaluate('window.copied') == loc('.fs-question').inner_text()
            assert 'dispatch' not in page.evaluate('window.copied')
            expect(loc('#fs-feedback')).to_contain_text('Copied')
            page.evaluate('() => {navigator.clipboard.writeText=async()=>{throw Error()}}')
            loc('#fs-copy').click()
            expect(loc('#fs-feedback')).to_contain_text('unavailable')
            checked('Question-only clipboard payload and blocked copy fallback (mock clipboard)')
            reply.fill('Delivery by Tuesday.')
            expect(loc('#fs-result')).to_be_hidden()
            expect(loc('.fs-finding')).to_have_count(0)
            loc('#fs-check').click()
            expect(loc('#fs-heading')).to_have_text('No specific difference flagged')
            expect(loc('#fs-copy')).to_be_hidden()
            checked('Edits invalidate findings, corrected reply, no approval claim')
            loc('#fs-clear').click()
            request.fill("Please send a quote for installation.")
            loc('#fs-check').click()
            expect(loc('#fs-findings')).to_contain_text('price')
            expect(loc('#fs-demo')).to_be_hidden()
            checked('Single passage, examples cannot replace entered text')
            request.fill("Pack it in the blue transit case, please.")
            reply.fill("Packed as requested.")
            request.select_text()
            request.press("Home")
            for _ in range(15): request.press("ArrowRight")
            for _ in range(17): request.press("Shift+ArrowRight")
            loc('#fs-pin').click()
            expect(loc('#fs-findings')).to_contain_text('blue transit case')
            reply.fill('Packed in the blue transit case.')
            loc('#fs-check').click()
            expect(loc('#fs-heading')).to_have_text('No specific difference flagged')
            loc('#fs-clear').click()
            expect(loc('#fs-pin-row')).to_be_hidden()
            checked('User-selected wording, exact match and reset')
            wid=page.evaluate('chrome.windows.getCurrent().then(w=>w.id)')
            key=f'flawgate:selection:{wid}:'
            def select(mode,text,uid,age=0,prefix=key):
                sw.evaluate('''async a=>chrome.storage.session.set({[a.key]:{selectedText:a.text,mode:a.mode,timestamp:Date.now()-a.age}})''',
                    {'key':prefix+uid,'text':text,'mode':mode,'age':age})
            select('reply','Should not appear','foreign',prefix='flawgate:selection:987654321:')
            select('request','Outdated','old',100000)
            select('request','30 seats at ₹50,000','req')
            expect(request).to_have_value('30 seats at ₹50,000')
            expect(reply).to_have_value('')
            select('reply','20 seats at ₹60,000','res')
            expect(loc('.fs-finding')).to_have_count(2)
            assert list(sw.evaluate("chrome.storage.session.get(null)"))==['flawgate:selection:987654321:foreign']
            assert 'seats' not in str(sw.evaluate("chrome.storage.local.get(null)"))
            checked('Simulated menu handoff, window isolation and one-shot storage')
            select('request','New request','change')
            expect(reply).to_have_value('')
            expect(loc('#fs-result')).to_be_hidden()
            page.reload()
            expect(request).to_have_value('')
            expect(reply).to_have_value('')
            checked('New request discards old reply and reload cannot replay selection')
            select('reply','We will dispatch on Monday.','reply-first')
            expect(loc('#fs-error')).to_be_visible()
            select('request','Deliver on Monday.','later')
            expect(reply).to_have_value('We will dispatch on Monday.')
            expect(loc('#fs-findings')).to_contain_text('Arrival date unconfirmed')
            checked('A request added second preserves the waiting reply')
            for mode,sample in [('audit','saas'),('grade','bloated-draft')]:
                loc(f'[data-mode={mode}]').click()
                loc(f'[data-sample="{sample}"]').click()
                expect(loc('#audit-card')).to_be_visible()
                expect(loc('#copy-contract-btn')).to_be_visible()
                loc('#raw-input').fill('Completely different text')
                expect(loc('#audit-card')).to_be_hidden()
                loc('#clear-btn').click()
                checked('Original '+mode+' mode and stale result invalidation')
            assert not errors,errors
            assert not external,external
            checked('No panel errors or HTTP requests recorded')
            return {'version':manifest['version'],'browser':ctx.browser.version,'passed':len(checks),'checks':checks}
        finally:
            ctx.close()

if __name__=='__main__':
    root = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent/'dist'
    folder = Path(sys.argv[2]) if len(sys.argv)>2 else None
    if folder: folder.mkdir(parents=True,exist_ok=True)
    result = test_panel(root,folder)
    print(json.dumps(result,indent=2))
    if folder: (folder/'panel.json').write_text(json.dumps(result,indent=2),'utf8')
