import asyncio
from playwright.async_api import async_playwright
U='http://localhost:8800/'
async def login(b,o,l,p,errs,tag):
    c=await b.new_context(**o); pg=await c.new_page(); pg.on('pageerror', lambda e: errs.append(tag+': '+str(e)))
    await pg.goto(U); await pg.fill('input[name=login]',l); await pg.fill('input[name=password]',p); await pg.click('.btn'); await pg.wait_for_selector('#grid .dc'); return pg
async def bottom_ok(pg, name):
    await pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); await pg.wait_for_timeout(400)
    r = await pg.evaluate("""() => { const tb=document.querySelector('.tabbar').getBoundingClientRect().top;
      const els=[...document.querySelectorAll('#main *')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height>0);
      const last=Math.max(...els.map(e=>e.getBoundingClientRect().bottom)); return [Math.round(last), Math.round(tb)] }""")
    print(f'{name}: last content bottom {r[0]} < tabbar top {r[1]} ->', 'OK' if r[0] <= r[1] else 'HIDDEN!')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        o=dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        A=await b.new_context(**o); a=await A.new_page(); a.on('pageerror', lambda e: errs.append('A '+str(e)))
        await a.goto(U); await a.fill('input[name=name]','Сайфулла'); await a.fill('input[name=login]','boss'); await a.fill('input[name=password]','boss123')
        await a.click('.btn'); await a.wait_for_selector('#grid .dc')
        await a.click('#tabs .tab[data-v=admin]'); await a.click('[data-p=users]'); await a.wait_for_selector('#adm .group')
        for n,l in [('Алима','alima'),('Настя','nastya')]:
            await a.click('#nav-r .nbtn'); await a.wait_for_selector('#nu')
            await a.fill('#nu input[name=name]',n); await a.fill('#nu input[name=login]',l); await a.fill('#nu input[name=password]','pass1')
            await a.click('#nu .btn'); await a.wait_for_selector(f'text={l} · сотрудник'); await a.wait_for_timeout(300)
        await a.screenshot(path='shots/i6-admin-users.png')
        e=await login(b,o,'alima','pass1',errs,'alima'); n=await login(b,o,'nastya','pass1',errs,'nastya')
        await e.screenshot(path='shots/i0-login-cal.png')
        # Alima picks both slots on Nov 4
        await e.click('.dc[data-date="2026-11-04"]'); await e.wait_for_selector('#day .slotc')
        print('button before pick:', await e.inner_text('#day-go'), '| disabled:', await e.is_disabled('#day-go'))
        await e.click('#day .slotc[data-i="0"]'); await e.click('#day .slotc[data-i="1"]')
        print('button after pick:', await e.inner_text('#day-go'))
        await (await e.query_selector('#day')).screenshot(path='shots/i1-picked.png')
        await e.click('#day-go'); await e.wait_for_selector('#day .slotc.mine.span')
        cards = await e.locator('#day .slotc').count(); txt = await e.inner_text('#day .slotc.span')
        print('cards on day after booking both:', cards, '| merged card:', txt.replace('\n',' / '))
        # Nov 5: Alima morning, Nastya evening -> 2 cards
        await e.click('.dc[data-date="2026-11-05"]'); await e.click('#day .slotc[data-i="0"]'); await e.click('#day-go'); await e.wait_for_selector('#day .slotc.mine')
        await n.wait_for_selector('.dc[data-date="2026-11-04"] .dots i.o.w', timeout=8000); print('nastya sees wide dot live: OK')
        await n.click('.dc[data-date="2026-11-05"]'); await n.wait_for_selector('#day .slotc.other')
        await n.click('#day .slotc[data-i="1"]'); await n.click('#day-go'); await n.wait_for_selector('#day .slotc.mine')
        print('nov5 cards for nastya:', await n.locator('#day .slotc').count())
        await n.click('.dc[data-date="2026-11-04"]'); await n.wait_for_selector('#day .slotc.span.other')
        await n.screenshot(path='shots/i2-other-merged.png')
        # Alima cancel sheet on merged
        await e.click('.dc[data-date="2026-11-04"]'); await e.click('#day .slotc.span'); await e.wait_for_selector('#sheet-body [data-ids]')
        await e.wait_for_timeout(500); await e.screenshot(path='shots/i3-cancel-sheet.png')
        print('cancel options:', await e.locator('#sheet-body [data-ids]').count())
        await e.click('#sheet-body [data-ids] >> nth=2'); await e.wait_for_timeout(700)
        print('after cancelling evening -> cards:', await e.locator('#day .slotc').count())
        await bottom_ok(e,'calendar')
        # report tab
        await e.click('#tabs .tab[data-v=rep]'); await e.wait_for_selector('#slide')
        await e.fill('#f-cash','1500'); await e.fill('#f-clients','40'); print('report total:', await e.inner_text('#f-total'), '| period:', await e.input_value('#f-period'))
        await e.screenshot(path='shots/i4-report.png', full_page=True)
        await bottom_ok(e,'report')
        await e.click('#tabs .tab[data-v=me]'); await e.wait_for_selector('.kpis'); await e.wait_for_timeout(500)
        await e.screenshot(path='shots/i5-hours.png', full_page=True); await bottom_ok(e,'hours')
        # admin
        await a.click('#tabs .tab[data-v=admin]'); await a.wait_for_selector('[data-p]'); await a.wait_for_timeout(400)
        await a.screenshot(path='shots/i7-admin-menu.png')
        await a.click('#tabs .tab[data-v=cal]'); await a.wait_for_selector('#grid .dc'); await a.click('.dc[data-date="2026-11-04"]'); await a.wait_for_selector('#day .slotc'); await a.click('#day .slotc[data-i="1"]'); print('admin button:', await a.inner_text('#day-go')); await a.click('#day-go'); await a.wait_for_selector('#sheet-body [data-u]'); await a.wait_for_timeout(450); await a.screenshot(path='shots/i10-admin-assign.png'); await a.click('#sheet-body [data-u]:has-text("Алима")'); await a.wait_for_selector('#day .slotc.span'); print('admin assign -> merged again: OK'); await a.click('#day .slotc.span'); await a.wait_for_selector('[data-s]')
        print('admin merged part chooser rows:', await a.locator('[data-s]').count()); await a.keyboard.press('Escape')
        # dark + desktop
        D=await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, color_scheme='dark', locale='ru-RU', timezone_id='Asia/Yekaterinburg'); d=await D.new_page()
        await d.goto(U); await d.fill('input[name=login]','nastya'); await d.fill('input[name=password]','pass1'); await d.click('.btn'); await d.wait_for_selector('#grid .dc'); await d.click('.dc[data-date="2026-11-05"]'); await d.wait_for_timeout(600)
        await d.screenshot(path='shots/i8-dark.png')
        W=await b.new_context(viewport={'width':1280,'height':900}, locale='ru-RU'); w=await W.new_page()
        await w.goto(U); await w.fill('input[name=login]','boss'); await w.fill('input[name=password]','boss123'); await w.click('.btn'); await w.wait_for_selector('#grid .dc'); await w.wait_for_timeout(500)
        await w.screenshot(path='shots/i9-desktop.png')
        print('JS errors:', errs or 'none'); await b.close()
asyncio.run(main())
