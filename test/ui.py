import asyncio, re
from playwright.async_api import async_playwright
U='http://localhost:8787/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        def ctx_opts(): return dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        A = await b.new_context(**ctx_opts()); a = await A.new_page()
        a.on('pageerror', lambda e: errs.append('admin: '+str(e)))
        a.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await a.goto(U)
        await a.fill('input[name=name]','Руководитель'); await a.fill('input[name=login]','boss'); await a.fill('input[name=password]','boss123')
        await a.click('text=Создать и войти'); await a.wait_for_selector('#grid .day')
        # add employees
        await a.click('#tabs button[data-v=admin]'); await a.wait_for_selector('#nu')
        for n,l in [('Алима','alima'),('Настя','nastya')]:
            await a.fill('#nu input[name=name]',n); await a.fill('#nu input[name=login]',l); await a.fill('#nu input[name=password]','pass1')
            await a.click('#nu button'); await a.wait_for_selector(f'text={l} · сотрудник')
        await a.screenshot(path='shots/4-admin-users.png')
        await a.click('#tabs button[data-v=cal]'); await a.wait_for_selector('#grid .day')

        E = await b.new_context(**ctx_opts()); e = await E.new_page()
        e.on('pageerror', lambda x: errs.append('alima: '+str(x)))
        await e.goto(U); await e.fill('input[name=login]','alima'); await e.fill('input[name=password]','pass1'); await e.click('text=Войти')
        await e.wait_for_selector('#grid .day')
        N = await b.new_context(**ctx_opts()); n = await N.new_page()
        n.on('pageerror', lambda x: errs.append('nastya: '+str(x)))
        await n.goto(U); await n.fill('input[name=login]','nastya'); await n.fill('input[name=password]','pass1'); await n.click('text=Войти')
        await n.wait_for_selector('#grid .day')

        # Alima takes both slots tomorrow
        await e.click('#d-2026-11-04 .slot[data-slot="1"]'); await e.wait_for_selector('#d-2026-11-04 .slot.mine')
        await e.click('#d-2026-11-04 .slot[data-slot="2"]'); await e.wait_for_selector('#d-2026-11-04 .slot.mine >> nth=1')
        await e.click('#d-2026-11-05 .slot[data-slot="1"]'); await e.wait_for_selector('#d-2026-11-05 .slot.mine')
        badge = await e.inner_text('#d-2026-11-04 .badge'); print('badge:', badge)
        # Nastya should see it in blue without reload (polling)
        await n.wait_for_selector('#d-2026-11-04 .slot.other', timeout=8000); print('nastya sees update live: OK')
        await n.click('#d-2026-11-05 .slot[data-slot="2"]'); await n.wait_for_selector('#d-2026-11-05 .slot.mine')
        # Nastya taps Alima's slot -> toast
        await n.click('#d-2026-11-04 .slot[data-slot="1"]'); t = await n.inner_text('#toast'); print('toast:', t.strip())
        await e.wait_for_selector('#d-2026-11-05 .slot.other', timeout=8000)
        await e.evaluate("document.getElementById('d-2026-11-03').scrollIntoView()")
        await e.screenshot(path='shots/1-calendar-alima.png')
        summ = await e.inner_text('#summary'); print('summary:', summ.replace('\n',' | '))
        # cancel flow
        await e.click('#d-2026-11-05 .slot[data-slot="1"]'); await e.wait_for_selector('#cbtn')
        await e.screenshot(path='shots/2-cancel-sheet.png')
        await e.click('#cbtn'); await e.wait_for_selector('#d-2026-11-05 .slot[data-slot="1"].free')
        # stats tab
        await e.click('#tabs button[data-v=me]'); await e.wait_for_selector('.kpi')
        await e.screenshot(path='shots/3-my-hours.png', full_page=True)
        kp = await e.inner_text('.cards'); print('kpi:', kp.replace('\n',' '))
        # admin sheet: reassign
        await a.wait_for_selector('#d-2026-11-04 .slot.other')
        await a.click('#d-2026-11-04 .slot[data-slot="2"]'); await a.wait_for_selector('#as-u')
        await a.screenshot(path='shots/5-admin-sheet.png')
        await a.select_option('#as-u', label='Настя'); await a.click('#as-go')
        await e.click('#tabs button[data-v=cal]')
        await e.wait_for_selector('#d-2026-11-04 .slot[data-slot="2"].other', timeout=8000); print('reassign visible to Alima: OK')
        # admin stats
        await a.click('#tabs button[data-v=me]'); await a.wait_for_selector('.tbl')
        await a.screenshot(path='shots/6-admin-hours.png', full_page=True)
        # desktop view
        D = await b.new_context(viewport={'width':1280,'height':860}, locale='ru-RU'); d = await D.new_page()
        await d.goto(U); await d.fill('input[name=login]','boss'); await d.fill('input[name=password]','boss123'); await d.click('text=Войти')
        await d.wait_for_selector('#grid .day'); await d.screenshot(path='shots/7-desktop.png')
        print('JS errors:', errs or 'none')
        await b.close()
asyncio.run(main())
