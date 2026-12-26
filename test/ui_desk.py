import asyncio, json, urllib.request
from playwright.async_api import async_playwright
PORT=8799; U=f'http://localhost:{PORT}'
def call(path, body=None, tok=None):
    req=urllib.request.Request(U+'/api/'+path, data=json.dumps(body).encode() if body is not None else None, method='POST' if body is not None else 'GET')
    req.add_header('content-type','application/json')
    if tok: req.add_header('authorization','Bearer '+tok)
    return json.loads(urllib.request.urlopen(req).read())
async def main():
    boss=call('setup',{'name':'Сайфулла','login':'boss','password':'boss123'})['token']
    ids={}
    for n in ['Алима Ким','Настя','Олег']:
        ids[n]=call('admin/users/create',{'name':n,'perms':['book','cancel','report_vata','report_machines','open_dept']},boss)['id']
    call('admin/settings',{'lock_past':False},boss)
    plan=[('2026-11-01',1,'Алима Ким'),('2026-11-01',2,'Алима Ким'),('2026-11-02',1,'Настя'),('2026-11-02',2,'Олег'),('2026-11-04',1,'Олег'),('2026-11-04',2,'Олег'),('2026-11-05',1,'Настя'),('2026-11-07',2,'Алима Ким'),('2026-11-10',1,'Настя'),('2026-11-10',2,'Алима Ким'),('2026-11-12',1,'Олег')]
    for d,s,n in plan: call('admin/assign',{'date':d,'slot_type_id':s,'user_id':ids[n]},boss)
    call('admin/settings',{'lock_past':True},boss)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        W=await b.new_context(viewport={'width':1440,'height':900}, locale='ru-RU', timezone_id='Asia/Yekaterinburg'); w=await W.new_page(); w.on('pageerror', lambda e: errs.append(str(e)))
        await w.goto(U); await w.fill('input[name=login]','boss'); await w.fill('input[name=password]','boss123'); await w.click('.btn')
        await w.wait_for_selector('#cgrid .cp-cell'); await w.wait_for_timeout(600)
        print('desktop: pane cells', await w.locator('#cgrid .cp-cell[data-date]').count(), '| tabbar visible', await w.is_visible('.tabbar'), '| side nav visible', await w.is_visible('#snav'))
        await w.screenshot(path='shots/d1-desktop.png')
        # нажать свободное время в календаре справа
        await w.click('.cp-cell[data-date="2026-11-06"] .cg.free >> nth=0'); await w.wait_for_timeout(300)
        await w.click('.cp-cell[data-date="2026-11-06"] .cg.free >> nth=1'); await w.wait_for_timeout(400)
        print('left button:', await w.inner_text('#day-go'))
        await w.screenshot(path='shots/d2-picked.png')
        await w.click('#day-go'); await w.wait_for_selector('#sheet-body [data-u]'); await w.wait_for_timeout(400)
        await w.click('#sheet-body [data-u]:has-text("Настя")'); await w.wait_for_timeout(900)
        print('pane Nov6 after assign:', (await w.inner_text('.cp-cell[data-date="2026-11-06"]')).replace('\n',' '))
        # раздел управления слева, календарь остаётся
        await w.click('#snav .tab[data-v=admin]'); await w.wait_for_selector('[data-p]'); await w.wait_for_timeout(300)
        print('admin left + pane still:', await w.locator('#cgrid .cp-cell[data-date]').count())
        await w.click('[data-p=users]'); await w.wait_for_timeout(700); await w.screenshot(path='shots/d3-admin-users.png')
        await w.click('.cp-cell[data-date="2026-11-10"]'); await w.wait_for_selector('#day .chk'); await w.wait_for_timeout(500)
        print('click day in pane -> left shows:', (await w.inner_text('#day .day-h')).replace('\n',' '))
        await w.click('#day .chk.taken .pn >> nth=0'); await w.wait_for_selector('.ph h2'); await w.wait_for_timeout(600)
        await w.screenshot(path='shots/d4-profile.png')
        # переход на телефонную ширину и обратно
        await w.set_viewport_size({'width':390,'height':844}); await w.wait_for_timeout(700)
        print('mobile now: tabbar', await w.is_visible('.tabbar'), '| pane', await w.is_visible('#calpane'))
        await w.set_viewport_size({'width':1280,'height':800}); await w.wait_for_timeout(700)
        print('desktop again: pane', await w.is_visible('#calpane'))
        await w.screenshot(path='shots/d5-1280.png')
        D=await b.new_context(viewport={'width':1440,'height':900}, color_scheme='dark', locale='ru-RU', timezone_id='Asia/Yekaterinburg'); dk=await D.new_page(); dk.on('pageerror', lambda e: errs.append('dark '+str(e)))
        await dk.goto(U); await dk.fill('input[name=login]','boss'); await dk.fill('input[name=password]','boss123'); await dk.click('.btn'); await dk.wait_for_selector('#cgrid .cp-cell'); await dk.wait_for_timeout(600)
        await dk.click('.cp-cell[data-date="2026-11-04"]'); await dk.wait_for_timeout(500)
        await dk.screenshot(path='shots/d6-dark.png')
        print('JS errors:', errs or 'none'); await b.close()
asyncio.run(main())
