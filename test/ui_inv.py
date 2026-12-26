import asyncio, hmac, hashlib, json, time, urllib.parse, urllib.request
from playwright.async_api import async_playwright
PORT=8801; U=f'http://localhost:{PORT}'
TOKEN='123456789:AAtestTokenForBotTests_abcdefghijklmn'
def call(path, body=None, tok=None):
    req=urllib.request.Request(U+'/api/'+path, data=json.dumps(body).encode() if body is not None else None, method='POST' if body is not None else 'GET')
    req.add_header('content-type','application/json')
    if tok: req.add_header('authorization','Bearer '+tok)
    return json.loads(urllib.request.urlopen(req).read())
def sign(uid, extra={}):
    p={'auth_date':str(int(time.time())),'user':json.dumps({'id':uid,'first_name':'Хозяин','username':'boss_tg'},ensure_ascii=False),**extra}
    dcs='\n'.join(f'{k}={p[k]}' for k in sorted(p))
    key=hmac.new(b'WebAppData', TOKEN.encode(), hashlib.sha256).digest()
    p['hash']=hmac.new(key, dcs.encode(), hashlib.sha256).hexdigest()
    return urllib.parse.urlencode(p)
async def main():
    boss=call('setup',{'name':'Сайфулла','login':'boss','password':'boss123'})['token']
    call('admin/settings',{'tg_token':TOKEN},boss); call('admin/bot/setup',{},boss)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        o=dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        # 1. владелец открывает Mini App из Telegram
        O=await b.new_context(**o); ow=await O.new_page(); ow.on('pageerror', lambda e: errs.append('owner '+str(e)))
        await ow.goto(U+'/#tgWebAppData='+urllib.parse.quote(sign(6254951831))+'&tgWebAppVersion=8.0')
        await ow.wait_for_selector('#grid .dc', timeout=15000); print('owner auto-login from Telegram: OK')
        await ow.click('#tabs .tab[data-v=admin]'); await ow.wait_for_selector('[data-p]')
        print('owner menu:', (await ow.inner_text('#main .group >> nth=0')).replace('\n',' / '))
        await ow.screenshot(path='shots/v1-owner-menu.png')
        # 2. приглашает Алиму: пресет «Сотрудник», без права отмены
        await ow.click('text=Пригласить человека'); await ow.wait_for_selector('#nu-n')
        await ow.fill('#nu-n','Алима Ким'); await ow.click('#nu-p [data-perm="cancel"] >> xpath=..')
        await ow.wait_for_timeout(450); await ow.screenshot(path='shots/v2-new-user.png')
        await ow.click('#nu-go'); await ow.wait_for_selector('#inv-link'); await ow.wait_for_timeout(450)
        tg_link=await ow.inner_text('#inv-link'); await ow.screenshot(path='shots/v3-invite-sheet.png')
        await ow.click('#inv-kind button[data-v=web]'); web_link=await ow.inner_text('#inv-link')
        print('tg link:', tg_link); print('web link:', web_link)
        await ow.keyboard.press('Escape')
        # 3. Алима открывает ссылку в браузере
        A=await b.new_context(**o); al=await A.new_page(); al.on('pageerror', lambda e: errs.append('alima '+str(e)))
        await al.goto(web_link); await al.wait_for_selector('.inv-hero h1'); await al.wait_for_timeout(600)
        print('invite page:', await al.inner_text('.inv-hero h1'), '|', (await al.inner_text('.inv-who')).strip())
        await al.screenshot(path='shots/v4-invite-top.png')
        await al.evaluate("document.getElementById('demo').scrollIntoView({block:'start'})")
        caps=set()
        for i in range(12):
            await al.wait_for_timeout(900); caps.add(await al.inner_text('#dcap'))
            if i==4: await (await al.query_selector('#demo')).screenshot(path='shots/v5-demo-a.png')
            if i==7: await (await al.query_selector('#demo')).screenshot(path='shots/v6-demo-b.png')
        print('demo captions seen:', len(caps), sorted(caps))
        await al.evaluate("window.scrollTo(0, document.body.scrollHeight)"); await al.wait_for_timeout(300); await al.screenshot(path='shots/v7-invite-bottom.png')
        await al.click('#inv-go2'); await al.wait_for_selector('#grid .dc', timeout=10000)
        tabs=await al.eval_on_selector_all('#tabs .tab span','els=>els.map(e=>e.textContent)')
        print('Alima logged in without typing; tabs:', tabs, '| url:', al.url)
        await al.click('.dc[data-date="2026-11-06"]'); await al.click('#day .chk[data-i="0"]'); await al.click('#day-go'); await al.wait_for_selector('#day .chk.taken.mine')
        await al.click('#day .chk.taken.mine'); await al.wait_for_timeout(300); print('cancel attempt toast:', (await al.inner_text('#toast')).strip()[-60:])
        # 4. стажёр — без права забирать
        r=call('admin/users/create',{'name':'Стажёр Тимур','perms':['report_vata']},boss)
        T=await b.new_context(**o); tr=await T.new_page(); tr.on('pageerror', lambda e: errs.append('trainee '+str(e)))
        await tr.goto(r['invite']['url']); await tr.wait_for_selector('.inv-hero h1'); await tr.wait_for_timeout(2500)
        print('trainee demo caption:', await tr.inner_text('#dcap'))
        await tr.click('#inv-go'); await tr.wait_for_selector('#grid .dc'); await tr.click('.dc[data-date="2026-11-07"]'); await tr.wait_for_timeout(300)
        print('trainee day hint:', await tr.inner_text('#day .hint-c'))
        await tr.click('#tabs .tab[data-v=rep]'); await tr.wait_for_timeout(800)
        print('trainee report: slider shown =', await tr.locator('#slide').count(), '| dept seg =', await tr.locator('#dept-seg').count())
        # 5. неверная ссылка
        X=await b.new_context(**o); x=await X.new_page(); await x.goto(U+'/i/'+'0'*40); await x.wait_for_selector('.inv-hero h1')
        print('bad link:', await x.inner_text('.inv-hero h1'), '|', await x.inner_text('.inv-hero p'))
        # 6. команда у владельца
        await ow.click('[data-p=users]') if await ow.locator('[data-p=users]').count() else None
        await ow.wait_for_timeout(800); await ow.screenshot(path='shots/v8-team.png')
        print('JS errors:', errs or 'none'); await b.close()
asyncio.run(main())
