"""Run an explicit, synthetic local journey. Chromium sees only an intercepted document."""
import json
from decimal import Decimal
import re
import sys
import tempfile
from contextlib import contextmanager

URL = 'https://continuity.invalid/fixture.html'


class TrialIssue(Exception):
    def __init__(self, stage, field, reason):
        self.result = dict(error='trial', stage=stage, field=field, reason=reason)


# The browser may display a decimal point. Plan, storage and observations
# always use the same integer units. Do not round or infer a locale.
def format_minor(units):
    whole, fraction = divmod(abs(units), 100)
    return ('-' if units < 0 else '') + f'{whole}.{fraction:02d}'


def parse_minor(text):
    if not re.fullmatch(r'-?[0-9]{1,14}\.[0-9]{2}', text):
        raise ValueError()
    value = int(text.replace('.', ''))
    if abs(value) > 9007199254740991:
        raise ValueError()
    return value


def same_json(left, right):
    # JSON booleans differ from numbers, even though Python False == 0.
    if type(left) in (int, Decimal) and type(right) in (int, Decimal):
        return left == right
    if type(left) is not type(right):
        return False
    if isinstance(left, dict):
        return left.keys() == right.keys() and all(same_json(v, right[k]) for k, v in left.items())
    if isinstance(left, list):
        return len(left) == len(right) and all(same_json(a, b) for a, b in zip(left, right))
    return left == right


def displayed_strings(texts):
    # Apply the same rule to the baseline and to later snapshots. Retain
    # the full string and only remove the first label, never a partial name.
    rendered = {' '.join(text.split()) for text in texts}
    return rendered | {text.split(': ', 1)[1] for text in rendered if ': ' in text}


def collect(config, original, revised):
    from playwright.sync_api import sync_playwright
    key = config['store']
    decimal = config.get('amountFormat') == 'decimal2'
    display = 'a plain decimal with two digits after the dot' if decimal else 'an integer'
    parse_amount = parse_minor if decimal else int
    input_amount = format_minor if decimal else str
    sel, fields = config['selectors'], config['fields']
    changes = {}
    trace = dict(first=config['first'], second=config['second'], events=[])
    repeated = config.get('secondGesture') == 'doubleClick'
    if repeated:
        trace['secondGesture'] = 'doubleClick'
    issues = []
    # Keep the extra values in memory here. Only return a stage, never a
    # caller's note, field name or other unselected data to the CLI.
    retained = {}
    def unpack(raw, stage, checkpoint=False):
        try:
            rows = json.loads(raw, parse_float=Decimal)
            if not isinstance(rows, list) or len(rows) > 250:
                raise ValueError()
        except (ValueError, TypeError):
            raise TrialIssue(stage, 'store', 'Check that the storage key contains a JSON array of at most 250 rows.')
        for role, kind in [('id', str), ('value', int)]:
            if any(not isinstance(r, dict) or type(r.get(fields[role])) is not kind for r in rows):
                raise TrialIssue(stage, 'fields.' + role, 'Check the saved field name and type. Each row needs a string ID and an integer value.')
        for row in rows:
            rid = row[fields['id']]
            if rid in retained:
                if any(k not in row or not same_json(v, row[k]) for k, v in retained[rid].items()):
                    trace.setdefault('fieldChange', stage)
            elif checkpoint and stage in ('before', 'saveFirst', 'saveSecond', 'recover'):
                retained[rid] = {k: v for k, v in row.items() if k not in fields.values()}
                if retained[rid]:
                    trace['extraFieldsCompared'] = True
        return [dict(id=r[fields['id']], value=r[fields['value']]) for r in rows]

    def write_observations(t, stage):
        return [unpack(raw, stage) if raw is not None else [] for raw in t.evaluate('window.__fgWrites')]

    def check_page(stage):
        if issues:
            reason = ('Use a standalone HTML file without external requests.' if issues[0] == 'external request'
                      else 'Check the app for a JavaScript error before testing this step again.')
            raise TrialIssue(stage, 'page', reason)

    def element(root, role, stage, action='read', value=None):
        # Do not return the Playwright exception. It can include private input.
        try:
            el = root.locator(sel[role])
            if action == 'fill':
                el.fill(value)
            elif action == 'click':
                el.click()
            else:
                if not el.is_visible():
                    raise ValueError()
                text = el.inner_text().strip()
                return text if role == 'label' else parse_amount(text)
        except Exception:
            check_page(stage)
            hint = {'fill':'one visible, editable input', 'click':'one enabled button',
                    'read':'one visible element containing ' + ('the record ID' if role == 'label' else display)}
            group = 'afterSelectors.' if role in changes else 'selectors.'
            raise TrialIssue(stage, group + role, 'Check that this selector matches ' + hint[action] + '.')

    # Only compare extra text observed beside the same ID. A hidden internal
    # reference must not turn into a new requirement for the upgraded UI.
    shown = {}
    def check_details(row, item, stage):
        rid = item['id']
        if rid not in retained:
            return
        original = rid not in shown
        if original:
            values = {' '.join(v.split()) for v in retained[rid].values() if isinstance(v, str)}
            shown[rid] = values - {'', rid, str(item['value'])}
        if not shown[rid]:
            return
        try:
            texts = row.evaluate("""(root, ignore) => {
                const texts = [];
                function visit(el) {
                    if (el.matches(ignore) || !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) return '';
                    let text = '';
                    for (const node of el.childNodes) {
                        if (node.nodeType === Node.TEXT_NODE) text += node.data;
                        else if (node.nodeType === Node.ELEMENT_NODE) text += visit(node);
                    }
                    if (text.trim()) texts.push(text);
                    return text;
                }
                visit(root);
                return texts;
            }""", sel['label'] + ',' + sel['amount'] + ',button,select,textarea,input,script,style')
        except Exception:
            check_page(stage)
            raise TrialIssue(stage, 'selectors.rows', 'Check that the visible row details can be read.')
        rendered = displayed_strings(texts)
        if original:
            shown[rid].intersection_update(rendered)
        else:
            if not shown[rid].issubset(rendered):
                trace.setdefault('displayChange', stage)
            trace['displayCompared'] = True

    def snapshot(t, stage, **extra):
        check_page(stage)
        if t.url != URL:
            raise TrialIssue(stage, 'page', 'Keep the test app on its original page.')
        visible, elements = [], []
        for row in t.locator(sel['rows']).all():
            if row.is_visible():
                elements.append(row)
                visible.append(dict(id=element(row, 'label', stage), value=element(row, 'amount', stage)))
        data = unpack(t.evaluate('k=>localStorage.getItem(k)',key), stage, checkpoint=True)
        for row, item in zip(elements, visible):
            check_details(row, item, stage)
        if stage == 'before' and data and not visible:
            raise TrialIssue(stage, 'selectors.rows', 'Check that the original app shows the seeded list and the selector matches its rows.')
        observation = dict(stage=stage, origin=URL, store=key, view=t.evaluate('window.__fgDocument'),
                           visible=visible, stored=data, **extra)
        if sel.get('total'):
            observation['total'] = element(t, 'total', stage)
        trace['events'].append(observation)
        return observation

    def settle(page, stage, initial_ms):
        # An optional persistent indicator distinguishes pending work from
        # a completed save. Do not submit again while waiting for it.
        page.wait_for_timeout(initial_ms)
        check_page(stage)
        if 'busy' not in sel:
            return
        field = 'afterSelectors.busy' if 'busy' in changes else 'selectors.busy'
        marker = page.locator(sel['busy'])
        if marker.count() != 1:
            raise TrialIssue(stage, field, 'Choose one progress element that stays in the document when hidden.')
        try:
            marker.wait_for(state='hidden', timeout=2000)
        except Exception:
            check_page(stage)
            raise TrialIssue(stage, field, 'The app still signals pending work. Check the indicator and save timing before retrying.')
        if marker.count() != 1:
            raise TrialIssue(stage, field, 'Keep the progress element in the document when work finishes.')
        check_page(stage)

    def double_click(page, stage):
        try:
            button = page.locator(sel['add'])
            # Observe presses on this exact control, including its descendants.
            # A disabled control can still receive a pointer without submitting.
            button.evaluate("""target => {
                let hits = 0;
                document.addEventListener('pointerdown', event => {
                    if (event.isTrusted && event.button === 0 && event.composedPath().includes(target)) hits++;
                }, true);
                window.__fgAddPresses = () => hits;
            }""")
            button.dblclick()
            return page.evaluate('window.__fgAddPresses()')
        except Exception:
            check_page(stage)
            raise TrialIssue(stage, 'secondGesture', 'Check that the Add control stays available for both presses.')

    def add(page, item, stage):
        check_page(stage)
        page.bring_to_front()
        element(page, 'id', stage, 'fill', item['id'])
        element(page, 'value', stage, 'fill', input_amount(item['value']))
        proof = {}
        if repeated and stage == 'saveSecond':
            proof['pressesOnAdd'] = double_click(page, stage)
        else:
            element(page, 'add', stage, 'click')
        settle(page, stage, 200)
        return proof

    def remove(page, target):
        page.bring_to_front()
        rows = [row for row in page.locator(sel['rows']).all()
                if row.is_visible() and element(row, 'label', 'saveFirst') == target]
        if len(rows) != 1:
            raise TrialIssue('saveFirst', 'first', 'Select one exact visible seed label in the upgraded list.')
        element(rows[0], 'remove', 'saveFirst', 'click')
        settle(page, 'saveFirst', 200)

    @contextmanager
    def browser(body):
        ctx = driver.chromium.launch_persistent_context(
            user_data_dir=directory, executable_path=driver.chromium.executable_path,
            headless=True, offline=True, accept_downloads=False, service_workers='block',
            args=['--disable-background-networking','--disable-sync'])
        try:
            ctx.set_default_timeout(3000)
            def route(request):
                if request.request.url == URL and request.request.resource_type == 'document':
                    request.fulfill(content_type='text/html; charset=utf-8',body=body)
                else:
                    issues.append('external request')
                    request.abort()
            ctx.route('**/*',route)
            ctx.add_init_script("""if (location.href==="https://continuity.invalid/fixture.html") { window.__fgDocument=crypto.randomUUID();window.__fgWrites=[];
                window.addEventListener('storage',e=>{
                  if(e.storageArea===localStorage && (e.key===%s || e.key===null))
                    window.__fgWrites.push(e.newValue);
                })}""" % json.dumps(key))
            ctx.on('page', lambda pg: pg.on('pageerror', lambda _: issues.append('page error')))
            def open_view(stage):
                page=ctx.new_page()
                page.goto(URL,wait_until='load',timeout=8000)
                settle(page, stage, 120)
                return page
            yield open_view
        finally:
            ctx.close()

    with sync_playwright() as driver, tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        with browser(original) as open_view:
            page=open_view('seed')
            for row in config['seed']:
                add(page,row,'seed')
        with browser(original) as open_view:
            old=snapshot(open_view('before'),'before',cold=True)
            if sorted(old['stored'],key=lambda r:r['id']) != sorted(config['seed'],key=lambda r:r['id']):
                raise TrialIssue('before','seed','Verify that the original app can save and reopen the sample records.')
        # Only switch UI locators. The synthetic records and logical store
        # stay fixed across versions and both upgraded documents.
        changes = config.get('afterSelectors', {})
        sel = {**sel, **changes}
        with browser(revised) as open_view:
            a,b=open_view('openFirst'),open_view('openSecond')
            snapshot(a,'openFirst')
            second=snapshot(b,'openSecond')
            b.evaluate('window.__fgWrites=[]')
            if 'remove' in trace['first']:
                remove(a, trace['first']['remove'])
            else:
                add(a,trace['first'],'saveFirst')
            snapshot(a,'saveFirst',writes=write_observations(b,'saveFirst'))
            a.evaluate('window.__fgWrites=[]')
            proof=add(b,trace['second'],'saveSecond')
            writes=write_observations(a,'saveSecond')
            renewed=b.evaluate('window.__fgDocument')!=second['view']
            if sel.get('warning') and b.locator(sel['warning']).is_visible():
                snapshot(b,'blocked',warningVisible=True,writePrevented=not writes,writes=writes,reloaded=renewed,**proof)
                a.evaluate('window.__fgWrites=[]')
                element(b,'retry','recover','click')
                settle(b, 'recover', 200)
                snapshot(b,'recover',writes=write_observations(a,'recover'))
            else:
                snapshot(b,'saveSecond',writes=writes,reloaded=renewed,**proof)
        with browser(revised) as open_view:
            snapshot(open_view('restart'),'restart',cold=True)
    check_page('restart')
    return trace


if __name__=='__main__':
    try:
        plan = json.load(sys.stdin.buffer)
        result = collect(plan['config'],plan['before'],plan['after'])
        print(json.dumps(result,ensure_ascii=True))
    except TrialIssue as exc:
        print(json.dumps(exc.result))
    except ImportError:
        print('{"error":"dependency"}')
    except Exception:
        print('{"error":"observation"}')
