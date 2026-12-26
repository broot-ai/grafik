# iOS-скругления, плавающее меню, заставка, «кто сегодня на смене», чек из галереи, закреплённая отправка, скачивание
import asyncio, json, urllib.request, datetime, zoneinfo, base64, os
from playwright.async_api import async_playwright
PORT=int(os.environ.get('PORT','8820')); U=f'http://localhost:{PORT}'
def call(path, body=None, tok=None):
    req=urllib.request.Request(U+'/api/'+path, data=json.dumps(body).encode() if body is not None else None, method='POST' if body is not None else 'GET')
    req.add_header('content-type','application/json')
    if tok: req.add_header('authorization','Bearer '+tok)
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {'status': e.code, **json.loads(e.read())}
tz=zoneinfo.ZoneInfo('Asia/Yekaterinburg'); today=datetime.datetime.now(tz).date().isoformat()
NOPUSH="Object.defineProperty(Notification,'permission',{get:()=> 'granted'});PushManager.prototype.getSubscription=async()=>({endpoint:'https://x/y',toJSON(){return{endpoint:'https://x/y',keys:{}}}});"
JPG=base64.b64decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=')
async def main():
    boss=call('setup',{'name':'Сайфулла','login':'boss','password':'boss123'})['token']
    call('admin/settings',{'push_required':False},boss)
    def mk(n,l,dept,p):
        call('admin/users/create',{'name':n,'login':l,'password':'pass1','perms':p,'dept':dept},boss)
        return call('login',{'login':l,'password':'pass1'})['token']
    alima=mk('Алима Ким','alima','vata',['book','cancel','report_vata','open_dept'])
    lena=mk('Лена Орлова','lena','machines',['book','cancel','report_machines'])
    masha=mk('Маша','masha','machines',['book','cancel'])
    ids={u['name']:u['id'] for u in call('admin/users',None,boss)['users']}
    for s in (1,2): call('admin/assign',{'date':today,'slot_type_id':s,'user_id':ids['Алима Ким']},boss)
    call('mbook',{'date':today,'start':'10:00','end':'16:00'},lena); call('mbook',{'date':today,'start':'14:00','end':'22:00'},masha)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        o=dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        async def ctx(tok, url='/', extra='', slow=False):
            c=await b.new_context(**o); await c.add_init_script(NOPUSH+extra)
            await c.add_init_script(f"sessionStorage.setItem('tok', {json.dumps(tok)});")
            if slow:
                async def delay(r): await asyncio.sleep(2.5); await r.continue_()
                await c.route('**/api/state', delay)
            pg=await c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(U+url); return pg
        # 1) заставка пока грузится
        pg=await ctx(alima, slow=True); await pg.wait_for_selector('#boot .logo'); await pg.wait_for_timeout(700)
        await pg.screenshot(path='shots/v2-boot.png')
        # 2) главный экран: кто сегодня на смене (Алима — только Вата)
        await pg.wait_for_selector('.hl-card'); await pg.wait_for_timeout(1400)
        print('alima cards:', [x.replace('\n',' | ') for x in await pg.locator('.hl-card').all_inner_texts()])
        print('boot removed:', await pg.locator('#boot').count())
        await pg.screenshot(path='shots/v2-hello.png')
        await pg.click('.hl-card.off'); await pg.wait_for_timeout(300); print('locked toast:', (await pg.inner_text('#toast')).strip()[:50])
        await pg.click('.hl-card[data-d="vata"]'); await pg.wait_for_selector('#hello', state='detached'); await pg.wait_for_selector('#day .chk')
        await pg.wait_for_timeout(500); await pg.screenshot(path='shots/v2-cal.png')
        tb=await pg.locator('.tabbar').bounding_box(); print('tabbar floating: left', tb['x'], 'bottom gap', 844-(tb['y']+tb['height']), 'radius', await pg.evaluate("getComputedStyle(document.querySelector('.tabbar')).borderRadius"))
        print('corner-shape group:', await pg.evaluate("getComputedStyle(document.querySelector('.calc')).cornerShape || 'n/a'"))
        # 3) отчёт: две кнопки чека и закреплённая отправка
        await pg.click('#tabs .tab[data-v=rep]'); await pg.wait_for_selector('#rep-send'); await pg.wait_for_timeout(500)
        print('photo buttons:', await pg.locator('#rep-form .group:last-of-type label').all_inner_texts())
        bb=await pg.locator('#rep-send').bounding_box(); tb=await pg.locator('.tabbar').bounding_box()
        print('send visible at top: btn bottom', round(bb['y']+bb['height']), '< tabbar top', round(tb['y']), '| in viewport:', bb['y']>0 and bb['y']+bb['height']<tb['y'])
        await pg.screenshot(path='shots/v2-report.png')
        await pg.set_input_files('#pgal', files=[{'name':'check.jpg','mimeType':'image/jpeg','buffer':JPG}]); await pg.wait_for_timeout(600)
        print('after gallery:', await pg.inner_text('#glabel'), '| preview:', await pg.locator('#pprev:not(.hidden)').count())
        await pg.mouse.wheel(0, 600); await pg.wait_for_timeout(400)
        bb=await pg.locator('#rep-send').bounding_box(); print('after scroll btn y:', round(bb['y']), 'still above tabbar:', bb['y']+bb['height']<tb['y'])
        await pg.screenshot(path='shots/v2-report2.png')
        await pg.context.close()
        # 4) руководитель: оба отдела, открыть Машинки с главного экрана
        pg=await ctx(boss); await pg.wait_for_selector('.hl-card'); await pg.wait_for_timeout(1300)
        print('boss cards:', [x.split('\n')[0] for x in await pg.locator('.hl-card').all_inner_texts()], '| continue:', await pg.inner_text('.hl-cont'))
        await pg.screenshot(path='shots/v2-hello-boss.png')
        await pg.click('.hl-card[data-d="machines"]'); await pg.wait_for_selector('.mt-r'); await pg.wait_for_timeout(400)
        print('opened:', await pg.inner_text('#main h1.lt'))
        # 5) скачивание на телефоне: «Поделиться» с файлом
        await pg.evaluate("() => { window.__shared=null; navigator.canShare=()=>true; navigator.share=async(d)=>{window.__shared={n:d.files[0].name,s:d.files[0].size,t:d.files[0].type}}; }")
        await pg.evaluate("() => { exportXlsx(document.createElement('button')); }"); await pg.wait_for_timeout(2500)
        print('phone share:', await pg.evaluate("window.__shared"))
        # 6) без «Поделиться» — ссылка с сервера
        await pg.evaluate("() => { navigator.canShare=()=>false; }")
        await pg.evaluate("() => { setDept('vata'); }"); await pg.wait_for_selector('#day .chk'); await pg.wait_for_timeout(300)
        async with pg.expect_response(lambda r: '/x/' in r.url, timeout=15000) as rr:
            await pg.evaluate("() => { exportXlsx(document.createElement('button')); }")
        r=await rr.value; body=urllib.request.urlopen(r.url).read(); open('shots/test-link.xlsx','wb').write(body)
        print('link download:', r.status, r.headers.get('content-disposition'), len(body))
        await pg.context.close()
        # 7) компьютер — обычное скачивание
        c=await b.new_context(viewport={'width':1440,'height':900}, locale='ru-RU', timezone_id='Asia/Yekaterinburg', accept_downloads=True); await c.add_init_script(NOPUSH)
        await c.add_init_script(f"sessionStorage.setItem('tok', {json.dumps(alima)});")
        pg=await c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await pg.wait_for_selector('.hl-card'); await pg.click('.hl-cont'); await pg.wait_for_selector('#cgrid')
        async with pg.expect_download(timeout=15000) as dl:
            await pg.click('#calpane .btn.tint')
        d=await dl.value; await d.save_as('shots/test-desk.xlsx'); print('desktop download:', d.suggested_filename)
        await pg.goto(U+'/?v=rep'); await pg.wait_for_selector('.hl-cont'); await pg.click('.hl-cont'); await pg.wait_for_selector('#rep-send')
        await pg.wait_for_timeout(800); await pg.screenshot(path='shots/v2-desk.png')
        bb=await pg.locator('#rep-send').bounding_box(); print('desktop send btn y:', round(bb['y']), 'h', round(bb['height']))
        await c.close()
        print('JS errors:', errs or 'none'); await b.close()
asyncio.run(main())
