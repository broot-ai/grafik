# Новое: урезание часов, прошедшие дни, приветствие, аватарки Telegram, калькулятор, календарь сверху
import asyncio, json, urllib.request, datetime, zoneinfo, base64
from playwright.async_api import async_playwright
PORT=8833; U=f'http://localhost:{PORT}'
def call(path, body=None, tok=None):
    req=urllib.request.Request(U+'/api/'+path, data=json.dumps(body).encode() if body is not None else None, method='POST' if body is not None else 'GET')
    req.add_header('content-type','application/json')
    if tok: req.add_header('authorization','Bearer '+tok)
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {'status': e.code, **json.loads(e.read())}
def sql(q): urllib.request.urlopen(urllib.request.Request(U+'/__sql', data=q.encode(), method='POST')).read()
tz=zoneinfo.ZoneInfo('Asia/Yekaterinburg'); today=datetime.datetime.now(tz).date()
d=lambda n: (today+datetime.timedelta(days=n)).isoformat()
NOPUSH="Object.defineProperty(Notification,'permission',{get:()=> 'granted'});PushManager.prototype.getSubscription=async()=>({endpoint:'https://x/y',toJSON(){return{endpoint:'https://x/y',keys:{}}}});"
PHOTO=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==')
async def main():
    boss=call('setup',{'name':'Сайфулла','login':'boss','password':'boss123'})['token']
    call('admin/settings',{'push_required':False},boss)
    mk=lambda n,l,p: (call('admin/users/create',{'name':n,'login':l,'password':'pass1','perms':p},boss), call('login',{'login':l,'password':'pass1'})['token'])[1]
    alima=mk('Алима Ким','alima',['book','cancel'])
    olia=mk('Олиана','olia',['book','cancel'])
    senior=mk('Старшая Вика','vika',['book','cancel','cut','past','see_hours_all'])
    ids={u['name']:u['id'] for u in call('admin/users',None,boss)['users']}
    # данные: вчера Алима 12 ч (опоздала на 3), позавчера Олиана 6 ч, сегодня Сайфулла 10–16 и Олиана 16–22, впереди пара смен
    for s in (1,2): call('admin/assign',{'date':d(-1),'slot_type_id':s,'user_id':ids['Алима Ким']},boss)
    call('admin/assign',{'date':d(-2),'slot_type_id':2,'user_id':ids['Олиана']},boss)
    call('admin/assign',{'date':d(0),'slot_type_id':1,'user_id':ids['Сайфулла']},boss)
    call('admin/assign',{'date':d(0),'slot_type_id':2,'user_id':ids['Олиана']},boss)
    call('admin/assign',{'date':d(-3),'slot_type_id':1,'user_id':ids['Алима Ким']},boss)
    call('admin/assign',{'date':d(-3),'slot_type_id':2,'user_id':ids['Олиана']},boss)
    call('admin/assign',{'date':d(2),'slot_type_id':1,'user_id':ids['Алима Ким']},boss)
    sql(f"UPDATE users SET tg_id = 777 WHERE id = {ids['Олиана']}; UPDATE users SET tg_id = 778 WHERE id = {ids['Сайфулла']};")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        o=dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        async def ctx(tok, clock=None):
            c=await b.new_context(**o); await c.add_init_script(NOPUSH)
            await c.add_init_script(f"sessionStorage.setItem('tok', {json.dumps(tok)});")
            await c.route('**/ava/**', lambda r: r.fulfill(status=200, content_type='image/png', body=PHOTO))
            pg=await c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            if clock: await pg.clock.install(time=clock)
            return pg
        # --- приветствие: утро / день / вечер (часы подменены) ---
        base=datetime.datetime.combine(today, datetime.time(0,0), tz)
        for name,hm,tok in [('morning',(9,5),boss),('day',(14,0),olia),('evening',(21,50),olia)]:
            pg=await ctx(tok, clock=base.replace(hour=hm[0], minute=hm[1]))
            await pg.goto(U); await pg.wait_for_selector('#hello'); await pg.wait_for_timeout(1200)
            print('greet', name, '|', (await pg.inner_text('#hello h1')).replace('\n',' '), '|', (await pg.inner_text('#hello p')).strip(), '| note:', (await pg.locator('.hl-note').all_inner_texts()))
            await pg.screenshot(path=f'shots/g-{name}.png')
            await pg.click('.hl-cont'); await pg.wait_for_selector('#hello', state='detached', timeout=3000)
            await pg.context.close()
        # --- календарь: сверху сетка, статистика внизу; вчерашний день у старшей ---
        pg=await ctx(senior); await pg.goto(U); await pg.wait_for_selector('#grid .dc'); await pg.click('.hl-cont')
        await pg.wait_for_selector('#hello', state='detached'); await pg.wait_for_timeout(300)
        order=await pg.evaluate("[...document.querySelectorAll('#main .view > *')].map(e=>e.id||e.className).filter(Boolean)")
        print('calendar order:', order)
        await pg.screenshot(path='shots/c-top.png')
        await pg.click(f'#grid .dc[data-date="{d(-1)}"]'); await pg.wait_for_timeout(500)
        await pg.click('#day .chk >> nth=0 >> .tm'); await pg.wait_for_selector('#cu-h')
        await pg.click('#cu-q [data-h="3"]'); await pg.click('#cu-r [data-r="Опоздание"]')
        print('cut sheet:', await pg.input_value('#cu-t'), '|', await pg.inner_text('#cu-gl'))
        await pg.screenshot(path='shots/c-cut-sheet.png')
        await pg.click('#cu-go'); await pg.wait_for_timeout(900)
        card=pg.locator('#day .chk >> nth=0')
        print('card after cut:', (await card.inner_text()).replace('\n',' | '))
        await (await pg.query_selector('#day')).screenshot(path='shots/c-cut-day.png')
        # прошедший свободный день — можно поставить
        await pg.click(f'#grid .dc[data-date="{d(-2)}"]'); await pg.wait_for_timeout(400)
        await pg.click('#day .chk >> nth=0 >> .tm'); await pg.wait_for_timeout(200)
        print('past day button:', await pg.inner_text('#day-go'))
        await pg.click('#day-go'); await pg.wait_for_timeout(900)
        print('past booked:', (await pg.inner_text('#day .chk >> nth=0')).replace('\n',' | '))
        await pg.context.close()
        # Олиана видит отметку, но не причину; аватарки на сегодняшнем дне
        pg=await ctx(olia); await pg.goto(U); await pg.wait_for_selector('#grid .dc'); await pg.click('.hl-cont')
        await pg.wait_for_timeout(600)
        print('today avatars with photo:', await pg.locator('#day .av img').count())
        await (await pg.query_selector('#day')).screenshot(path='shots/c-ava.png')
        await pg.click(f'#grid .dc[data-date="{d(-1)}"]'); await pg.wait_for_timeout(400)
        print('colleague sees:', (await pg.inner_text('#day .chk >> nth=0')).replace('\n',' | '))
        await pg.context.close()
        # Алима видит причину
        pg=await ctx(alima); await pg.goto(U+f'/?d={d(-1)}'); await pg.wait_for_selector('#day .chk'); await pg.click('.hl-cont')
        print('alima sees:', (await pg.inner_text('#day .chk >> nth=0')).replace('\n',' | '))
        await pg.context.close()
        # --- калькулятор у руководителя ---
        pg=await ctx(boss); await pg.goto(U+'/?v=calc'); await pg.wait_for_selector('.cch'); await pg.click('.hl-cont'); await pg.wait_for_timeout(400)
        print('tabs:', await pg.locator('#tabs .tab').all_inner_texts())
        print('people:', [x.replace('\n',' ') for x in await pg.locator('.cw-h .grow').all_inner_texts()])
        chips=pg.locator('.cch')
        for i in range(await chips.count()):
            await chips.nth(i).click()
        await pg.wait_for_timeout(200)
        print('expr:', await pg.inner_text('#c-e'), '| live:', await pg.inner_text('#c-l'), '| zp:', await pg.inner_text('#c-s'))
        await pg.click('.ck[data-k="="]')
        print('after =:', await pg.inner_text('#c-h'), await pg.inner_text('#c-e'), '| zp:', await pg.inner_text('#c-s'), '|', await pg.inner_text('#c-f'))
        await pg.screenshot(path='shots/k-top.png')
        await pg.locator('.cxbox').scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
        await pg.screenshot(path='shots/k-keys.png')
        # ручной ввод как на скриншоте: 6+6+12+6
        await pg.click('.ck[data-k="C"]')
        for k in ['6','+','6','+','1','2','+','6']: await pg.click(f'.ck[data-k="{k}"]')
        print('manual:', await pg.inner_text('#c-e'), await pg.inner_text('#c-l'), '| zp:', await pg.inner_text('#c-s'))
        await pg.keyboard.press('Enter')
        print('enter:', await pg.inner_text('#c-e'))
        # снятие смены повторным нажатием
        await pg.click('.ck[data-k="C"]'); await chips.nth(0).click(); await chips.nth(1).click(); await chips.nth(0).click()
        print('toggle:', await pg.inner_text('#c-e'), '| used:', await pg.locator('.cch.used').count())
        await pg.context.close()
        # калькулятор у сотрудника — только свои
        pg=await ctx(alima); await pg.goto(U+'/?v=calc'); await pg.wait_for_selector('.cch'); await pg.click('.hl-cont')
        print('alima calc people:', await pg.locator('.cw').count(), '| chips:', await pg.locator('.cch').all_inner_texts())
        await pg.context.close()
        # компьютер
        c=await b.new_context(viewport={'width':1440,'height':900}, locale='ru-RU', timezone_id='Asia/Yekaterinburg'); await c.add_init_script(NOPUSH)
        await c.add_init_script(f"sessionStorage.setItem('tok', {json.dumps(boss)});"); await c.route('**/ava/**', lambda r: r.fulfill(status=200, content_type='image/png', body=PHOTO))
        pg=await c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U+'/?v=calc'); await pg.wait_for_selector('.cch'); await pg.click('.hl-cont'); await pg.wait_for_timeout(500)
        await pg.locator('.cch').nth(0).click(); await pg.keyboard.type('+5*2'); await pg.wait_for_timeout(200)
        print('desktop keyboard:', await pg.inner_text('#c-e'), await pg.inner_text('#c-l'))
        await pg.screenshot(path='shots/k-desk.png')
        print('JS errors:', errs or 'none'); await b.close()
asyncio.run(main())
