"""One-shot trusted static bundle exercise. No caller code runs in the host process."""
import sys,json,base64,time
from playwright.sync_api import sync_playwright, TimeoutError as WaitError, Error as BrowserError
origin='https://journey.invalid/'
# Check the element in its rendered position. Playwright visibility alone includes opacity zero.
visual="""e=>{
 const r=e.getBoundingClientRect()
 for(let n=e;n;n=n.parentElement){
  const s=getComputedStyle(n)
  if(Number(s.opacity)<.05||s.visibility!=='visible'||s.display==='none'||n.hidden)return 'hidden'
 }
 if(r.width<2||r.height<2||r.right<1||r.bottom<1||r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1)return 'outside_viewport'
 const points=[.2,.5,.8].map(f=>document.elementFromPoint(r.left+f*r.width,r.top+r.height/2))
 return points.every(n=>n===e||e.contains(n))?'ok':'blocked_by_overlay'
}"""
class Block(Exception):pass

def run(plan,assets,branch=None):
 results=[]
 with sync_playwright() as w:
  browser=w.chromium.launch(channel='chrome',headless=True)
  for mode in plan['modes']:
   touch=mode=='touch'
   width=390 if touch else 1366
   cfg=dict(viewport=dict(width=width,height=844 if touch else 900),is_mobile=touch,has_touch=touch,service_workers='block',accept_downloads=False)
   url=origin+plan['entry']
   def route(r):
    req=r.request
    name=req.url[len(origin):] if req.url.startswith(origin) else ''
    if req.method!='GET' or name not in assets:
     r.abort();return
    mime,data=assets[name]
    r.fulfill(body=data,content_type=mime,headers={'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'",'Cache-Control':'no-store'})
   def fresh(state=None):
    context=browser.new_context(**cfg,storage_state=state)
    context.route('**/*',route)
    context.route_web_socket('**/*',lambda ws:ws.close())
    pg=context.new_page()
    pg.set_default_timeout(plan['timeoutMs'])
    pg.goto(url,wait_until='load',timeout=6000)
    return context,pg
   ctx=None
   index=0
   reason='passed'
   def scroll_vertical(el):
    el.evaluate("e=>{const r=e.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})}")
   def check(el):
    if el.count()!=1:raise Block('missing_or_ambiguous')
    if page.evaluate("window.scrollX>1"):raise Block('horizontal_scroll')
    state=el.evaluate(visual)
    if state!='ok':raise Block(state)
   try:
    ctx,page=fresh()
    trace={}
    steps=list(plan['steps'])
    for index,step in enumerate(steps,1):
     op=step['do']
     if mode not in step.get('only',plan['modes']):continue
     if op=='reopen':
      saved=ctx.storage_state()
      ctx.close()
      ctx,page=fresh(saved)
      continue
     if op=='reload':
      page.reload(wait_until='load',timeout=6000)
      continue
     if branch and index in (8,27):
      # Rank the two just-verified titles by document coordinates, independent of scroll.
      def position(n):
       title=page.get_by_text(steps[n-1]['text'],exact=True)
       if title.count()!=1 or not title.is_visible():raise Block('unverified_order')
       return title.evaluate("e=>{const r=e.getBoundingClientRect();return [r.top+scrollY,r.left+scrollX]}")
      a,b=position(index-2),position(index-1)
      if a==b:raise Block('ambiguous_order')
      if index==8:
       first=int(b>a)
       trace['firstRow']=first
      else:
       reverse=int(a>b)==first
       if reverse:steps[26:28]=branch['alternative']
       trace.update(secondRow=1-first,reversed=reverse)
       step=steps[26]
     host=page
     if 'within' in step:
      region=step['within']
      host=page.get_by_role(region['role'],name=region.get('name'),exact=True)
      host.first.wait_for(state='visible')
      if host.count()!=1:raise Block('ambiguous_region')
     if op=='see':
      el=host.get_by_text(step['text'],exact=True)
      el.first.wait_for(state='visible')
      if el.count()!=1:raise Block('missing_or_ambiguous')
      scroll_vertical(el)
      check(el)
      page.wait_for_timeout(plan['settleMs'])
      check(el)
      continue
     el=host.get_by_role(step['role'],name=step['name'],exact=True)
     el.first.wait_for(state='visible')
     if el.count()!=1:raise Block('missing_or_ambiguous')
     page.wait_for_timeout(plan['reactionMs'])
     if el.count()!=1 or not el.is_visible():raise Block('control_disappeared')
     if not el.is_enabled():raise Block('disabled')
     if mode=='keyboard':
      for _ in range(61):
       if el.evaluate("e=>e===document.activeElement"):break
       page.keyboard.press('Tab')
      else:raise Block('keyboard_unreachable')
      check(el)
      if op=='activate':page.keyboard.press('Space' if step['role']=='checkbox' else 'Enter')
     else:
      scroll_vertical(el)
      check(el)
      if touch:el.tap()
      else:el.click()
     if op=='type':
      if not el.evaluate("e=>e===document.activeElement"):raise Block('field_not_focused')
      page.keyboard.press('Control+a')
      page.keyboard.insert_text(step['value'])
      if el.input_value()!=step['value']:raise Block('input_changed')
    if len(ctx.pages)!=1:raise Block('unexpected_window')
   except Block as e:reason=str(e)
   except WaitError:reason='not_reached_in_time'
   except BrowserError:reason='browser_unverified'
   finally:
    if ctx:ctx.close()
   results.append(dict(mode=mode,step=index,status=reason,**({"selection":trace} if branch else {})))
  browser.close()
 return results

if __name__=='__main__':
 job=json.loads(sys.stdin.buffer.read().decode('utf-8'))
 assets={k:(m,base64.b64decode(b)) for k,(m,b) in job['assets'].items()}
 print(json.dumps(run(job['plan'],assets,job.get('branch'))))
