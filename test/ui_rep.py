import asyncio
from playwright.async_api import async_playwright
U='http://localhost:8790/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        o=dict(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ru-RU', timezone_id='Asia/Yekaterinburg')
        A=await b.new_context(**o); a=await A.new_page(); a.on('pageerror', lambda e: errs.append('A '+str(e)))
        await a.goto(U); await a.fill('input[name=name]','Сайфулла'); await a.fill('input[name=login]','boss'); await a.fill('input[name=password]','boss123')
        await a.click('text=Создать и войти'); await a.wait_for_selector('#grid .day')
        await a.click('#tabs button[data-v=admin]'); await a.wait_for_selector('#nu')
        await a.fill('#nu input[name=name]','Алима'); await a.fill('#nu input[name=login]','alima'); await a.fill('#nu input[name=password]','pass1'); await a.click('#nu button'); await a.wait_for_selector('text=alima · сотрудник')
        await a.click('.chip:has-text("Telegram")'); await a.wait_for_selector('#tg-tok')
        await a.fill('#tg-tok','8989222195:AAFakeTokenForTestsOnly_0123456789abc'); await a.click('#tg-save'); await a.wait_for_selector('text=сохранён')
        await a.screenshot(path='shots/r5-admin-tg.png', full_page=True)
        E=await b.new_context(**o); e=await E.new_page(); e.on('pageerror', lambda x: errs.append('E '+str(x)))
        await e.goto(U); note = await e.inner_text('.support'); print('login note:', note)
        await e.fill('input[name=login]','alima'); await e.fill('input[name=password]','pass1'); await e.click('text=Войти'); await e.wait_for_selector('#grid .day')
        await e.click('#tabs button[data-v=rep]'); await e.wait_for_selector('#slide')
        # slider: drag knob
        kb = await e.query_selector('#knob'); box = await kb.bounding_box(); tr = await (await e.query_selector('#slide')).bounding_box()
        await e.mouse.move(box['x']+20, box['y']+20); await e.mouse.down()
        for i in range(1,21): await e.mouse.move(box['x']+20+(tr['width'])*i/20, box['y']+20)
        await e.mouse.up(); await e.wait_for_selector('#opens >> text=Вата открыт', timeout=6000); print('slider open: OK')
        # machines form
        for k,v in [('cash','1500'),('cashless','2500'),('promo','3'),('clients','40'),('cartCash','300'),('cartClients','10')]:
            await e.fill('#f-'+k, v)
        print('period auto:', await e.input_value('#f-period'), '| total:', await e.input_value('#f-total'), '| hint:', await e.inner_text('#h-period'))
        await e.screenshot(path='shots/r1-form.png', full_page=True)
        await e.click('#rep-send'); await e.wait_for_selector('#rs-go'); await e.screenshot(path='shots/r2-confirm.png')
        await e.click('#rs-go'); await e.wait_for_selector('#rep-list .rep-line', timeout=6000)
        await e.fill('#f-clients','95'); print('2nd period auto:', await e.input_value('#f-period'), '|', await e.inner_text('#h-period'))
        await e.fill('#f-clients','30'); print('decrease hint:', await e.inner_text('#h-period'))
        await e.fill('#f-clients','95')
        # reload keeps draft
        await e.reload(); await e.click('#tabs button[data-v=rep]'); await e.wait_for_selector('#f-clients')
        print('draft after reload clients =', await e.input_value('#f-clients'))
        await e.click('#rep-send'); await e.click('#rs-go'); await e.wait_for_selector('#rep-list .rep-line >> nth=1', timeout=6000)
        await e.screenshot(path='shots/r3-after.png', full_page=True)
        # vata tab
        await e.click('#dept-seg button[data-d=vata]'); await e.fill('#f-cash','500'); await e.fill('#f-cashless','700'); await e.fill('#f-cups','12')
        print('vata total:', await e.input_value('#f-total'))
        # admin sees reports
        await a.click('.chip:has-text("Отчёты")'); await a.wait_for_selector('.rep-card')
        print('admin report cards:', await a.locator('.rep-card').count())
        await a.screenshot(path='shots/r4-admin-reports.png', full_page=True)
        tg = await a.evaluate("1") 
        print('JS errors:', errs or 'none')
        await b.close()
asyncio.run(main())
