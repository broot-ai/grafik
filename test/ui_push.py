import asyncio, json, urllib.request
from playwright.async_api import async_playwright
PORT=8805; U=f'http://localhost:{PORT}'
KEYS='{"p256dh":"BGDzWL0QoTExBCE2qPa2_lTgpcL_iGTjAaYM8kKvNtHy0IEf1ADdPVfnNIqDANmneOxTuUHHMWFVcwLAiJfio5k","auth":"xDKh6XN6ABxyUawFkU4-pw"}'
def call(path, body=None, tok=None):
    req=urllib.request.Request(U+'/api/'+path, data=json.dumps(body).encode() if body is not None else None, method='POST' if body is not None else 'GET')
    req.add_header('content-type','application/json')
    if tok: req.add_header('authorization','Bearer '+tok)
    return json.loads(urllib.request.urlopen(req).read())
STUB = """(() => {
  let perm = localStorage.getItem('__perm') || 'default';
  Object.defineProperty(Notification, 'permission', { get: () => perm, configurable: true });
  Notification.requestPermission = async () => { perm = localStorage.getItem('__answer') || 'granted'; localStorage.setItem('__perm', perm); return perm; };
  let sub = null;
  PushManager.prototype.getSubscription = async function () { return sub; };
  PushManager.prototype.subscribe = async function (opts) { sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/test-' + Math.random().toString(36).slice(2), options: opts, toJSON() { return { endpoint: this.endpoint, keys: KEYS }; }, unsubscribe: async () => { sub = null; return true; } }; return sub; };
})();""".replace('KEYS', KEYS)
async def main():
    boss=call('setup',{'name':'Сайфулла','login':'boss','password':'boss123'})['token']
    inv=call('admin/users/create',{'name':'Алима Ким','perms':['book','cancel','report_vata']},boss)['invite']['url']
    inv2=call('admin/users/create',{'name':'Настя','perms':['book']},boss)['invite']['url']
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        o=dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        A=await b.new_context(**o); await A.add_init_script(STUB); a=await A.new_page(); a.on('pageerror', lambda e: errs.append('A '+str(e)))
        await a.goto(inv); await a.click('#inv-go'); await a.wait_for_selector('#gate:not(.hidden) #g-on', timeout=10000); await a.wait_for_timeout(900)
        print('gate shown after login:', await a.inner_text('#gate h1'), '| skip link for employee:', await a.locator('#g-skip').count())
        await a.screenshot(path='shots/n1-gate.png')
        await a.click('#g-on'); await a.wait_for_selector('#gate.hidden', state='attached', timeout=8000); await a.wait_for_timeout(600)
        print('after allow: gate hidden =', await a.evaluate("document.getElementById('gate').classList.contains('hidden')"), '| toast:', (await a.inner_text('#toast')).strip()[:40])
        info=await a.evaluate("api('push/info')"); print('server: devices =', info['devices'])
        await a.click('#tabs .tab[data-v=me]'); await a.wait_for_selector('#pu-test'); await a.wait_for_timeout(400)
        blk=a.locator('.group:has(#pu-test)')
        print('my hours notif block:', (await blk.inner_text()).replace('\n',' / ')[:220])
        await blk.scroll_into_view_if_needed(); await a.wait_for_timeout(300); await a.screenshot(path='shots/n2-settings.png')
        await a.reload(); await a.wait_for_selector('#pu-test'); await a.wait_for_timeout(1500)
        print('after reload no gate:', await a.evaluate("document.getElementById('gate').classList.contains('hidden')"))
        # отказ
        N=await b.new_context(**o); await N.add_init_script(STUB); n=await N.new_page(); n.on('pageerror', lambda e: errs.append('N '+str(e)))
        await n.goto(U); await n.evaluate("localStorage.setItem('__answer','denied')")
        await n.goto(inv2); await n.click('#inv-go'); await n.wait_for_selector('#g-on'); await n.click('#g-on'); await n.wait_for_selector('#g-check'); await n.wait_for_timeout(600)
        print('denied gate:', await n.inner_text('#gate h1'), '| steps:', await n.locator('#gate .step-n').count())
        await n.screenshot(path='shots/n3-denied.png')
        # iPhone в Safari без установки
        I=await b.new_context(**o, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
        await I.add_init_script("delete window.PushManager;"); i=await I.new_page(); i.on('pageerror', lambda e: errs.append('I '+str(e)))
        r=call('admin/invites/create',{'user_id':call('admin/users',None,boss)['users'][1]['id']},boss)
        await i.goto(r['invite']['url']); await i.click('#inv-go'); await i.wait_for_selector('#gate:not(.hidden) h1'); await i.wait_for_timeout(600)
        print('iPhone safari gate:', await i.inner_text('#gate h1'))
        await i.screenshot(path='shots/n4-ios.png')
        # руководитель может пропустить
        B=await b.new_context(**o); await B.add_init_script(STUB); bb=await B.new_page(); bb.on('pageerror', lambda e: errs.append('B '+str(e)))
        await bb.goto(U); await bb.fill('input[name=login]','boss'); await bb.fill('input[name=password]','boss123'); await bb.click('.btn')
        await bb.wait_for_selector('#g-skip'); await bb.click('#g-skip'); await bb.wait_for_timeout(300)
        print('boss skip -> gate hidden:', await bb.evaluate("document.getElementById('gate').classList.contains('hidden')"))
        # переход из уведомления «Освободилась смена → Забрать»
        await a.goto(U+'/?v=cal&d=2026-11-06&s=2&take=1'); await a.wait_for_selector('#day .chk'); await a.wait_for_timeout(500)
        print('deep link: sel =', await a.evaluate('S.sel'), '| picked row =', await a.locator('#day .chk.picked').count(), '| button:', await a.inner_text('#day-go'))
        # отключили обязательность
        call('admin/settings',{'push_required':False},boss)
        F=await b.new_context(**o); await F.add_init_script(STUB); f=await F.new_page()
        r=call('admin/invites/create',{'user_id':call('admin/users',None,boss)['users'][2]['id']},boss)
        await f.goto(r['invite']['url']); await f.click('#inv-go'); await f.wait_for_selector('#grid .dc'); await f.wait_for_timeout(1500)
        print('not required -> no gate:', await f.evaluate("document.getElementById('gate').classList.contains('hidden')"))
        print('JS errors:', errs or 'none'); await b.close()
asyncio.run(main())
