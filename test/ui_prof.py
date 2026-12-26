import asyncio
from playwright.async_api import async_playwright
U='http://localhost:8796/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        o=dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        A=await b.new_context(**o); a=await A.new_page(); a.on('pageerror', lambda e: errs.append('A '+str(e)))
        await a.goto(U); await a.fill('input[name=name]','Сайфулла'); await a.fill('input[name=login]','boss'); await a.fill('input[name=password]','boss123')
        await a.click('.btn'); await a.wait_for_selector('#grid .dc')
        tok = await a.evaluate("""async () => {
          const j=(p,b)=>fetch('/api/'+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
          await j('admin/users/create',{name:'Алима',login:'alima',password:'pass1'});
          await j('admin/users/create',{name:'Настя',login:'nastya',password:'pass1'});
          await j('admin/settings',{lock_past:false});
          const us=(await fetch('/api/admin/users').then(r=>r.json())).users; const id=n=>us.find(u=>u.name===n).id;
          for (const [d,s,n] of [['2026-11-01',1,'Алима'],['2026-11-01',2,'Алима'],['2026-11-02',1,'Алима'],['2026-11-02',2,'Настя'],['2026-10-31',1,'Алима'],['2026-10-31',2,'Настя']])
            await j('admin/assign',{date:d,slot_type_id:s,user_id:id(n)});
          await j('admin/close-past',{}); await j('admin/settings',{lock_past:true}); return 'ok' }""")
        print('seed:', tok)
        async def login(l):
            c=await b.new_context(**o); pg=await c.new_page(); pg.on('pageerror', lambda e: errs.append(l+' '+str(e)))
            await pg.goto(U); await pg.fill('input[name=login]',l); await pg.fill('input[name=password]','pass1'); await pg.click('.btn'); await pg.wait_for_selector('#grid .dc'); return pg
        e=await login('alima'); n=await login('nastya')
        # Alima books both on Nov 4 -> one 12h strikethrough row
        await e.click('.dc[data-date="2026-11-04"]'); await e.click('#day .chk[data-i="0"]'); await e.click('#day .chk[data-i="1"]')
        await (await e.query_selector('#day')).screenshot(path='shots/p0-picked.png')
        await e.click('#day-go'); await e.wait_for_selector('#day .chk.taken.mine'); await e.wait_for_timeout(900)
        rows = await e.locator('#day .chk').count()
        strike = await e.evaluate("getComputedStyle(document.querySelector('#day .chk.taken .tm')).backgroundSize")
        print('Nov4 rows:', rows, '| strike background-size:', strike, '| text:', (await e.inner_text('#day .chk.taken')).replace('\n',' / '))
        await (await e.query_selector('#day')).screenshot(path='shots/p1-taken.png')
        # Nov 5: Alima morning, Nastya evening
        await e.click('.dc[data-date="2026-11-05"]'); await e.click('#day .chk[data-i="0"]'); await e.click('#day-go'); await e.wait_for_selector('#day .chk.taken.mine')
        await n.click('.dc[data-date="2026-11-05"]'); await n.wait_for_selector('#day .chk.taken.other', timeout=8000)
        await n.click('#day .chk[data-i="1"]'); await n.click('#day-go'); await n.wait_for_selector('#day .chk.taken.mine'); await n.wait_for_timeout(700)
        await (await n.query_selector('#day')).screenshot(path='shots/p2-two-people.png')
        # Nastya taps Alima's name -> profile
        await n.click('#day .chk.other .pn'); await n.wait_for_selector('.ph h2'); await n.wait_for_timeout(700)
        print('profile:', await n.inner_text('.ph h2'), '|', await n.inner_text('.streak'))
        tiles = await n.evaluate("[...document.querySelectorAll('.pt')].filter(x=>/w12|w |w$|plan/.test(x.className)).map(x=>x.dataset.date+':'+x.className.replace('pt ',''))")
        print('tiles:', tiles)
        print('mates:', (await n.inner_text('#main .group:last-child')).replace('\n',' / '))
        await n.screenshot(path='shots/p3-profile-top.png')
        await n.click('.pt[data-date="2026-11-02"]'); await n.wait_for_timeout(300)
        print('Nov2 detail:', (await n.inner_text('#pday')).replace('\n',' / '))
        await (await n.query_selector('#pday')).screenshot(path='shots/p4-day-detail.png')
        await n.evaluate("window.scrollTo(0, document.body.scrollHeight)"); await n.wait_for_timeout(400); await n.screenshot(path='shots/p5-profile-bottom.png')
        # tap partner (self) -> Nastya profile, then back twice
        await n.click('#main .group:last-child [data-prof]'); await n.wait_for_timeout(700); print('partner profile:', await n.inner_text('.ph h2'))
        await n.click('#nav-l .nbtn'); await n.wait_for_timeout(600); print('back ->', await n.inner_text('.ph h2'))
        await n.click('#nav-l .nbtn'); await n.wait_for_selector('#grid .dc'); print('back -> calendar OK')
        # profile month swipe arrows + team list
        await n.click('#tabs .tab[data-v=me]'); await n.wait_for_selector('.kpis'); await n.wait_for_timeout(400)
        print('team rows:', await n.locator('#main [data-prof]').count())
        await n.evaluate("window.scrollTo(0, 99999)"); await n.wait_for_timeout(300); await n.screenshot(path='shots/p6-team.png')
        # admin: users -> profile with edit pencil
        await a.click('#tabs .tab[data-v=admin]'); await a.click('[data-p=users]'); await a.wait_for_selector('#adm [onclick^=openProfile]')
        await a.click('#adm [onclick^=openProfile] >> nth=1'); await a.wait_for_selector('.ph h2'); await a.wait_for_timeout(500)
        print('admin profile:', await a.inner_text('.ph'), '| kpis:', (await a.inner_text('.kpis')).replace('\n',' '))
        await a.click('#nav-r .nbtn'); await a.wait_for_selector('#eu-n'); print('edit sheet from profile: OK'); await a.keyboard.press('Escape')
        D=await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, color_scheme='dark', locale='ru-RU', timezone_id='Asia/Yekaterinburg'); d=await D.new_page()
        await d.goto(U); await d.fill('input[name=login]','alima'); await d.fill('input[name=password]','pass1'); await d.click('.btn'); await d.wait_for_selector('#grid .dc')
        await d.click('.dc[data-date="2026-11-05"]'); await d.wait_for_timeout(500); await (await d.query_selector('#day')).screenshot(path='shots/p7-dark-day.png')
        await d.click('#tabs .tab[data-v=me]'); await d.click('text=Мой профиль и календарь'); await d.wait_for_selector('.ph'); await d.wait_for_timeout(700); await d.screenshot(path='shots/p8-dark-profile.png')
        print('JS errors:', errs or 'none'); await b.close()
asyncio.run(main())
