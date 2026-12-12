"""Optional local gallery and enquiry observer. Only the CLI supplies plans. Never execute project scripts."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path
from urllib.parse import urlsplit


def digest(data):
    return hashlib.sha256(data).hexdigest()


def package_matches(package, downloaded):
    if not package:
        return None
    base = Path(package["installed"]).resolve(strict=True)
    archive = Path(package["zip"])
    if archive.stat().st_size > 250_000_000:
        raise ValueError("archive too large")
    if digest(archive.read_bytes()) != package["sha256"]:
        return False
    with zipfile.ZipFile(archive) as z:
        files = [i for i in z.infolist() if not i.is_dir()]
        if not files or len(files) > 10000 or sum(i.file_size for i in files) > 500_000_000:
            return False
        matched = {}
        for info in files:
            name = info.filename
            if "\\" in name or ":" in name or any(p in ("", ".", "..") for p in name.split("/")):
                return False
            target = (base / name).resolve()
            if not target.is_relative_to(base) or not target.is_file() or name in matched:
                return False
            if target.stat().st_size != info.file_size:
                return False
            matched[name] = digest(z.read(info))
            if matched[name] != digest(target.read_bytes()):
                return False
        return bool(downloaded) and downloaded.issubset(set(matched.values()))


# Read the rendered order, including unnamed siblings. Never return page text to a hook.
MEASURE = r"""s => {
 const visible=e=>{
   const box=e.getBoundingClientRect();
   return box.width>0 && box.height>0 && e.checkVisibility({opacityProperty:true,visibilityProperty:true});
 };
 const roots=document.querySelectorAll(s.root);
 if(roots.length!==1) throw Error('root');
 const blocks=[...roots[0].children].filter(visible).sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);
 const order=blocks.map(e=>e.matches(s.gallery)?'gallery':e.matches(s.anchor)?'anchor':'other');
 const galleries=blocks.filter(e=>e.matches(s.gallery));
 const photos=galleries.flatMap(g=>[...g.querySelectorAll(s.images)]).filter(visible);
 const groups=photos.map(i=>i.closest(s.group));
 return {order,groups:groups.includes(null)?0:new Set(groups).size,
   sources:photos.map(i=>i.complete&&i.naturalWidth?i.currentSrc:null)};
}"""


def working(page, selectors):
    from playwright.sync_api import TimeoutError as PlaywrightTimeout
    if not selectors.get("controls"):
        return None
    root = page.locator("css=" + selectors["root"])
    gallery = root.locator("css=:scope > :is(" + selectors["gallery"] + "):visible")
    buttons = gallery.locator("css=" + selectors["controls"])
    output = gallery.locator("css=" + selectors["output"])
    count = buttons.count()
    if count > 12 or not count or output.count() != 1:
        return 0
    active = buttons.evaluate_all("els=>els.findIndex(b=>b.getAttribute('aria-pressed')==='true')")
    order = sorted(range(count), key=lambda i: i == active)
    labels = set()
    for index in order:
        btn = buttons.nth(index)
        if not btn.evaluate("b=>b.tagName==='BUTTON' && b.type==='button'") or not btn.is_enabled() or not btn.is_visible():
            continue
        before = output.inner_text().strip()
        try:
            btn.click(timeout=1100)
            page.wait_for_function("""([b,o,t])=>b.getAttribute('aria-pressed')==='true' &&
                o.innerText.trim() && o.innerText.trim()!==t""",
                arg=[btn.element_handle(), output.element_handle(), before], timeout=800)
            if output.is_visible():
                labels.add(output.inner_text().strip())
        except PlaywrightTimeout:
            continue
    return len(labels)


# Derive stable identifiers for one conventional semantic gallery. A candidate
# must be unique. Do not guess positions or persist text from the page.
DISCOVER = r"""() => {
 const one=xs=>xs.length===1?xs[0]:null;
 const key=e=>{
   if (!e) return null;
   const safe=s=>/^[A-Za-z][A-Za-z0-9_-]{0,70}$/.test(s);
   const options=[...(safe(e.id)?['#'+e.id]:[]),...[...e.classList].filter(safe).map(c=>'.'+c),e.tagName.toLowerCase()];
   return options.find(k=>document.querySelectorAll(k).length===1);
 };
 const hint=(node,rx)=>rx.test([node.id,...node.classList].join(' '));
 const hero=one([...document.querySelectorAll('section,header,div,article')].filter(e=>
   hint(e,/(^|[-_ ])hero($|[-_ ])/i) && e.querySelector('h1')));
 if(!hero) throw Error('ambiguous hero');
 const gallery=one([...hero.parentElement.children].filter(e=>e!==hero &&
   hint(e,/(gallery|installations?|photographs?|photo-grid)/i) && e.querySelectorAll('img').length>1));
 if(!gallery) throw Error('ambiguous gallery');
 const photos=[...gallery.querySelectorAll('img')];
 let group=photos[0].parentElement;
 while(group && !photos.every(p=>group.contains(p))) group=group.parentElement;
 const selectors={root:key(hero.parentElement),anchor:key(hero),gallery:key(gallery),group:key(group),images:'img'};
 if(Object.keys(selectors).length!==5 || Object.values(selectors).some(k=>!k)) throw Error('unstable selectors');
 const buttons=[...gallery.querySelectorAll('button[type="button"][aria-controls][aria-pressed]')];
 if(buttons.length && buttons.length<=12){
   const target=document.getElementById(buttons[0].getAttribute('aria-controls'));
   if(target && key(target) && gallery.contains(target) && buttons.every(b=>b.getAttribute('aria-controls')===target.id)){
     selectors.controls='button[type="button"][aria-controls][aria-pressed]';
     selectors.output=key(target);
   }
 }
 const paths=[...hero.querySelectorAll('nav a[href]')].filter(a=>a.origin===location.origin &&
    !a.search && !a.hash && /^\/[a-z0-9/_-]+$/i.test(a.pathname)).map(a=>a.pathname);
 return {selectors,paths:[...new Set(paths)]};
}"""


def simulate_form(page, plan):
    """Measure the successful form controls only. Do not submit or read unrelated fields."""
    from playwright.sync_api import TimeoutError as BrowserTimeout
    result = {"simulated": True}
    search = page.locator("css=" + plan["search"])
    if search.count() != 1 or not search.evaluate("e=>e instanceof HTMLInputElement && ['text','search'].includes(e.type)"):
        return result
    if not search.is_visible() or not search.is_editable():
        return result
    search.fill(plan["query"])
    result["fromNeed"] = search.input_value() == plan["query"]
    choice = page.locator("css=" + plan["choice"])
    try:
        choice.wait_for(state="visible", timeout=1800)
    except BrowserTimeout:
        # A timeout could be a slow render, not proof of an empty catalogue.
        return result
    if not choice.evaluate("e=>e instanceof HTMLInputElement && e.type==='radio'"):
        return result
    result["matched"] = choice.input_value() == plan["fields"]["product"]["value"]
    if not result["matched"]:
        return result
    if not choice.is_enabled():
        result["selected"] = False
        return result
    if choice.is_checked():
        # A preselected option cannot demonstrate a change in the form.
        return result
    choice.check(timeout=1600)
    result["selected"] = choice.is_checked()
    form = page.locator("css=" + plan["form"])
    if form.count() != 1 or not form.evaluate("e=>e instanceof HTMLFormElement"):
        return result
    result["carried"] = form.evaluate("""(form,fields)=>{
        const data=new FormData(form);
        return Object.fromEntries(Object.entries(fields).map(([key,{name,value}])=>{
            const values=data.getAll(name);
            return [key,values.length===1 && values[0]===value];
        }));
    }""", plan["fields"])
    return result


def inspect(plan):
    from playwright.sync_api import sync_playwright
    url = plan["url"]
    site = urlsplit(url)
    if site.scheme != "http" or site.hostname != "127.0.0.1" or not site.port or site.username or site.password:
        raise ValueError("local only")
    def route(request):
        target = urlsplit(request.request.url)
        if (target.scheme, target.netloc) != (site.scheme, site.netloc) or request.request.method not in ("GET", "HEAD"):
            return request.abort()
        request.continue_()
    selectors = plan["selectors"]
    rows = []
    downloaded = set()
    with sync_playwright() as api:
        browser = api.chromium.launch(channel="chrome", headless=True)
        try:
            for surface, width in plan["widths"].items():
                page = browser.new_page(viewport={"width": width, "height": 900},
                    service_workers="block", accept_downloads=False, reduced_motion="reduce")
                page.set_default_timeout(3500)
                page.context.route("**/*", route)
                page.context.route_web_socket("**/*", lambda ws: ws.close())
                images = {}
                resources = {}
                def on_response(resp):
                    if resp.request.resource_type == "image" and resp.ok:
                        images[resp.url] = resp
                    elif plan.get("track") and resp.ok and resp.request.resource_type in ("script", "stylesheet"):
                        key = digest(urlsplit(resp.url).path.encode())
                        resources[key] = resp
                page.on("response", on_response)
                response = page.goto(url, wait_until="load", timeout=7000)
                if not response or not response.ok or page.url != url:
                    raise ValueError("unexpected page")
                info = page.evaluate(DISCOVER) if plan.get("discover") else None
                if info:
                    selectors = info["selectors"]
                routes = page.evaluate("""paths => {
                    const links = [...document.links].filter(a => {
                      const b=a.getBoundingClientRect();
                      return a.origin===location.origin && (a.innerText.trim() || a.getAttribute('aria-label')?.trim()) &&
                        b.width>0 && b.height>0 && b.top>=-1 && b.bottom<=innerHeight+1 && b.left>=-1 && b.right<=innerWidth+1 &&
                        a.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
                        a.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
                    });
                    return paths.filter(path=>links.some(a=>a.pathname===path));
                }""", info["paths"] if info else plan["routes"])
                if selectors:
                    page.evaluate("s=>document.querySelector(s)?.scrollIntoView()", selectors["gallery"])
                    page.wait_for_timeout(250)
                    data = page.evaluate(MEASURE, selectors)
                    ids = []
                    for src in data["sources"]:
                        if src not in images:
                            ids = None
                            break
                        ids.append(digest(images[src].body()))
                    downloaded.update(ids or [])
                    rows.append(dict(surface=surface, width=width, visibleRoutes=routes, source="local Chrome render", visibleOrder=data["order"],
                        gallery=dict(items=ids, groups=data["groups"], workingControls=working(page, selectors))))
                else:
                    rows.append(dict(surface=surface, width=width, visibleRoutes=routes, source="local Chrome render"))
                if plan.get("journey"):
                    rows[-1]["journey"] = simulate_form(page, plan["journey"])
                    if page.url != url:
                        raise ValueError("unexpected navigation")
                if info:
                    rows[-1]["selectors"] = selectors
                if plan.get("track"):
                    if len(resources) > 100:
                        raise ValueError("too many dependencies")
                    rows[-1]["assets"] = {k:digest(r.body()) for k,r in resources.items()}
                page.close()
        finally:
            browser.close()
    matched = package_matches(plan.get("package"), downloaded)
    for row in rows:
        row["packageVerified"] = matched
    return rows


if __name__ == "__main__":
    try:
        print(json.dumps(inspect(json.load(sys.stdin))))
    except ImportError:
        print(json.dumps({"error": "dependency"}))
    except Exception:
        print(json.dumps({"error": "inspection"}))
