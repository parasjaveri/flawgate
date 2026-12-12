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


# Measure the exposed part of each rendered image, including clipping ancestors.
# Only the selected gallery receives touch events. Never click a link or set scrollLeft.
FRAME = r"""s => {
 const root=document.querySelector(s.root);
 const galleries=[...root.children].filter(g=>g.matches(s.gallery)&&g.checkVisibility({opacityProperty:true,visibilityProperty:true}));
 if(galleries.length!==1)return null;
 const g=galleries[0];
 const all=[...g.querySelectorAll(s.images)].filter(i=>i.checkVisibility({opacityProperty:true,visibilityProperty:true}));
 const photos=[];
 let partial=false;
 for(const img of all){
   const r=img.getBoundingClientRect();
   if(!r.width||!r.height)continue;
   let l=Math.max(0,r.left),t=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);
   for(let p=img.parentElement;p;p=p.parentElement){
     const cs=getComputedStyle(p),b=p.getBoundingClientRect();
     if(cs.overflowX!=='visible'){l=Math.max(l,b.left);right=Math.min(right,b.right)}
     if(cs.overflowY!=='visible'){t=Math.max(t,b.top);bottom=Math.min(bottom,b.bottom)}
   }
   if(right-l<=2||bottom-t<=2)continue;
   const x=r.left+r.width/2, y=r.top+r.height/2;
   if(right-l<r.width-2||bottom-t<r.height-2||r.width<24||r.height<24 ||
      ![.18,.5,.82].every(k=>document.elementFromPoint(r.left+k*r.width,y)===img)){
     partial=true;continue;
   }
   photos.push({src:img.complete && img.naturalWidth?img.currentSrc:null,
      left:Math.round(r.left),right:Math.round(r.right),y:Math.round(y),width:Math.round(r.width)});
 }
 return {photos,partial,count:all.length};
}"""


def observe_layout(page, selectors, images, touch):
    from playwright.sync_api import Error as BrowserError
    def frame():
        previous = None
        for _ in range(14):
            current = page.evaluate(FRAME, selectors)
            if current and current == previous and all(p["src"] for p in current["photos"]):
                return current
            previous = current
            page.wait_for_timeout(55)
        return None

    page.evaluate("""s=>{
        const group=document.querySelector(s.gallery)?.querySelector(s.images)?.closest(s.group);
        group?.scrollIntoView({block:'center', inline:'nearest',behavior:'instant'});
    }""", selectors)
    start = frame()
    if not start:
        return {}
    n = start["count"]
    if not touch:
        photos = sorted(start["photos"], key=lambda p: p["left"])
        single = len(photos) == n and n > 1 and not start["partial"] and all(
            a["right"] <= b["left"] + 1 and abs(b["y"] - photos[0]["y"]) <= 4
            for a, b in zip(photos, photos[1:]))
        return {"singleRow": single}
    if not 2 <= n <= 12:
        return {}
    cdp = page.context.new_cdp_session(page)
    result = {"forward": [], "backward": []}
    state = start
    url = page.url
    try:
        for direction, key in [(-1, "forward"), (1, "backward")]:
            for index in range(n):
                if not state or page.url != url:
                    return {}
                if state["partial"] or len(state["photos"]) != 1:
                    return {"swipe": result}
                photo = state["photos"][0]
                response = images.get(photo["src"])
                if not response:
                    return {}
                identity = digest(response.body())
                if identity in result[key]:
                    return {"swipe": result}
                result[key].append(identity)
                if index == n-1:
                    break
                x = photo["left"] + photo["width"] * (0.8 if direction < 0 else 0.2)
                for step in range(13):
                    point = {"x": x + direction * photo["width"] * 0.6 * step / 12, "y": photo["y"]}
                    cdp.send("Input.dispatchTouchEvent", {
                        "type": "touchMove" if step else "touchStart", "touchPoints": [point]})
                    page.wait_for_timeout(15)
                # Release after a short pause to avoid flinging past a snap point.
                page.wait_for_timeout(75)
                cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                page.wait_for_timeout(230)
                state = frame()
    except BrowserError:
        return {}
    finally:
        cdp.detach()
    return {"swipe": result}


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
                touch = surface == "mobile" and plan.get("mobileSwipe", False)
                page = browser.new_page(has_touch=touch, is_mobile=touch, viewport={"width": width, "height": 900},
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
                    layout = {}
                    if touch or (surface == "desktop" and plan.get("desktopRow")):
                        layout = observe_layout(page, selectors, images, touch)
                        if page.url != url:
                            raise ValueError("unexpected navigation")
                    data = page.evaluate(MEASURE, selectors)
                    ids = []
                    for src in data["sources"]:
                        if src not in images:
                            ids = None
                            break
                        ids.append(digest(images[src].body()))
                    downloaded.update(ids or [])
                    rows.append(dict(surface=surface, width=width, visibleRoutes=routes, source="local Chrome render", visibleOrder=data["order"],
                        gallery=dict(items=ids, groups=data["groups"], workingControls=working(page, selectors), **layout)))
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
