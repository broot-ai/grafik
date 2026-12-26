# Машинки: выбор отдела при входе, шкала часов, выбор времени, руководитель, компьютер
import asyncio, json, urllib.request, datetime, zoneinfo
from playwright.async_api import async_playwright
PORT=8832; U=f'http://localhost:{PORT}'
def call(path, body=None, tok=None):
    req=urllib.request.Request(U+'/api/'+path, data=json.dumps(body).encode() if body is not None else None, method='POST' if body is not None else 'GET')
    req.add_header('content-type','application/json')
    if tok: req.add_header('authorization','Bearer '+tok)
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {'status': e.code, **json.loads(e.read())}
tz=zoneinfo.ZoneInfo('Asia/Yekaterinburg'); today=datetime.datetime.now(tz).date()
d=lambda n: (today+datetime.timedelta(days=n)).isoformat()
NOPUSH="Object.defineProperty(Notification,'permission',{get:()=> 'granted'});PushManager.prototype.getSubscription=async()=>({endpoint:'https://x/y',toJSON(){return{endpoint:'https://x/y',keys:{}}}});"
async def main():
    boss=call('setup',{'name':'Сайфулла','login':'boss','password':'boss123'})['token']
    call('admin/settings',{'push_required':False},boss)
    def mk(n,l,dept,p=['book','cancel']):
        r=call('admin/users/create',{'name':n,'login':l,'password':'pass1','perms':p,'dept':dept},boss); assert 'id' in r, r
        return call('login',{'login':l,'password':'pass1'})['token']
    lena=mk('Лена Орлова','lena','machines'); masha=mk('Маша','masha','machines'); dasha=mk('Даша','dasha','machines')
    vika=mk('Вика','vika','vata'); olya=mk('Оля','olya','both')
    ids={u['name']:u['id'] for u in call('admin/users',None,boss)['users']}
    D=d(1)
    print('seed', call('mbook',{'date':D,'start':'10:00','end':'14:00'},lena).get('ok'), call('mbook',{'date':D,'start':'12:00','end':'18:00'},masha).get('ok'))
    call('mbook',{'date':d(2),'start':'10:00','end':'22:00'},lena)
    call('admin/massign',{'date':d(-1),'start':'10:00','end':'16:00','user_id':ids['Маша']},boss)
    call('admin/assign',{'date':D,'slot_type_id':1,'user_id':ids['Вика']},boss)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        o=dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        async def ctx(tok, url='/', **kw):
            c=await b.new_context(**{**o, **kw}); await c.add_init_script(NOPUSH)
            await c.add_init_script(f"sessionStorage.setItem('tok', {json.dumps(tok)});")
            pg=await c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(U+url); return pg
        # Даша (только Машинки): без выбора отдела, сразу шкала часов
        pg=await ctx(dasha, f'/?d={D}'); await pg.wait_for_selector('#hello'); 
        print('dasha chooser:', await pg.locator('.hl-card').count()); await pg.click('.hl-cont'); await pg.wait_for_selector('.mt-r')
        await pg.wait_for_selector('#hello', state='detached')
        print('dasha title:', await pg.inner_text('#main h1.lt'), '| dept seg:', await pg.locator('#dept-seg').count(), '| bars:', await pg.locator('.mt-bar').count())
        print('rows 12/14:', await pg.inner_text('.mt-r[data-h="12"] .mt-f'), '/', await pg.inner_text('.mt-r[data-h="14"] .mt-f'))
        await pg.click('.mt-r[data-h="12"] .mt-t'); await pg.wait_for_timeout(300)
        print('tap full hour toast:', (await pg.inner_text('#toast')).strip()[:60])
        await pg.click('.mt-r[data-h="14"] .mt-t'); await pg.click('.mt-r[data-h="20"] .mt-t'); await pg.wait_for_timeout(200)
        print('selection:', await pg.inner_text('.mt-sel'), '| btn:', await pg.inner_text('#day-go'))
        await (await pg.query_selector('#day')).screenshot(path='shots/m-select.png')
        await pg.click('#day-go'); await pg.wait_for_timeout(900)
        print('after book bars:', [x.replace('\n',' ') for x in await pg.locator('.mt-bar').all_inner_texts()])
        print('rows 14/19/21:', await pg.inner_text('.mt-r[data-h="14"] .mt-f'), '/', await pg.inner_text('.mt-r[data-h="19"] .mt-f'), '/', await pg.inner_text('.mt-r[data-h="21"] .mt-f'))
        await pg.screenshot(path='shots/m-day.png', full_page=False)
        await (await pg.query_selector('#day')).screenshot(path='shots/m-booked.png')
        await pg.click('#ms-all'); await pg.wait_for_timeout(200)
        print('all-day pick:', await pg.inner_text('.mt-sel'))
        await pg.context.close()
        # Вика (только Вата): старый график, без переключателя
        pg=await ctx(vika); await pg.wait_for_selector('#grid .dc'); await pg.click('.hl-cont')
        print('vika title:', await pg.inner_text('#main h1.lt'), '| seg:', await pg.locator('#dept-seg').count(), '| chk:', await pg.locator('#day .chk').count())
        await pg.context.close()
        # Оля (оба отдела): выбор при входе
        pg=await ctx(olya); await pg.wait_for_selector('.hl-card'); await pg.wait_for_timeout(1300)
        await pg.screenshot(path='shots/m-choose.png')
        await pg.click('.hl-card[data-d="machines"]'); await pg.wait_for_selector('.mt-r'); await pg.wait_for_timeout(500)
        print('olya chose machines:', await pg.inner_text('#main h1.lt'), '| seg on:', await pg.inner_text('#dept-seg button.on'))
        await pg.click('#dept-seg button[data-v="vata"]'); await pg.wait_for_selector('#day .chk'); await pg.wait_for_timeout(300)
        print('olya switched:', await pg.inner_text('#main h1.lt'))
        await pg.reload(); await pg.wait_for_selector('.hl-card')
        print('remembered last:', await pg.get_attribute('.hl-card[data-d="vata"]', 'class'))
        await pg.context.close()
        # Руководитель: выбирает Машинки, назначает, открывает смену
        pg=await ctx(boss, f'/?d={D}'); await pg.wait_for_selector('.hl-card'); await pg.click('.hl-card[data-d="machines"]'); await pg.wait_for_selector('.mt-r'); await pg.wait_for_timeout(400)
        await pg.click('.mt-r[data-h="18"] .mt-t'); await pg.click('.mt-r[data-h="21"] .mt-t'); await pg.wait_for_timeout(200)
        print('boss btn:', await pg.inner_text('#day-go'))
        await pg.click('#day-go'); await pg.wait_for_selector('#sheet-body [data-u]')
        print('assign list:', await pg.locator('#sheet-body [data-u]').all_inner_texts())
        await pg.click(f'#sheet-body [data-u="{ids["Лена Орлова"]}"]'); await pg.wait_for_timeout(900)
        print('bars now:', await pg.locator('.mt-bar').count())
        await pg.locator('.mt-bar').first.click(); await pg.wait_for_selector('#mu-go'); await pg.wait_for_timeout(400)
        print('admin sheet:', (await pg.inner_text('#sheet-body .sh-t')), '| cut btn:', await pg.locator('#cut-open').count())
        await pg.screenshot(path='shots/m-admin.png')
        await pg.select_option('#mu-e', '15'); await pg.click('#mu-go'); await pg.wait_for_timeout(500)
        print('extend into full time:', (await pg.inner_text('#toast')).strip()[-70:])
        await pg.context.close()
        # Руководитель на компьютере
        c=await b.new_context(viewport={'width':1440,'height':900}, locale='ru-RU', timezone_id='Asia/Yekaterinburg'); await c.add_init_script(NOPUSH)
        await c.add_init_script(f"sessionStorage.setItem('tok', {json.dumps(boss)}); localStorage.setItem('dept','machines');")
        pg=await c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U+f'/?d={D}'); await pg.wait_for_selector('.hl-card'); await pg.click('.hl-card[data-d="machines"]'); await pg.wait_for_selector('#cgrid .cp-cell'); await pg.wait_for_timeout(700)
        await pg.screenshot(path='shots/m-desk.png')
        print('desk pane title:', await pg.inner_text('#calpane h1'))
        # команда: отдел у каждого
        await pg.goto(U+'/?v=admin'); await pg.wait_for_selector('#hello'); await pg.click('.hl-card[data-d="machines"]')
        await pg.wait_for_timeout(600)
        await c.close()
        print('JS errors:', errs or 'none'); await b.close()
asyncio.run(main())
