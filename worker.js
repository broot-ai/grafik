// ============================================================
//  График смен — Cloudflare Worker + D1
//  Один файл: сервер (API) + интерфейс (HTML внутри).
//  Нужна привязка D1 с именем DB. Таблицы создаются сами.
// ============================================================

const HTML = "<!doctype html>\n<html lang=\"ru\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=\"theme-color\" content=\"#f2f2f7\" media=\"(prefers-color-scheme: light)\">\n<meta name=\"theme-color\" content=\"#000000\" media=\"(prefers-color-scheme: dark)\">\n<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<meta name=\"mobile-web-app-capable\" content=\"yes\">\n<meta name=\"apple-mobile-web-app-status-bar-style\" content=\"default\">\n<meta name=\"apple-mobile-web-app-title\" content=\"Смены\">\n<link rel=\"manifest\" href=\"/manifest.webmanifest\">\n<link rel=\"icon\" href=\"/icon.svg\" type=\"image/svg+xml\">\n<link rel=\"icon\" href=\"/icon-192.png\" sizes=\"192x192\">\n<link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">\n<title>График смен</title>\n<style>\n:root{\n  --bg:#f2f2f7;--card:#fff;--text:#000;--sec:#8e8e93;--ter:#c7c7cc;--sep:rgba(60,60,67,.2);\n  --fill:#f2f2f7;--fill2:rgba(118,118,128,.12);--fill3:rgba(118,118,128,.2);\n  --blue:#007aff;--blue-t:rgba(0,122,255,.12);--blue-d:rgba(0,122,255,.38);\n  --green:#34c759;--green-t:rgba(52,199,89,.15);--green-tx:#1f8a3b;\n  --red:#ff3b30;--red-t:rgba(255,59,48,.12);--orange:#ff9500;--purple:#af52de;--teal:#30b0c7;--gray:#8e8e93;\n  --bar:rgba(249,249,251,.82);--shadow:0 1px 1px rgba(0,0,0,.03),0 4px 18px rgba(0,0,0,.05);\n  --tab:62px;--tabgap:max(calc(var(--safe-b) - 14px), 0px);--safe-b:env(safe-area-inset-bottom);--safe-t:env(safe-area-inset-top);\n  --ease:cubic-bezier(.32,.72,0,1);\n}\n@media (prefers-color-scheme:dark){\n  :root:not([data-theme=light]){--bg:#000;--card:#1c1c1e;--text:#fff;--sec:#8e8e93;--ter:#48484a;--sep:rgba(84,84,88,.55);\n    --fill:#2c2c2e;--fill2:rgba(118,118,128,.24);--fill3:rgba(118,118,128,.32);\n    --blue:#0a84ff;--blue-t:rgba(10,132,255,.2);--blue-d:rgba(10,132,255,.4);\n    --green:#30d158;--green-t:rgba(48,209,88,.18);--green-tx:#30d158;--red:#ff453a;--red-t:rgba(255,69,58,.18);\n    --bar:rgba(22,22,24,.82);--shadow:none}\n}\n:root[data-theme=dark]{--bg:#000;--card:#1c1c1e;--text:#fff;--sec:#8e8e93;--ter:#48484a;--sep:rgba(84,84,88,.55);\n    --fill:#2c2c2e;--fill2:rgba(118,118,128,.24);--fill3:rgba(118,118,128,.32);\n    --blue:#0a84ff;--blue-t:rgba(10,132,255,.2);--blue-d:rgba(10,132,255,.4);\n    --green:#30d158;--green-t:rgba(48,209,88,.18);--green-tx:#30d158;--red:#ff453a;--red-t:rgba(255,69,58,.18);\n    --bar:rgba(22,22,24,.82);--shadow:none}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--text);font:17px/1.35 -apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"Segoe UI\",Roboto,Inter,Arial,sans-serif;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}\nbutton,input,select,textarea{font:inherit;color:inherit;margin:0}\nbutton{cursor:pointer;background:none;border:0;padding:0}\n.hidden{display:none!important}\nsvg.i{width:1.15em;height:1.15em;flex:0 0 auto;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.2em}\n/* навбар */\n.nav{position:sticky;top:0;z-index:40;padding-top:var(--safe-t);transition:background .25s,box-shadow .25s}\n.nav.scrolled{background:var(--bar);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);box-shadow:0 .5px 0 var(--sep)}\n.nav-in{max-width:760px;margin:0 auto;height:44px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:0 8px}\n.nav-t{font-weight:600;font-size:17px;opacity:0;transform:translateY(4px);transition:opacity .2s,transform .2s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:56vw}\n.nav.scrolled .nav-t{opacity:1;transform:none}\n.nav-l{justify-self:start}.nav-r{justify-self:end;display:flex;gap:2px}\n.nbtn{color:var(--blue);height:44px;min-width:44px;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;gap:2px;font-size:17px;border-radius:10px;transition:opacity .15s}\n.nbtn:active{opacity:.4}\n.nbtn svg.i{width:24px;height:24px}\nmain{max-width:760px;margin:0 auto;padding:0 16px calc(var(--tab) + var(--tabgap) + 44px)}\n.lt{font-size:34px;font-weight:700;letter-spacing:.2px;margin:2px 0 14px;line-height:1.1}\n.view{animation:viewIn .35s var(--ease) both}\n@keyframes viewIn{from{opacity:0;transform:translateY(10px)}}\n/* таббар */\n.tabbar{position:fixed;left:12px;right:12px;bottom:calc(var(--tabgap) + 10px);z-index:45;max-width:560px;margin:0 auto;background:var(--bar);-webkit-backdrop-filter:saturate(180%) blur(24px);backdrop-filter:saturate(180%) blur(24px);border-radius:999px;box-shadow:0 10px 34px rgba(0,0,0,.14),0 1px 3px rgba(0,0,0,.06),inset 0 0 0 .5px rgba(255,255,255,.45),0 0 0 .5px var(--sep)}\n.tabbar-in{height:var(--tab);display:flex;padding:4px}\n.tab{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;color:var(--text);font-size:10.5px;font-weight:500;border-radius:999px;transition:color .2s,background .3s var(--ease);min-width:0}\n.tab span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 2px}\n.tab svg.i{width:26px;height:26px;stroke-width:1.7;transition:transform .3s var(--ease)}\n.tab.on{color:var(--blue);background:var(--fill2)}\n.tab.on svg.i{transform:scale(1.08)}\n.tab:active svg.i{transform:scale(.88)}\n/* группы iOS */\n.gh{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.2px;padding:0 16px 7px;margin-top:4px}\n.gf{font-size:13px;color:var(--sec);padding:7px 16px 0;margin-bottom:22px;line-height:1.35}\n.group{background:var(--card);border-radius:22px;overflow:hidden;margin-bottom:22px}\n.gf+.group,.group+.gh{margin-top:0}\n.group.nf{margin-bottom:0}\n.cell{display:flex;align-items:center;gap:12px;min-height:46px;padding:6px 16px;position:relative;width:100%;text-align:left;background:var(--card);transition:background .15s}\n.cell+.cell::before{content:\"\";position:absolute;top:0;right:0;left:16px;height:.5px;background:var(--sep)}\n.cell.ic+.cell::before,.cell.ic::before{left:58px}\nbutton.cell:active,.cell.tap:active{background:var(--fill3)}\n.cell .grow{flex:1;min-width:0}\n.cell .t{font-size:17px}\n.cell .s{font-size:13px;color:var(--sec);margin-top:1px}\n.cell .v{color:var(--sec);font-size:17px;white-space:nowrap}\n.cell .chev{color:var(--ter);width:14px;height:14px;stroke-width:2.6}\n.cell input:not([type=checkbox]),.cell select{border:0;background:none;outline:none;font-size:17px;text-align:right;min-width:0;padding:6px 0;color:var(--text)}\n.cell input.wide{flex:1;text-align:left}\n.cell input::placeholder{color:var(--ter)}\n.cell input[readonly]{color:var(--sec)}\n.cell.blue .t,.cell.blue{color:var(--blue)}\n.cell.red .t,.cell.red{color:var(--red)}\n.cell.center{justify-content:center}\n.sq{width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;color:#fff;flex:0 0 30px}\n.sq svg.i{width:19px;height:19px;stroke-width:2}\n.av{width:38px;height:38px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:600;font-size:15px;flex:0 0 38px;letter-spacing:.3px}\n.av.sm{width:30px;height:30px;flex-basis:30px;font-size:12px}\n.av{position:relative;overflow:hidden}.av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%;animation:fade .35s both}\n.pill{font-size:12px;font-weight:600;border-radius:999px;padding:3px 9px;white-space:nowrap;display:inline-flex;align-items:center;gap:4px}\n.pill svg.i{width:13px;height:13px;stroke-width:2.4}\n.pill.g{background:var(--green-t);color:var(--green-tx)}.pill.b{background:var(--blue-t);color:var(--blue)}\n.pill.r{background:var(--red-t);color:var(--red)}.pill.n{background:var(--fill2);color:var(--sec)}\n/* кнопки */\n.btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:52px;border-radius:999px;background:var(--blue);color:#fff;font-size:17px;font-weight:600;transition:transform .15s var(--ease),opacity .15s,background .2s}\n.btn:active:not(:disabled){transform:scale(.97);opacity:.85}\n.btn:disabled{background:var(--blue-d);color:rgba(255,255,255,.95);cursor:default}\n.btn.tint{background:var(--blue-t);color:var(--blue)}\n.btn.red{background:var(--red)}.btn.redt{background:var(--red-t);color:var(--red)}\n.btn.green{background:var(--green)}\n.btn.gray{background:var(--fill2);color:var(--text)}\n.btn.sm{height:34px;width:auto;padding:0 14px;font-size:15px;border-radius:17px}\n.btns{display:flex;gap:10px}.btns>*{flex:1}\n.busy-dots::after{content:\"\";display:inline-block;width:16px;height:16px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:spin .7s linear infinite;margin-left:6px}\n@keyframes spin{to{transform:rotate(360deg)}}\n/* переключатель */\n.sw{appearance:none;-webkit-appearance:none;width:51px;height:31px;border-radius:16px;background:var(--fill3);position:relative;flex:0 0 51px;cursor:pointer;transition:background .25s;margin:0}\n.sw::after{content:\"\";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.15),0 1px 1px rgba(0,0,0,.16);transition:transform .3s var(--ease)}\n.sw:checked{background:var(--green)}\n.sw:checked::after{transform:translateX(20px)}\n/* сегменты */\n.segc{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;background:var(--fill2);border-radius:999px;padding:3px;position:relative;margin-bottom:16px;user-select:none}\n.segc::before{content:\"\";position:absolute;top:3px;bottom:3px;left:calc(3px + (100% - 6px) / var(--n) * var(--i));width:calc((100% - 6px) / var(--n));background:var(--card);border-radius:999px;box-shadow:0 3px 8px rgba(0,0,0,.12),0 3px 1px rgba(0,0,0,.04);transition:left .35s var(--ease)}\n@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .segc::before{background:#636366}}\n:root[data-theme=dark] .segc::before{background:#636366}\n.segc button{position:relative;z-index:1;height:34px;font-size:14px;font-weight:500;border-radius:999px;transition:font-weight .2s}\n.segc button.on{font-weight:600}\n/* чипы */\n.chips{display:flex;gap:8px;overflow-x:auto;padding:0 16px 2px;margin:0 -16px 14px;scrollbar-width:none}\n.chips::-webkit-scrollbar{display:none}\n.chip{flex:0 0 auto;height:34px;padding:0 14px;border-radius:17px;background:var(--card);font-size:15px;font-weight:500;display:flex;align-items:center;gap:6px;transition:background .2s,color .2s,transform .15s}\n.chip:active{transform:scale(.95)}\n.chip.on{background:var(--blue);color:#fff}\n.chip .dot{width:8px;height:8px;border-radius:50%}\n/* статы */\n.stats{display:flex;gap:10px;overflow-x:auto;margin:0 -16px 16px;padding:0 16px 2px;scrollbar-width:none}\n.stats::-webkit-scrollbar{display:none}\n.stat{flex:0 0 auto;min-width:104px;background:var(--card);border-radius:20px;padding:11px 14px}\n.stat b{display:block;font-size:22px;font-weight:700;letter-spacing:.2px}\n.stat span{font-size:12px;color:var(--sec)}\n.kpis{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:22px}\n.kpi{background:var(--card);border-radius:22px;padding:13px 14px;animation:pop .4s var(--ease) both;animation-delay:var(--d,0ms)}\n.kpi .sq{margin-bottom:10px;width:28px;height:28px;flex-basis:28px}\n.kpi b{display:block;font-size:26px;font-weight:700}\n.kpi span{font-size:13px;color:var(--sec)}\n.kpi.wide{grid-column:1/-1}\n@keyframes pop{from{opacity:0;transform:scale(.96) translateY(6px)}}\n/* календарь */\n.calc{background:var(--card);border-radius:28px;padding:14px 12px 16px;margin-bottom:14px;box-shadow:var(--shadow)}\n.cal-h{display:flex;align-items:center;justify-content:space-between;padding:0 4px 6px}\n.cal-h b{font-size:20px;font-weight:700}\n.cal-h .nbtn{height:40px;min-width:40px}\n.cal-h .nbtn svg.i{width:22px;height:22px;stroke-width:2.4}\n.wds{display:grid;grid-template-columns:repeat(7,1fr);font-size:13px;color:var(--sec);text-align:center;font-weight:500;padding:8px 0 4px}\n.cal-g{display:grid;grid-template-columns:repeat(7,1fr);row-gap:4px;touch-action:pan-y}\n.cal-g.fromR{animation:fromR .38s var(--ease)}.cal-g.fromL{animation:fromL .38s var(--ease)}\n@keyframes fromR{from{opacity:0;transform:translateX(36px)}}\n@keyframes fromL{from{opacity:0;transform:translateX(-36px)}}\n.dc{position:relative;height:52px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:4px;font-size:19px;font-weight:500;color:var(--text);font-variant-numeric:tabular-nums}\n.dc .n{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;transition:background .25s,color .25s,transform .25s var(--ease)}\n.dc.off{color:var(--ter)}\n.dc.today .n{color:var(--blue);font-weight:700}\n.dc.sel .n{background:var(--blue);color:#fff;font-weight:700;transform:scale(1.04)}\n.dc:active .n{transform:scale(.9)}\n.dc .dots{position:absolute;bottom:3px;display:flex;gap:3px;height:5px}\n.dc .dots i{width:5px;height:5px;border-radius:3px;background:var(--blue)}\n.dc .dots i.m{background:var(--green)}.dc .dots i.o{background:var(--blue)}.dc .dots i.a{background:var(--red)}\n.dc .dots i.f{background:none;box-shadow:inset 0 0 0 1.2px var(--ter)}\n.dc .dots i.w{width:13px}\n.dc.dim .n{opacity:.3}\n.day-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:2px 2px 10px}\n.day-h b{font-size:20px;font-weight:700}\n.day-h span{color:var(--sec);font-size:15px}\n.slots{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}\n.slotc{position:relative;text-align:left;border-radius:16px;padding:13px 14px 12px;background:var(--fill);min-height:84px;transition:transform .18s var(--ease),box-shadow .2s,background .2s;overflow:hidden}\n.slots.anim .slotc{animation:pop .38s var(--ease) both;animation-delay:var(--d,0ms)}\n.calc .slotc{background:var(--fill)}\n.slotc:active{transform:scale(.97)}\n.slotc.span{grid-column:1/-1}\n.slotc .tm{font-size:19px;font-weight:700;letter-spacing:-.2px;font-variant-numeric:tabular-nums;white-space:nowrap}\n.slotc.span .tm{font-size:22px;padding-right:56px}\n.slotc .who{font-size:14px;color:var(--sec);margin-top:4px;display:flex;align-items:center;gap:5px;line-height:1.25;padding-right:30px}\n.slotc .who svg.i{width:15px;height:15px;stroke-width:2.2}\n.slotc .hrs{font-size:12px;font-weight:700;border-radius:8px;padding:3px 7px;background:var(--card);color:var(--sec);display:inline-block;margin-top:8px}\n.slotc.span .hrs{position:absolute;top:12px;right:12px;margin:0}\n@media (max-width:360px){.slotc .tm{font-size:17px}}\n.slotc.mine{background:var(--green-t)}.slotc.mine .who{color:var(--green-tx)}.slotc.mine .hrs{color:var(--green-tx)}\n.slotc.other{background:var(--blue-t)}.slotc.other .who{color:var(--blue)}.slotc.other .hrs{color:var(--blue)}\n.slotc.attn{background:var(--red-t)}.slotc.attn .who{color:var(--red)}\n.slotc.past{opacity:.5}\n.slotc.picked{box-shadow:inset 0 0 0 2.5px var(--blue);background:var(--blue-t)}\n.slotc .ck{position:absolute;right:11px;bottom:11px;width:24px;height:24px;border-radius:50%;box-shadow:inset 0 0 0 1.6px var(--ter);display:flex;align-items:center;justify-content:center;color:#fff;transition:background .2s,box-shadow .2s,transform .3s var(--ease)}\n.slotc.picked .ck{background:var(--blue);box-shadow:none;transform:scale(1.05)}\n.slotc .ck svg.i{width:15px;height:15px;stroke-width:3;opacity:0;transition:opacity .15s}\n.slotc.picked .ck svg.i{opacity:1}\n.slotc .bar{position:absolute;left:0;top:0;bottom:0;width:4px;border-radius:0 3px 3px 0}\n.hint-c{text-align:center;color:var(--sec);font-size:14px;margin:4px 0 2px}\n/* строки-чекбоксы смен */\n.chk-list{display:flex;flex-direction:column;gap:8px;margin-bottom:14px}\n.chk{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:16px;background:var(--card);box-shadow:inset 0 0 0 1px var(--sep);transition:background .3s,box-shadow .3s,transform .15s var(--ease),opacity .2s}\n.chk-list.anim .chk{animation:pop .38s var(--ease) both;animation-delay:var(--d,0ms)}\n.chk:active{transform:scale(.985)}\n.chk .grow{flex:1;min-width:0}\n.chk .box{width:30px;height:30px;border-radius:9px;flex:0 0 30px;box-shadow:inset 0 0 0 2px var(--ter);display:flex;align-items:center;justify-content:center;color:#fff;transition:background .3s,box-shadow .3s,transform .4s var(--ease)}\n.chk .box svg.i{width:18px;height:18px;stroke-width:3.2;opacity:0;transform:scale(.3);transition:opacity .2s,transform .4s var(--ease)}\n.chk .tm{font-size:19px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;padding-bottom:1px;background:linear-gradient(currentColor,currentColor) 0 56%/0 1.7px no-repeat;transition:background-size .45s var(--ease),color .3s}\n.chk .who{font-size:14px;color:var(--sec);margin-top:4px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;line-height:1.2}\n.chk .who .st{display:inline-flex;align-items:center;gap:4px}\n.chk .who svg.i{width:14px;height:14px;stroke-width:2.2}\n.chk .hrs{font-size:13px;font-weight:700;border-radius:8px;padding:4px 8px;background:var(--fill2);color:var(--sec);white-space:nowrap;align-self:flex-start;margin-top:2px}\n.chk.taken{box-shadow:none}\n.chk.taken .box{box-shadow:none}\n.chk.taken .box svg.i,.chk.picked .box svg.i{opacity:1;transform:none}\n.chk.taken .tm{background-size:100% 1.7px}\n.chk.mine{background:var(--green-t)}.chk.mine .box{background:var(--green)}.chk.mine .tm,.chk.mine .hrs{color:var(--green-tx)}\n.chk.other{background:var(--blue-t)}.chk.other .box{background:var(--blue)}.chk.other .tm,.chk.other .hrs{color:var(--blue)}\n.chk.attn{background:var(--red-t)}.chk.attn .box{background:var(--red)}.chk.attn .tm,.chk.attn .hrs,.chk.attn .who .st{color:var(--red)}\n.chk.taken .hrs{background:var(--card)}\n.chk.picked{background:var(--blue-t);box-shadow:inset 0 0 0 2px var(--blue)}.chk.picked .box{background:var(--blue);box-shadow:none;transform:scale(1.06)}\n.chk.picked .who{color:var(--blue);font-weight:500}\n.chk.pastfree{opacity:.5}.chk.pastfree .box{box-shadow:inset 0 0 0 2px var(--fill3)}\n.chk.dim{opacity:.32}\n.chk.just .tm{animation:strike .6s .1s var(--ease) both}\n.chk.just .box{animation:boxpop .5s var(--ease)}\n@keyframes strike{from{background-size:0 1.7px}}\n@keyframes boxpop{0%{transform:scale(.6)}45%{transform:scale(1.18)}}\n.pn{display:inline-flex;align-items:center;gap:6px;color:var(--text);font-weight:500;padding:2px 9px 2px 2px;border-radius:13px;background:var(--card);cursor:pointer;transition:transform .15s var(--ease)}\n.pn:active{transform:scale(.94)}\n.av.xs{width:22px;height:22px;flex:0 0 22px;font-size:9.5px}\n.av.lg{width:52px;height:52px;flex:0 0 52px;font-size:19px}\n.av.xl{width:92px;height:92px;flex:0 0 92px;font-size:34px;box-shadow:0 10px 28px rgba(0,0,0,.14)}\n/* профиль */\n.ph{display:flex;flex-direction:column;align-items:center;text-align:center;margin:0 0 18px}\n.ph .av.xl{animation:pop .5s var(--ease) both;margin-bottom:12px}\n.ph h2{margin:0;font-size:26px;font-weight:700}\n.ph .s{color:var(--sec);font-size:15px;margin-top:3px}\n.streak{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:2px 4px 14px}\n.streak b{color:var(--green-tx);font-size:21px;font-weight:700}\n.streak b.zero{color:var(--sec)}\n.streak span{color:var(--sec);font-size:15px;white-space:nowrap}\n.wk{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}\n.wk>div{background:var(--fill);border-radius:14px;padding:9px 0 10px;display:flex;flex-direction:column;align-items:center;gap:5px;animation:pop .4s var(--ease) both;animation-delay:var(--d)}\n.wk .d{font-size:13px;color:var(--sec)}.wk .n{font-size:17px;font-weight:500}\n.wk .o{width:26px;height:26px;border-radius:50%;box-shadow:inset 0 0 0 1.6px var(--ter);display:flex;align-items:center;justify-content:center;color:#fff;transition:background .3s}\n.wk .o svg.i{width:15px;height:15px;stroke-width:3;opacity:0}\n.wk .on .o{background:var(--green);box-shadow:none}.wk .on .o svg.i{opacity:1}\n.ul{text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:2px;font-weight:700!important}\n.hr{height:.5px;background:var(--sep);margin:18px 0 14px}\n.pm-h{display:flex;align-items:center;justify-content:space-between;margin:0 0 4px 4px}\n.pm-h b{font-size:20px;font-weight:700}\n.pm-h .nbtn svg.i{width:22px;height:22px;stroke-width:2.4}\n.pwd{display:grid;grid-template-columns:repeat(7,1fr);font-size:13px;color:var(--sec);text-align:center;padding:8px 0}\n.pg{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;touch-action:pan-y}\n.pg.fromR{animation:fromR .38s var(--ease)}.pg.fromL{animation:fromL .38s var(--ease)}\n.pt{position:relative;aspect-ratio:1/.86;border-radius:13px;background:var(--fill);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:18px;font-weight:500;color:var(--text);transition:transform .2s var(--ease),box-shadow .2s,background .25s;font-variant-numeric:tabular-nums}\n.pt:active{transform:scale(.92)}\n.pt.fut{background:var(--fill);opacity:.5}\n.pt.w{background:var(--green-t);color:var(--green-tx);font-weight:700;opacity:1}\n.pt.w12{background:var(--green);color:#fff;font-weight:700;opacity:1}\n.pt.plan{background:transparent;box-shadow:inset 0 0 0 1.8px var(--green);color:var(--green-tx);font-weight:700;opacity:1}\n.pt.sel{box-shadow:0 0 0 2.5px var(--blue)}\n.pt.plan.sel{box-shadow:inset 0 0 0 1.8px var(--green),0 0 0 2.5px var(--blue)}\n.pt .pd{position:absolute;bottom:5px;display:flex;gap:2px}\n.pt .pd i{width:6px;height:6px;border-radius:50%;box-shadow:0 0 0 1.2px var(--card)}\n.legend2{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--sec);margin:12px 4px 0}\n.legend2 span{display:inline-flex;align-items:center;gap:6px}\n.legend2 i{width:12px;height:12px;border-radius:4px;display:inline-block}\n.empty{color:var(--sec);text-align:center;padding:28px 12px;font-size:15px}\n/* шит */\n.sheet{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center}\n.sheet-bg{position:absolute;inset:0;background:rgba(0,0,0,.38);animation:fade .3s both}\n.sheet-card{position:relative;width:100%;max-width:560px;max-height:92vh;overflow:auto;background:var(--bg);border-radius:38px 38px 0 0;padding:8px 16px calc(16px + var(--safe-b));animation:sheetUp .45s var(--ease) both;overscroll-behavior:contain}\n.sheet.closing .sheet-card{animation:sheetDown .26s ease-in both}.sheet.closing .sheet-bg{animation:fadeOut .26s both}\n@keyframes sheetUp{from{transform:translateY(100%)}}\n@keyframes sheetDown{to{transform:translateY(105%)}}\n@keyframes fade{from{opacity:0}}@keyframes fadeOut{to{opacity:0}}\n@media (min-width:640px){.sheet{align-items:center}.sheet-card{border-radius:34px;max-height:86vh}@keyframes sheetUp{from{transform:translateY(40px) scale(.97);opacity:0}}@keyframes sheetDown{to{transform:translateY(30px) scale(.97);opacity:0}}}\n.grab{width:36px;height:5px;border-radius:3px;background:var(--fill3);margin:0 auto 10px;touch-action:none}\n.sh-t{font-size:20px;font-weight:700;text-align:center;margin:0 0 4px}\n.sh-s{font-size:14px;color:var(--sec);text-align:center;margin:0 0 16px}\n.note{font-size:14px;border-radius:18px;padding:11px 14px;background:var(--card);margin-bottom:14px;display:flex;gap:10px;align-items:flex-start;line-height:1.35}\n.note svg.i{width:19px;height:19px;color:var(--blue);margin-top:1px}\n.note.r{background:var(--red-t)}.note.r svg.i{color:var(--red)}\n.note.g{background:var(--green-t)}.note.g svg.i{color:var(--green)}\n/* тост */\n#toast{position:fixed;left:0;right:0;top:calc(var(--safe-t) + 8px);z-index:80;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;padding:0 16px}\n.toast{max-width:440px;background:var(--card);color:var(--text);border-radius:22px;padding:12px 16px;font-size:15px;font-weight:500;box-shadow:0 8px 30px rgba(0,0,0,.16),0 0 0 .5px var(--sep);display:flex;align-items:center;gap:10px;animation:toastIn .45s var(--ease) both}\n.toast.out{animation:toastOut .3s ease-in both}\n.toast svg.i{width:22px;height:22px;flex:0 0 22px}\n.toast.ok svg.i{color:var(--green)}.toast.err svg.i{color:var(--red)}.toast.inf svg.i{color:var(--blue)}\n@keyframes toastIn{from{opacity:0;transform:translateY(-24px) scale(.96)}}\n@keyframes toastOut{to{opacity:0;transform:translateY(-16px) scale(.97)}}\n/* вход */\n.auth{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;justify-content:center;padding:calc(var(--safe-t) + 24px) 16px calc(var(--safe-b) + 24px);max-width:420px;margin:0 auto}\n.auth .logo{width:84px;height:84px;margin:0 auto 18px;border-radius:20px;animation:pop .6s var(--ease) both;box-shadow:0 10px 30px rgba(0,122,255,.25)}\n.auth h1{font-size:28px;font-weight:700;text-align:center;margin:0 0 6px}\n.auth p.sub{color:var(--sec);text-align:center;margin:0 0 24px;font-size:15px}\n.auth .group{margin-bottom:16px}\n/* отчёты */\n.slide{position:relative;height:58px;border-radius:29px;background:var(--fill2);overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none}\n.slide-fill{position:absolute;left:0;top:0;bottom:0;width:58px;background:var(--green);border-radius:29px;pointer-events:none}\n.slide-txt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:600;color:var(--sec);pointer-events:none;padding:0 62px;text-align:center;font-size:16px;transition:color .2s}\n.slide.on .slide-txt{color:#fff}\n.slide-knob{position:absolute;left:4px;top:4px;bottom:4px;width:50px;border-radius:25px;background:#fff;display:flex;align-items:center;justify-content:center;color:var(--green);cursor:grab;touch-action:none;box-shadow:0 3px 8px rgba(0,0,0,.15)}\n.slide-knob svg.i{width:24px;height:24px;stroke-width:2.6}\n.slide:not(.on):not(.busy) .slide-knob{animation:nudge 2s ease-in-out infinite}\n@keyframes nudge{50%{transform:translateX(10px)}}\n.cell input.auto{color:var(--green-tx);font-weight:700}\n.cell input.calc{color:var(--text);font-weight:700}\n.cell input.bad{color:var(--red)}\n.photo-prev{position:relative;padding:10px 16px 14px;background:var(--card)}\n.photo-prev img{display:block;width:100%;max-height:260px;object-fit:contain;border-radius:10px;background:var(--fill)}\n.photo-prev button{position:absolute;top:18px;right:24px;width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center}\n.photo-prev button svg.i{width:16px;height:16px;stroke-width:2.6}\n.kv{display:grid;grid-template-columns:1fr auto;gap:5px 14px;font-size:15px;padding:4px 16px 12px;background:var(--card)}\n.kv span:nth-child(odd){color:var(--sec)}\n.kv span:nth-child(even){text-align:right;font-weight:600;font-variant-numeric:tabular-nums}\ntextarea.ta{width:100%;min-height:120px;border:0;background:var(--card);padding:12px 16px;outline:none;resize:vertical;font-size:17px;display:block}\n.inst{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:16px;padding:12px 12px 12px 14px;margin-bottom:14px;box-shadow:var(--shadow);animation:pop .45s var(--ease) both}\n.inst img{border-radius:12px;flex:0 0 52px}\n.inst b{display:block;font-size:16px}.inst span{display:block;font-size:13px;color:var(--sec);margin-top:1px}\n.inst .grow{flex:1;min-width:0}\n.inst-x{width:30px;height:30px;border-radius:50%;background:var(--fill2);color:var(--sec);display:flex;align-items:center;justify-content:center;flex:0 0 30px}\n.inst-x svg.i{width:14px;height:14px;stroke-width:2.6}\n.support{margin-top:6px;font-size:14px;border-radius:12px;padding:12px 14px;background:var(--red-t);color:var(--red);display:flex;gap:10px;font-weight:500;line-height:1.35}\n.support svg.i{width:20px;height:20px;flex:0 0 20px}\n.live{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--sec)}\n.live i{width:7px;height:7px;border-radius:50%;background:var(--green);animation:breath 2.4s ease-in-out infinite}\n.live.off i{background:var(--red);animation:none}\n@keyframes breath{50%{opacity:.35}}\n/* обязательное включение уведомлений */\n.gate{position:fixed;inset:0;z-index:70;background:var(--bg);overflow-y:auto;animation:fade .3s both}\n.gate-in{max-width:460px;margin:0 auto;padding:calc(var(--safe-t) + 76px) 18px calc(var(--safe-b) + 26px);text-align:center}\n.bell{width:96px;height:96px;margin:0 auto 18px;border-radius:26px;background:linear-gradient(135deg,#ff5e57,#ff2d55);display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 14px 34px rgba(255,45,85,.3);animation:pop .6s var(--ease) both}\n.bell svg.i{width:52px;height:52px;stroke-width:1.9;animation:ring 2.4s ease-in-out .6s infinite;transform-origin:50% 12%}\n@keyframes ring{0%,60%,100%{transform:rotate(0)}5%{transform:rotate(16deg)}10%{transform:rotate(-14deg)}15%{transform:rotate(10deg)}20%{transform:rotate(-7deg)}25%{transform:rotate(3deg)}}\n.gate h1{font-size:28px;font-weight:800;margin:0 0 8px;line-height:1.15}\n.gate p.sub{color:var(--sec);font-size:16px;margin:0 0 20px;line-height:1.4}\n.gate .group{text-align:left}\n.gate .skip{display:inline-block;margin-top:14px;color:var(--sec);font-size:14px;text-decoration:underline;cursor:pointer}\n.nprev{position:relative;max-width:360px;margin:0 auto 20px;background:var(--card);border-radius:18px;padding:11px 13px;display:flex;gap:11px;text-align:left;box-shadow:0 8px 26px rgba(0,0,0,.1);animation:dropN .7s .3s var(--ease) both}\n.nprev img{width:38px;height:38px;border-radius:9px;flex:0 0 38px}\n.nprev b{display:block;font-size:14px}.nprev span{display:block;font-size:13px;color:var(--sec);margin-top:1px}\n.nprev em{position:absolute;right:13px;top:11px;font-style:normal;font-size:12px;color:var(--sec)}\n@keyframes dropN{from{opacity:0;transform:translateY(-30px) scale(.96)}}\n/* ===== компьютер: слева управление, справа календарь ===== */\n.calpane,.snav{display:none}\nbody.desk #app{display:grid;grid-template-columns:minmax(380px,430px) 1fr;height:100vh;height:100dvh;overflow:hidden}\nbody.desk .side{height:100vh;height:100dvh;overflow-y:auto;overscroll-behavior:contain;box-shadow:.5px 0 0 var(--sep);position:relative;z-index:2;background:var(--bg)}\nbody.desk .tabbar{display:none}\nbody.desk main{max-width:none;padding:0 18px 40px}\nbody.desk .nav-in{max-width:none}\nbody.desk .nav-t{max-width:240px}\nbody.desk .snav{display:flex;gap:3px;margin:2px 18px 16px;padding:3px;background:var(--fill2);border-radius:11px}\nbody.desk .snav .tab{flex:1;flex-direction:row;gap:6px;height:34px;border-radius:9px;font-size:13px;font-weight:600;color:var(--sec);transition:background .2s,color .2s,box-shadow .2s}\nbody.desk .snav .tab svg.i{width:17px;height:17px;stroke-width:2}\nbody.desk .snav .tab:active svg.i{transform:none}\nbody.desk .snav .tab.on{background:var(--card);color:var(--blue);box-shadow:0 2px 6px rgba(0,0,0,.08)}\nbody.desk .snav .tab.on svg.i{transform:none}\nbody.desk .chips{flex-wrap:wrap;overflow:visible;margin:0 0 18px;padding:0}\nbody.desk .stats{display:grid;grid-template-columns:1fr 1fr;overflow:visible;margin:0 0 16px;padding:0}\nbody.desk #toast{left:430px}\nbody.desk .calpane{display:flex;flex-direction:column;height:100vh;height:100dvh;overflow:auto;padding:24px 28px 22px;min-width:0}\n.cp-h{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:16px}\n.cp-h h1{font-size:32px;font-weight:800;margin:0;letter-spacing:.2px}\n.cp-tools{display:flex;align-items:center;gap:8px}\n.cp-tools .btn.sm{height:36px}\n.seg2{display:flex;background:var(--fill2);border-radius:10px}\n.seg2 .nbtn{height:36px;min-width:40px}\n.seg2 .nbtn svg.i{width:20px;height:20px;stroke-width:2.4}\n.cp-wd{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;font-size:12px;color:var(--sec);padding:0 8px 8px;font-weight:600}\n.cp-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:minmax(118px,1fr);gap:8px;flex:1}\n.cp-grid.fromR{animation:fromR .38s var(--ease)}.cp-grid.fromL{animation:fromL .38s var(--ease)}\n.cp-cell{position:relative;background:var(--card);border-radius:16px;padding:8px 8px 10px;display:flex;flex-direction:column;gap:4px;cursor:pointer;transition:box-shadow .2s,transform .15s var(--ease);overflow:hidden;min-width:0;outline:none}\n.cp-cell:hover{box-shadow:0 6px 18px rgba(0,0,0,.07)}\n.cp-cell:active{transform:scale(.985)}\n.cp-cell.sel{box-shadow:0 0 0 2.5px var(--blue),0 6px 18px rgba(0,122,255,.12)}\n.cp-cell.past{background:color-mix(in srgb,var(--card) 55%,transparent)}\n.cp-cell.blank{background:transparent;cursor:default;box-shadow:none}\n.cp-cell .cn{display:flex;align-items:center;justify-content:space-between;margin-bottom:2px}\n.cp-cell .cn b{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:600}\n.cp-cell.today .cn b{background:var(--blue);color:#fff}\n.cp-cell.past .cn b{color:var(--sec);font-weight:500}\n.cp-cell .cn em{font-style:normal;font-size:11px;font-weight:700;color:var(--green-tx);background:var(--green-t);border-radius:7px;padding:2px 7px}\n.cp-cell.dim>.cg{opacity:.28}\n.cg{display:flex;align-items:center;gap:5px;font-size:12px;border-radius:8px;padding:4px 7px;min-width:0;white-space:nowrap;overflow:hidden;width:100%;text-align:left;line-height:1.25;transition:background .2s,color .2s,box-shadow .2s}\n.cg i{width:7px;height:7px;border-radius:50%;flex:0 0 7px}\n.cg b{font-weight:700;font-variant-numeric:tabular-nums}\n.cg span{overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}\n.cg svg.i{width:12px;height:12px;flex:0 0 12px;stroke-width:2.6}\n.cg.free{box-shadow:inset 0 0 0 1.2px var(--fill3);color:var(--sec);background:transparent;cursor:pointer}\n.cg.free:hover{box-shadow:inset 0 0 0 1.6px var(--blue);color:var(--blue)}\n.cg.free.pk{background:var(--blue);color:#fff;box-shadow:none}\n.cg.m{background:var(--green-t);color:var(--green-tx)}\n.cg.o{background:var(--blue-t);color:var(--blue)}\n.cg.a{background:var(--red-t);color:var(--red)}\n.cg.m b,.cg.o b,.cg.a b{text-decoration:line-through;text-decoration-thickness:1.6px}\n.cp-leg{display:flex;gap:18px;font-size:12px;color:var(--sec);margin-top:14px;flex-wrap:wrap}\n.cp-leg span{display:inline-flex;align-items:center;gap:7px}\n.cp-leg i{width:14px;height:14px;border-radius:5px;display:inline-block}\n@media (min-width:1100px) and (max-width:1300px){.cp-grid{grid-auto-rows:minmax(104px,1fr);gap:6px}.cg{font-size:11px;padding:4px 5px;gap:4px}.cg i{width:6px;height:6px;flex-basis:6px}}\n/* страница приглашения */\n.inv{max-width:560px;margin:0 auto;padding:calc(var(--safe-t) + 22px) 16px calc(var(--safe-b) + 30px)}\n.inv-hero{text-align:center;margin-bottom:22px}\n.inv-hero .logo{width:76px;height:76px;margin:0 auto 14px;display:block;border-radius:18px;box-shadow:0 10px 30px rgba(0,122,255,.25);animation:pop .6s var(--ease) both}\n.inv-hero h1{font-size:30px;font-weight:800;margin:0 0 8px;line-height:1.15;animation:viewIn .5s .1s var(--ease) both}\n.inv-hero p{color:var(--sec);font-size:16px;margin:0 0 18px;line-height:1.4;animation:viewIn .5s .18s var(--ease) both}\n.inv-hero .btn{animation:viewIn .5s .26s var(--ease) both}\n.inv-who{display:inline-flex;align-items:center;gap:8px;background:var(--card);border-radius:20px;padding:4px 12px 4px 4px;margin-bottom:14px;font-size:14px;font-weight:600;animation:pop .5s .05s var(--ease) both}\n.demo{background:var(--card);border-radius:24px;padding:18px 14px 16px;margin-bottom:22px;box-shadow:var(--shadow)}\n.phone{position:relative;width:250px;height:410px;margin:0 auto;border-radius:38px;background:#111;padding:10px;box-shadow:0 18px 40px rgba(0,0,0,.18)}\n.phone .scr{position:relative;height:100%;border-radius:29px;background:#f2f2f7;overflow:hidden;padding:30px 12px 12px;font-size:12px;color:#000}\n.phone .notch{position:absolute;top:16px;left:50%;width:74px;height:20px;border-radius:12px;background:#111;transform:translateX(-50%);z-index:3}\n.d-title{font-size:19px;font-weight:800;margin:0 2px 8px}\n.d-card{background:#fff;border-radius:14px;padding:8px}\n.d-wk,.d-days{display:grid;grid-template-columns:repeat(7,1fr);text-align:center}\n.d-wk{color:#8e8e93;font-size:9px;margin-bottom:4px}\n.d-days span{height:26px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;border-radius:50%;margin:0 auto;width:26px;transition:background .3s,color .3s,transform .3s var(--ease)}\n.d-days span.sel{background:#007aff;color:#fff;transform:scale(1.08)}\n.d-rows{margin-top:10px;display:flex;flex-direction:column;gap:6px;opacity:0;transform:translateY(8px);transition:opacity .35s,transform .35s var(--ease)}\n.demo.day .d-rows{opacity:1;transform:none}\n.dr{display:flex;align-items:center;gap:8px;background:#fff;border-radius:11px;padding:8px;box-shadow:inset 0 0 0 1px rgba(60,60,67,.12);transition:background .3s,box-shadow .3s,max-height .35s,opacity .3s,padding .3s;max-height:50px;overflow:hidden}\n.dr .bx{width:18px;height:18px;border-radius:5px;box-shadow:inset 0 0 0 1.6px #c7c7cc;display:flex;align-items:center;justify-content:center;color:#fff;flex:0 0 18px;transition:background .25s,box-shadow .25s}\n.dr .bx svg.i{width:12px;height:12px;stroke-width:3.4;opacity:0;transition:opacity .2s}\n.dr .tm{font-weight:700;font-size:13px;flex:1;background:linear-gradient(currentColor,currentColor) 0 56%/0 1.4px no-repeat;transition:background-size .45s var(--ease),color .3s}\n.dr em{font-style:normal;color:#8e8e93;font-size:10px}\n.dr.pk{background:rgba(0,122,255,.12);box-shadow:inset 0 0 0 1.6px #007aff}.dr.pk .bx{background:#007aff;box-shadow:none}.dr.pk .bx svg.i{opacity:1}\n.dr.tk{background:rgba(52,199,89,.15);box-shadow:none}.dr.tk .bx{background:#34c759;box-shadow:none}.dr.tk .bx svg.i{opacity:1}.dr.tk .tm{color:#1f8a3b;background-size:100% 1.4px}.dr.tk em{color:#1f8a3b}\n.dr.gone{max-height:0;opacity:0;padding:0 8px}\n.d-btn{margin-top:10px;height:34px;border-radius:10px;background:rgba(0,122,255,.38);color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;transition:background .3s,transform .15s;opacity:0}\n.demo.day .d-btn{opacity:1}\n.d-btn.on{background:#007aff}\n.d-btn.press{transform:scale(.95)}\n.d-toast,.d-push{position:absolute;left:10px;right:10px;top:10px;background:#fff;border-radius:14px;padding:9px 11px;box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;align-items:center;gap:8px;font-size:11.5px;font-weight:600;transform:translateY(-130%);transition:transform .45s var(--ease);z-index:4}\n.d-toast svg.i{width:18px;height:18px;color:#34c759}\n.d-push{flex-direction:column;align-items:flex-start;gap:2px}\n.d-push b{display:flex;align-items:center;gap:6px;font-size:11px;color:#2aabee}.d-push b svg.i{width:15px;height:15px}\n.d-push span{font-weight:500}\n.d-toast.show,.d-push.show{transform:none}\n.d-who{display:inline-flex;align-items:center;gap:4px}\n.finger{position:absolute;left:0;top:0;width:30px;height:30px;border-radius:50%;background:rgba(0,0,0,.28);box-shadow:0 0 0 3px rgba(255,255,255,.9),0 4px 14px rgba(0,0,0,.25);z-index:5;transition:transform .6s var(--ease),opacity .3s;pointer-events:none;transform:translate(180px,380px)}\n.finger.tap{animation:tapf .32s ease}\n@keyframes tapf{50%{scale:.72;background:rgba(0,122,255,.45)}}\n.demo-cap{display:flex;align-items:center;gap:10px;justify-content:center;margin-top:16px;min-height:44px;text-align:left}\n.demo-cap b{width:28px;height:28px;flex:0 0 28px;border-radius:50%;background:var(--blue);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px}\n.demo-cap span{font-size:15px;font-weight:600;max-width:300px;animation:viewIn .35s var(--ease)}\n.demo-dots{display:flex;gap:6px;justify-content:center;margin-top:10px}\n.demo-dots i{width:6px;height:6px;border-radius:3px;background:var(--fill3);transition:width .3s,background .3s}\n.demo-dots i.on{width:18px;background:var(--blue)}\n.step-n{width:30px;height:30px;flex:0 0 30px;border-radius:50%;background:var(--blue-t);color:var(--blue);font-weight:700;display:flex;align-items:center;justify-content:center;font-size:15px}\n@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}\n\n/* урезанные часы */\n.chk.cutr{box-shadow:inset 0 0 0 1.5px rgba(255,59,48,.55)}\n.chk .cutnote{display:flex;align-items:center;gap:4px;width:100%;color:var(--red);font-size:13.5px;font-weight:500;line-height:1.25}\n.chk .cutnote b{font-weight:700}\n.chk .hrs.cut,.chk.taken .hrs.cut{color:var(--red);display:flex;flex-direction:column;align-items:center;line-height:1.15;padding:4px 8px}\n.chk .hrs.cut s{font-size:11px;font-weight:600;color:var(--sec);opacity:.8}\n.chk.pastok{opacity:.85}.chk.pastok .who{color:var(--orange)}\n.chk .who > svg.i:first-child{flex:0 0 auto}\n.cg em.cutm{font-style:normal;font-weight:700;color:var(--red);font-size:11px;margin-left:auto}\n.btn.orange{background:var(--orange)}\n.hint-c svg.i{width:16px;height:16px;vertical-align:-3px;margin-right:4px}\n.cut-hero{display:flex;align-items:center;gap:12px;margin:2px 0 14px}.cut-hero .t{font-size:19px;font-weight:700}.cut-hero .s{color:var(--sec);font-size:14px}\n.cut-calc{display:flex;align-items:stretch;gap:6px;margin-bottom:6px}\n.cut-calc > div{flex:1;background:var(--card);border-radius:14px;padding:10px 8px;text-align:center}\n.cut-calc > i{font-style:normal;align-self:center;font-size:20px;color:var(--sec);font-weight:600}\n.cut-calc span{display:block;font-size:12px;color:var(--sec)}.cut-calc b{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}\n.cut-calc .mi b{color:var(--red)}.cut-calc .eq{background:var(--green-t)}.cut-calc .eq b{color:var(--green-tx)}\n.cu-ch{flex-wrap:wrap;overflow:visible;margin-bottom:10px}\n/* приветствие */\n.hello{position:fixed;inset:0;z-index:95;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center;padding:24px;overflow:hidden;animation:fade .35s both;cursor:pointer;-webkit-tap-highlight-color:transparent}\n.hello.morning{background:radial-gradient(120% 80% at 50% 110%,#ffd36e 0,#ff9a5a 38%,#ff6f73 75%,#e9548e 100%)}\n.hello.day{background:linear-gradient(165deg,#5ac8fa 0%,#2f7cf6 55%,#4f46e5 100%)}\n.hello.evening{background:linear-gradient(170deg,#141838 0%,#2b2a6b 55%,#5b3fa8 100%)}\n.hello.out{animation:helloOut .45s var(--ease) both}\n@keyframes helloOut{to{opacity:0;transform:scale(1.04)}}\n.hl-in{position:relative;max-width:420px;display:flex;flex-direction:column;align-items:center}\n.hl-av{margin-bottom:22px;animation:pop .7s var(--ease) both}\n.hl-av .av.xl{width:112px;height:112px;flex-basis:112px;font-size:40px;box-shadow:0 0 0 5px rgba(255,255,255,.35),0 18px 44px rgba(0,0,0,.25)}\n.hello h1{font-size:36px;line-height:1.12;font-weight:800;margin:0 0 12px;letter-spacing:-.3px;animation:rise .6s .12s var(--ease) both}\n.hello p{font-size:21px;margin:0;opacity:.95;font-weight:500;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:0 8px;animation:rise .6s .24s var(--ease) both}\n.hello .smile{width:30px;height:30px;animation:wob 1.6s .7s ease-in-out infinite;transform-origin:50% 50%}\n.hl-note{margin-top:18px;display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.2);padding:8px 14px;border-radius:20px;font-weight:600;font-size:15px;animation:rise .6s .36s var(--ease) both}\n.hl-note svg.i{width:17px;height:17px}\n.hl-tap{position:absolute;bottom:calc(var(--safe-b) + 26px);left:0;right:0;font-size:13px;opacity:.6;animation:fade .5s 1s both}\n.hl-sun{position:absolute;width:520px;height:520px;border-radius:50%;left:50%;bottom:-300px;margin-left:-260px;background:radial-gradient(circle,rgba(255,240,180,.75) 0,rgba(255,220,130,.25) 45%,transparent 70%);animation:sunup 1.6s var(--ease) both}\n@keyframes sunup{from{transform:translateY(90px);opacity:0}}\n.hl-moon i{position:absolute;width:3px;height:3px;border-radius:50%;background:#fff;opacity:.0;animation:tw 2.4s ease-in-out infinite}\n.hl-moon i:nth-child(1){left:12%;top:14%}.hl-moon i:nth-child(2){left:78%;top:10%;animation-delay:.4s}.hl-moon i:nth-child(3){left:30%;top:28%;animation-delay:.9s}.hl-moon i:nth-child(4){left:88%;top:34%;animation-delay:.2s}.hl-moon i:nth-child(5){left:8%;top:52%;animation-delay:1.2s}.hl-moon i:nth-child(6){left:64%;top:22%;animation-delay:.7s}.hl-moon i:nth-child(7){left:46%;top:8%;animation-delay:1.5s}.hl-moon i:nth-child(8){left:92%;top:66%;animation-delay:.3s}.hl-moon i:nth-child(9){left:18%;top:80%;animation-delay:1s}.hl-moon i:nth-child(10){left:70%;top:84%;animation-delay:.5s}.hl-moon i:nth-child(11){left:52%;top:92%;animation-delay:1.3s}.hl-moon i:nth-child(12){left:36%;top:70%;animation-delay:.1s}.hl-moon i:nth-child(13){left:84%;top:50%;animation-delay:.8s}.hl-moon i:nth-child(14){left:24%;top:40%;animation-delay:1.7s}\n@keyframes tw{0%,100%{opacity:.15}50%{opacity:.9}}\n@keyframes rise{from{opacity:0;transform:translateY(16px)}}\n@keyframes wob{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg)}75%{transform:rotate(14deg)}}\n@media (prefers-reduced-motion:reduce){.hello,.hello *{animation:none!important}}\n\n/* отделы */\n.dseg{margin:-4px 0 14px}.dseg .segc button{display:inline-flex;align-items:center;justify-content:center;gap:6px}.dseg svg.i{width:17px;height:17px}\n.hl-pick{margin-top:26px;width:100%;animation:rise .6s .4s var(--ease) both}\n.hl-q{font-size:15px;font-weight:600;opacity:.85;margin-bottom:10px}\n.hl-btns{display:flex;gap:12px;justify-content:center}\n.hl-btns button{flex:1;max-width:170px;background:rgba(255,255,255,.18);border-radius:22px;padding:16px 10px 14px;color:#fff;display:flex;flex-direction:column;align-items:center;gap:4px;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.35);transition:transform .15s var(--ease),background .2s;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}\n.hl-btns button:active{transform:scale(.95);background:rgba(255,255,255,.3)}\n.hl-btns button.last{background:rgba(255,255,255,.3);box-shadow:inset 0 0 0 2px #fff}\n.hl-btns b{font-size:19px}.hl-btns small{font-size:12.5px;opacity:.85}\n.hl-ic{width:52px;height:52px;border-radius:16px;background:#fff;display:flex;align-items:center;justify-content:center;margin-bottom:4px}\n.hl-ic svg.i{width:30px;height:30px;stroke-width:1.9}\n.hl-btns button[data-d=vata] .hl-ic{color:#ff2d77}.hl-btns button[data-d=machines] .hl-ic{color:#007aff}\n/* Машинки: шкала часов */\n.mt-leg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--sec);margin:-2px 0 8px}\n.mt-leg span{display:inline-flex;align-items:center;gap:5px}.mt-leg i{width:11px;height:11px;border-radius:4px;display:inline-block}\n.lg-m{background:var(--green-t);box-shadow:inset 0 0 0 1.5px var(--green)}.lg-o{background:var(--blue-t);box-shadow:inset 0 0 0 1.5px var(--blue)}\n.lg-f{background:repeating-linear-gradient(-45deg,var(--fill2) 0 3px,transparent 3px 5px);box-shadow:inset 0 0 0 1px var(--fill3)}.lg-s{background:rgba(0,122,255,.14);box-shadow:inset 0 0 0 1.5px var(--blue)}\n.mt{position:relative;margin:6px 0 14px;padding-top:8px}\n.mt-rows{display:flex;flex-direction:column}\n.mt-r{display:flex;height:var(--h);width:100%;text-align:left;align-items:stretch;-webkit-tap-highlight-color:transparent}\n.mt-t{width:48px;flex:0 0 48px;font-size:12px;color:var(--sec);font-variant-numeric:tabular-nums;transform:translateY(-8px)}\n.mt-c{flex:1;border-top:1px solid var(--sep);display:flex;align-items:flex-end;justify-content:flex-end;padding:0 6px 3px;transition:background .2s}\n.mt-r:active .mt-c{background:var(--fill2)}\n.mt-r.full .mt-c{background:repeating-linear-gradient(-45deg,transparent 0 7px,var(--fill2) 7px 9px)}\n.mt-f{font-size:10.5px;color:var(--ter);font-weight:500}\n.mt-r.in .mt-f{color:var(--blue)}\n.mt-end{height:0;display:flex}.mt-end .mt-t{border-top:none}\n.mt-end::after{content:'';flex:1;border-top:1px solid var(--sep)}\n.mt-lanes{position:absolute;top:8px;left:48px;right:0;height:calc(var(--h) * var(--n));pointer-events:none}\n.mt-bar{position:absolute;pointer-events:auto;border-radius:11px;padding:5px 7px;overflow:hidden;display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-align:left;font-size:12.5px;line-height:1.25;transition:transform .15s var(--ease),filter .2s}\n.mt.anim .mt-bar{animation:pop .4s var(--ease) both}\n.mt-bar:active{transform:scale(.97)}\n.mt-bar.mine{background:var(--green-t);box-shadow:inset 3px 0 0 var(--green);color:var(--green-tx)}\n.mt-bar.other{background:var(--blue-t);box-shadow:inset 3px 0 0 var(--blue);color:var(--blue)}\n.mt-bar.attn{background:var(--red-t);box-shadow:inset 3px 0 0 var(--red);color:var(--red)}\n.mt-bar.cut{box-shadow:inset 3px 0 0 var(--red),inset 0 0 0 1.5px rgba(255,59,48,.5)}\n.mt-bar .mb-n{display:flex;align-items:center;gap:5px;max-width:100%}.mt-bar .mb-n b{font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.mt-bar .mb-n svg.i{width:12px;height:12px}\n.mt-bar .mb-t{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}.mt-bar .mb-t s{opacity:.6;font-weight:500}\n.mt-bar .mb-cut{color:var(--red);font-weight:500;display:flex;align-items:center;gap:3px}.mt-bar .mb-cut svg.i{width:12px;height:12px}\n.mt-sel{position:absolute;left:2px;right:2px;border-radius:12px;background:rgba(0,122,255,.1);box-shadow:inset 0 0 0 2px var(--blue);animation:fade .2s both;display:flex;align-items:flex-end;justify-content:flex-end;padding:4px 8px}\n.mt-sel span{font-size:11.5px;font-weight:700;color:#fff;background:var(--blue);padding:2px 8px;border-radius:9px;white-space:nowrap}\n.mt-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}\n.mt-ctl label{display:flex;align-items:center;gap:6px;background:var(--fill2);border-radius:12px;padding:6px 10px;font-size:15px}\n.mt-ctl label span{color:var(--sec);font-size:13px}.mt-ctl select{font-size:16px;font-weight:600;background:none;border:0;color:var(--text)}\n.mt-ctl .chip{background:var(--fill2)}.mt-ctl .chip svg.i{width:16px;height:16px}\n\n/* ===== скругления как в iOS: «непрерывные» углы (суперэллипс) там, где браузер умеет ===== */\n@supports (corner-shape: superellipse(2)) {\n  .group,.calc,.stat,.kpi,.note,.toast,.sheet-card,.cw,.cxbox,.zp,.cut-calc>div,.mt-bar,.cp-cell,.hl-card,.sq,.hl-ic,.photo-prev img,.cch,.mt-sel,.gate-card{corner-shape:superellipse(1.6)}\n}\n/* ===== закреплённая кнопка отправки отчёта — над меню ===== */\n.rep-dock{position:sticky;bottom:calc(var(--tab) + var(--tabgap) + 22px);z-index:30;padding:10px 0 0;margin:6px 0 0;pointer-events:none}\n.rep-dock .btn{pointer-events:auto;box-shadow:0 10px 28px rgba(0,122,255,.35),0 2px 6px rgba(0,0,0,.08)}\nbody.desk .rep-dock{bottom:16px}\n/* ===== экран загрузки и приветствия: живой фон ===== */\n.hello{justify-content:flex-start;overflow-y:auto;overscroll-behavior:contain;padding:calc(var(--safe-t) + 34px) 18px calc(var(--safe-b) + 28px)}\n.hello.morning{background:#ff8a6b}.hello.day{background:#3b6cf6}.hello.evening{background:#1b1d4a}\n.hl-bg{position:fixed;inset:0;overflow:hidden;pointer-events:none}\n.hl-bg i{position:absolute;width:75vmax;height:75vmax;border-radius:50%;filter:blur(60px);opacity:.85;animation:blob 16s ease-in-out infinite alternate}\n.hl-bg i:nth-child(1){left:-25vmax;top:-20vmax}\n.hl-bg i:nth-child(2){right:-30vmax;top:10vmax;animation-duration:19s;animation-delay:-4s}\n.hl-bg i:nth-child(3){left:-10vmax;bottom:-35vmax;animation-duration:22s;animation-delay:-9s}\n.morning .hl-bg i:nth-child(1){background:#ffd36e}.morning .hl-bg i:nth-child(2){background:#ff5e8a}.morning .hl-bg i:nth-child(3){background:#ffa94d}\n.day .hl-bg i:nth-child(1){background:#5ac8fa}.day .hl-bg i:nth-child(2){background:#7b5cff}.day .hl-bg i:nth-child(3){background:#2fd1c5}\n.evening .hl-bg i:nth-child(1){background:#5b3fa8}.evening .hl-bg i:nth-child(2){background:#c2378f}.evening .hl-bg i:nth-child(3){background:#2747a8}\n@keyframes blob{0%{transform:translate(0,0) scale(1)}50%{transform:translate(8vmax,6vmax) scale(1.12)}100%{transform:translate(-6vmax,10vmax) scale(.95)}}\n.hello .hl-moon{position:fixed;inset:0;pointer-events:none}\n.hl-in{position:relative;width:100%;max-width:440px;margin:0 auto;display:flex;flex-direction:column;align-items:stretch}\n.hl-top{display:flex;flex-direction:column;align-items:center;margin-bottom:22px}\n.hl-av{margin-bottom:16px}\n.hl-av .av.xl{width:88px;height:88px;flex-basis:88px;font-size:32px}\n.hello h1{font-size:32px}\n.hello p{font-size:19px}\n.hl-q{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;opacity:.8;margin:0 6px 10px;text-align:left;animation:rise .6s .3s var(--ease) both}\n.hl-card{display:block;width:100%;text-align:left;color:#fff;background:rgba(255,255,255,.17);-webkit-backdrop-filter:blur(18px) saturate(160%);backdrop-filter:blur(18px) saturate(160%);border-radius:28px;padding:14px 14px 12px;margin-bottom:12px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.28),0 12px 30px rgba(0,0,0,.12);animation:rise .6s var(--d) var(--ease) both;transition:transform .18s var(--ease),background .2s}\nbutton.hl-card:active{transform:scale(.97);background:rgba(255,255,255,.26)}\n.hl-card.last{box-shadow:inset 0 0 0 2px rgba(255,255,255,.85),0 12px 30px rgba(0,0,0,.14)}\n.hl-card.off{opacity:.72}\n.hl-ch{display:flex;align-items:center;gap:11px}\n.hl-ch .hl-ic{width:44px;height:44px;border-radius:14px;margin:0;flex:0 0 44px}.hl-ch .hl-ic svg.i{width:26px;height:26px}\n.hl-ic.vata{color:#ff2d77}.hl-ic.machines{color:#007aff}\n.hl-ct{flex:1;min-width:0}.hl-ct b{display:block;font-size:19px;font-weight:700}.hl-ct small{font-size:13px;opacity:.85}\n.hl-go{display:inline-flex;align-items:center;gap:2px;font-size:13px;font-weight:600;background:rgba(255,255,255,.22);padding:6px 8px 6px 12px;border-radius:999px;white-space:nowrap}\n.hl-go svg.i{width:15px;height:15px;stroke-width:2.6}.hl-go.off{padding:6px 12px;gap:5px;opacity:.85}\n.hl-ps{margin-top:10px;display:flex;flex-direction:column;gap:2px}\n.hl-p{display:flex;align-items:center;gap:10px;padding:5px 2px}\n.hl-p .av{box-shadow:0 0 0 2px rgba(255,255,255,.55)}\n.hl-pn{flex:1;font-weight:600;font-size:16px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hl-pt{font-size:14px;opacity:.9;font-variant-numeric:tabular-nums;white-space:nowrap}\n.hl-none{font-size:15px;opacity:.75;padding:6px 2px 2px}\n.hl-cont{margin-top:8px;height:52px;border-radius:999px;background:#fff;color:#111;font-size:17px;font-weight:600;box-shadow:0 10px 26px rgba(0,0,0,.16);animation:rise .6s .6s var(--ease) both;transition:transform .15s var(--ease)}\n.hl-cont:active{transform:scale(.97)}\n.evening .hl-cont{color:#2b2a6b}\n/* заставка, пока приложение загружается */\n.hello.boot{justify-content:center;align-items:center;z-index:96;cursor:default}\n.hello.boot.out{animation:helloOut .45s var(--ease) both}\n.boot-in{position:relative;display:flex;flex-direction:column;align-items:center;gap:22px}\n.boot-logo .logo{width:92px;height:92px;border-radius:24px;box-shadow:0 18px 44px rgba(0,0,0,.25);animation:bootPulse 1.6s ease-in-out infinite}\n@keyframes bootPulse{50%{transform:scale(1.05)}}\n.boot-dots{display:flex;gap:8px}.boot-dots i{width:8px;height:8px;border-radius:50%;background:#fff;opacity:.4;animation:bdot 1s ease-in-out infinite}\n.boot-dots i:nth-child(2){animation-delay:.15s}.boot-dots i:nth-child(3){animation-delay:.3s}\n@keyframes bdot{50%{opacity:1;transform:translateY(-4px)}}\n@media (prefers-reduced-motion:reduce){.hl-bg i,.boot-logo .logo,.boot-dots i{animation:none!important}}\n/* калькулятор */\n.cw{background:var(--card);border-radius:22px;padding:12px;margin-bottom:10px}\n.cw-h{display:flex;align-items:center;gap:10px;margin-bottom:10px}.cw-h .t{font-weight:600;font-size:16px}.cw-h .s{font-size:13px;color:var(--sec)}\n.cchips{display:flex;flex-wrap:wrap;gap:7px}\n.cch{min-width:54px;padding:6px 8px 7px;border-radius:12px;background:var(--fill2);display:flex;flex-direction:column;align-items:center;line-height:1.1;position:relative;transition:transform .15s var(--ease),background .25s,opacity .25s}\n.cch:active{transform:scale(.94)}\n.cch .d{font-size:11px;color:var(--sec);font-weight:500}.cch b{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}\n.cch.w{background:var(--blue-t)}.cch.w b{color:var(--blue)}\n.cch.cut b{color:var(--red)}.cch .m{font-size:10.5px;font-weight:700;color:var(--red)}\n.cch.fut{background:none;box-shadow:inset 0 0 0 1.5px var(--fill3);opacity:.75}\n.cch.used{background:var(--green);opacity:1;box-shadow:none}.cch.used b,.cch.used .d,.cch.used .m{color:#fff}\n.cch.used::after{content:'';position:absolute;top:-5px;right:-5px;width:18px;height:18px;border-radius:50%;background:#fff url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2334c759' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E\") center/12px no-repeat;box-shadow:0 1px 4px rgba(0,0,0,.2);animation:pop .3s var(--ease)}\n.cxbox{background:#000;border-radius:28px;padding:14px 14px 16px;margin:16px 0 8px;color:#fff;box-shadow:0 14px 40px rgba(0,0,0,.18)}\n.cdisp{text-align:right;padding:6px 6px 10px;min-height:128px;display:flex;flex-direction:column;justify-content:flex-end}\n.chist{font-size:17px;color:#8e8e93;min-height:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.cexpr{font-size:64px;font-weight:300;line-height:1.08;letter-spacing:-1px;word-break:break-all;font-variant-numeric:tabular-nums;transition:font-size .15s}\n.clive{font-size:20px;color:#8e8e93;min-height:26px}\n.zp{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;background:#1c1c1e;border-radius:18px;padding:12px 16px;margin-bottom:14px;color:#fff;text-align:left}\n.zp span{display:block;font-size:13px;color:#8e8e93}.zp small{font-size:15px;color:#c7c7cc;white-space:nowrap;display:inline-flex;align-items:center;gap:6px}.zp small svg.i{width:15px;height:15px;color:#ff9f0a}\n.zp b{font-size:28px;font-weight:700;color:#30d158;font-variant-numeric:tabular-nums;white-space:nowrap}\n.zp:disabled{opacity:1}\n.ckeys{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}\n.ck{aspect-ratio:1;border-radius:50%;background:#333;color:#fff;font-size:34px;font-weight:400;display:flex;align-items:center;justify-content:center;transition:filter .12s,transform .12s;-webkit-tap-highlight-color:transparent;max-height:84px;justify-self:center;width:100%;max-width:84px}\n.ck:active{filter:brightness(1.6);transform:scale(.96)}\n.ck.fn{background:#a5a5a5;color:#000;font-size:28px}.ck.op{background:#ff9f0a;font-size:38px}\n.ck svg.i{width:32px;height:32px;stroke-width:1.8}\n</style>\n</head>\n<body>\n<div id=\"boot\" class=\"hello boot\"><div class=\"hl-bg\"><i></i><i></i><i></i></div><div class=\"boot-in\"><div class=\"boot-logo\"></div><div class=\"boot-dots\"><i></i><i></i><i></i></div></div></div>\n<script>(function(){var h=new Date().getHours()*60+new Date().getMinutes();document.getElementById('boot').className+=' '+(h<690?'morning':h>=1300||h<300?'evening':'day');})();</script>\n<div id=\"app\"></div>\n<div id=\"sheet\" class=\"sheet hidden\"><div class=\"sheet-bg\" data-close></div><div class=\"sheet-card\" id=\"sheet-card\"><div class=\"grab\" id=\"grab\"></div><div id=\"sheet-body\"></div></div></div>\n<div id=\"gate\" class=\"gate hidden\"></div>\n<div id=\"toast\"></div>\n<script>\n\"use strict\";\n// ================= иконки (SVG) =================\nconst ICONS = {\n  cal: '<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"3.2\"/><path d=\"M3.5 10h17M8 3v4M16 3v4\"/>',\n  doc: '<path d=\"M7.5 3.5H14l4.5 4.5v11a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-13.5a2 2 0 0 1 2-2z\"/><path d=\"M14 3.5V8h4.5M9 13h6M9 16.5h4\"/>',\n  chart: '<path d=\"M5 20v-8M10 20V5M15 20v-6M20 20V9\"/>',\n  gear: '<path d=\"M4 7h9M17 7h3M4 17h3M11 17h9\"/><circle cx=\"15\" cy=\"7\" r=\"2.2\"/><circle cx=\"9\" cy=\"17\" r=\"2.2\"/>',\n  chevL: '<path d=\"M15 4.5L7.5 12l7.5 7.5\"/>', chevR: '<path d=\"M9 4.5l7.5 7.5L9 19.5\"/>',\n  down: '<path d=\"M12 3.5v12M7 10.5l5 5 5-5M4.5 20h15\"/>',\n  check: '<path d=\"M5 12.5l4.5 4.5L19 7.5\"/>', plus: '<path d=\"M12 5v14M5 12h14\"/>', x: '<path d=\"M6.5 6.5l11 11M17.5 6.5l-11 11\"/>',\n  lock: '<rect x=\"5\" y=\"10.5\" width=\"14\" height=\"10\" rx=\"2.6\"/><path d=\"M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5\"/>',\n  camera: '<path d=\"M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z\"/><circle cx=\"12\" cy=\"13\" r=\"3.4\"/>',\n  people: '<circle cx=\"9\" cy=\"8\" r=\"3.3\"/><path d=\"M2.8 19.5c.6-3.3 3.1-5.2 6.2-5.2s5.6 1.9 6.2 5.2M15.5 4.9a3.2 3.2 0 0 1 0 6.2M17.5 14.6c1.9.6 3.1 2.3 3.5 4.9\"/>',\n  person: '<circle cx=\"12\" cy=\"8\" r=\"3.8\"/><path d=\"M4.5 20c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6\"/>',\n  clock: '<circle cx=\"12\" cy=\"12\" r=\"8.6\"/><path d=\"M12 7.3V12l3.2 2\"/>',\n  send: '<path d=\"M20.5 3.5L10 14M20.5 3.5l-6.3 17-4.2-6.5-6.5-4.2z\"/>',\n  trash: '<path d=\"M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5\"/>',\n  arrowR: '<path d=\"M4.5 12h15M13.5 6l6 6-6 6\"/>',\n  warn: '<path d=\"M10.3 4.2L2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z\"/><path d=\"M12 9.5v4.5M12 17.3v.01\"/>',\n  info: '<circle cx=\"12\" cy=\"12\" r=\"8.6\"/><path d=\"M12 11v5.5M12 7.7v.01\"/>',\n  list: '<path d=\"M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01\"/>',\n  logout: '<path d=\"M14.5 4h3.5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3.5M10 16l-4-4 4-4M6 12h10\"/>',\n  refresh: '<path d=\"M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4.5H15\"/>',\n  store: '<path d=\"M4 9.5L5.6 4.5h12.8L20 9.5M4.5 10v10h15V10M9.5 20v-5h5v5\"/><path d=\"M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0\"/>',\n  pencil: '<path d=\"M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4\"/>',\n  done: '<circle cx=\"12\" cy=\"12\" r=\"8.6\"/><path d=\"M8.2 12.3l2.6 2.6 5-5.2\"/>',\n  coin: '<circle cx=\"12\" cy=\"12\" r=\"8.6\"/><path d=\"M14.8 9.2c-.5-1-1.5-1.5-2.8-1.5-1.6 0-2.8.8-2.8 2.1 0 3 5.6 1.5 5.6 4.4 0 1.3-1.2 2.1-2.8 2.1-1.4 0-2.5-.6-2.9-1.6M12 6v1.7M12 16.3V18\"/>',\n  sun: '<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4\"/>',\n  moon: '<path d=\"M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z\"/>',\n  gallery: '<rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"3.2\"/><circle cx=\"9\" cy=\"9.5\" r=\"1.7\"/><path d=\"M4 17l4.6-4.6a1.6 1.6 0 0 1 2.3 0L15 16.5l1.6-1.6a1.6 1.6 0 0 1 2.3 0l1.6 1.6\"/>',\n  share: '<path d=\"M12 3.5v11M8 7.5l4-4 4 4\"/><path d=\"M8 10.5H6.5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H16\"/>',\n  plusSq: '<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"4\"/><path d=\"M12 8.5v7M8.5 12h7\"/>',\n  bell: '<path d=\"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0\"/>',\n  wifi: '<path d=\"M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.4-1.7M12 20h.01\"/>',\n  bot: '<rect x=\"4.5\" y=\"8\" width=\"15\" height=\"11\" rx=\"3.5\"/><path d=\"M12 4.5V8M9 13v1M15 13v1M2.5 12.5v3M21.5 12.5v3\"/>',\n  calc: '<rect x=\"5\" y=\"2.8\" width=\"14\" height=\"18.4\" rx=\"3.2\"/><path d=\"M8.3 7.3h7.4M8.6 11.6h.01M12 11.6h.01M15.4 11.6h.01M8.6 14.9h.01M12 14.9h.01M15.4 14.9v2.6M8.6 18.2h.01M12 18.2h.01\"/>',\n  scissors: '<circle cx=\"6.3\" cy=\"6.6\" r=\"2.6\"/><circle cx=\"6.3\" cy=\"17.4\" r=\"2.6\"/><path d=\"M8.5 8.1L20 16.8M8.5 15.9L20 7.2\"/>',\n  past: '<path d=\"M4 12a8 8 0 1 0 2.4-5.7M4 4.5V8h3.5\"/><path d=\"M12 8v4.4l3 1.8\"/>',\n  car: '<path d=\"M5 13l1.7-4.6A2 2 0 0 1 8.6 7h6.8a2 2 0 0 1 1.9 1.4L19 13\"/><rect x=\"3.5\" y=\"13\" width=\"17\" height=\"4.5\" rx=\"1.8\"/><circle cx=\"7.5\" cy=\"18.5\" r=\"1.6\"/><circle cx=\"16.5\" cy=\"18.5\" r=\"1.6\"/>',\n  cotton: '<path d=\"M12 21.5V14\"/><path d=\"M8.2 14.2a3.6 3.6 0 0 1-1-7A4.6 4.6 0 0 1 16 5.6a3.9 3.9 0 0 1 .3 8.6z\"/>',\n};\nconst ic = (n, cls = '') => `<svg class=\"i ${cls}\" viewBox=\"0 0 24 24\" aria-hidden=\"true\">${ICONS[n] || ''}</svg>`;\n\n// ================= утилиты =================\nconst $ = (s, r = document) => r.querySelector(s);\nconst esc = (s) => String(s ?? '').replace(/[&<>\"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]));\nconst MN = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];\nconst MG = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];\nconst WD = ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];\nconst dObj = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };\nconst iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');\nconst fmtDay = (s) => { const d = dObj(s); return d.getDate() + ' ' + MG[d.getMonth()]; };\nconst wd = (s) => WD[dObj(s).getDay()];\nconst fmtYm = (ym) => { const [y, m] = ym.split('-').map(Number); return MN[m - 1] + ' ' + y + ' г.'; };\nconst addMonths = (ym, n) => { let [y, m] = ym.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + String(m).padStart(2, '0'); };\nconst addDays = (s, n) => { const d = dObj(s); d.setDate(d.getDate() + n); return iso(d); };\nconst hrs = (n) => (Math.round((n || 0) * 100) / 100).toString().replace('.', ',') + ' ч';\nconst lastDay = (ym) => { const [y, m] = ym.split('-').map(Number); return ym + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'); };\nconst fmtTs = (ts) => { try { return new Date(ts.replace(' ', 'T') + 'Z').toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch { return ts; } };\nconst initials = (n) => String(n || '?').trim().split(/\\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();\n// размер: true/'sm' — маленький, 'xs' — в строке, 'lg' — в списке, 'xl' — шапка профиля\n// uid — если человек привязал Telegram, поверх инициалов загружается его аватарка (если фото скрыто — остаются инициалы)\nconst avatar = (name, color, size, uid) => {\n  const k = uid && S.ava && S.ava[uid];\n  return `<span class=\"av${size === true ? ' sm' : size ? ' ' + size : ''}\" style=\"background:${esc(color || '#8e8e93')}\">${esc(initials(name))}${k ? `<img src=\"/ava/${uid}/${k}\" alt=\"\" loading=\"lazy\" decoding=\"async\" onerror=\"this.remove()\">` : ''}</span>`;\n};\n\nconst S = {\n  me: null, today: null, ym: null, data: null, view: 'cal', filter: 'all', version: 0, sel: null, pick: new Set(),\n  adminTab: null, st: { mode: 'month', anchor: null, from: null, to: null, user: '' },\n  online: true, title: 'График смен', support: '',\n};\n// права текущего человека (их выдаёт руководитель); isAdmin = может управлять сменами\nconst can = (p) => !!(S.me && S.me.perms && S.me.perms.includes(p));\nconst isAdmin = () => can('shifts');\nconst hasAdminArea = () => ['shifts', 'users', 'reports_view', 'settings'].some(can);\nconst repDepts = () => ['machines', 'vata'].filter((d) => can('report_' + d));\nconst hasReportTab = () => repDepts().length > 0 || can('open_dept') || can('reports_view');\n\n// ================= Telegram Mini App =================\n// Если приложение открыто кнопкой из бота, Telegram передаёт подписанные данные (initData) — по ним входим без пароля\nconst TG = { init: '', wa: null };\n(() => {\n  try {\n    const h = location.hash;\n    if (h.includes('tgWebAppData=')) { TG.init = new URLSearchParams(h.slice(1).replace(/^[a-z]+&/, '')).get('tgWebAppData') || ''; sessionStorage.setItem('tgInit', TG.init); }\n    else TG.init = sessionStorage.getItem('tgInit') || '';\n    S.token = sessionStorage.getItem('tok') || null;\n  } catch {}\n})();\nconst inTG = () => !!TG.init;\nfunction setToken(t) { S.token = t || null; try { t ? sessionStorage.setItem('tok', t) : sessionStorage.removeItem('tok'); } catch {} }\nfunction loadTgScript() {\n  return new Promise((res) => {\n    if (!inTG()) return res();\n    const done = () => { clearTimeout(tm); res(); };\n    const tm = setTimeout(res, 2500);\n    const s = document.createElement('script');\n    s.src = 'https://telegram.org/js/telegram-web-app.js';\n    s.onload = () => {\n      TG.wa = window.Telegram && window.Telegram.WebApp;\n      if (TG.wa) {\n        try { TG.wa.ready(); TG.wa.expand(); if (TG.wa.disableVerticalSwipes) TG.wa.disableVerticalSwipes(); } catch {}\n        applyTgTheme(); TG.wa.onEvent('themeChanged', applyTgTheme);\n        TG.wa.BackButton.onClick(goBack);\n      }\n      done();\n    };\n    s.onerror = done;\n    document.head.appendChild(s);\n  });\n}\nfunction applyTgTheme() {\n  if (!TG.wa) return;\n  document.documentElement.dataset.theme = TG.wa.colorScheme === 'dark' ? 'dark' : 'light';\n  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f2f2f7';\n  try { TG.wa.setHeaderColor(bg); TG.wa.setBackgroundColor(bg); if (TG.wa.setBottomBarColor) TG.wa.setBottomBarColor(bg); } catch {}\n}\nfunction hap(kind) {\n  try {\n    if (TG.wa && TG.wa.HapticFeedback) { if (kind === 'tap') TG.wa.HapticFeedback.selectionChanged(); else TG.wa.HapticFeedback.notificationOccurred(kind === 'ok' ? 'success' : 'error'); }\n    else if (navigator.vibrate) navigator.vibrate(kind === 'err' ? [20, 40, 20] : kind === 'ok' ? 18 : 8);\n  } catch {}\n}\nfunction goBack() {\n  if (sheetOpen()) return closeSheet();\n  if (S.view === 'profile') return profileBack();\n  if (S.view === 'admin' && S.adminTab) { S.adminTab = null; return renderAdmin(); }\n}\nfunction updateBackBtn() {\n  if (!TG.wa) return;\n  const need = sheetOpen() || S.view === 'profile' || (S.view === 'admin' && !!S.adminTab);\n  try { need ? TG.wa.BackButton.show() : TG.wa.BackButton.hide(); } catch {}\n}\nfunction openTgLink(url) {\n  if (TG.wa && TG.wa.openTelegramLink) TG.wa.openTelegramLink(url);\n  else window.open(url, '_blank');\n}\n\n// ================= системные уведомления PWA (Web Push) =================\nconst b64uC = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');\nconst ub64uC = (s) => { const t = s.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(t + '='.repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0)); };\nconst pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;\n// Подписать это устройство. interactive=true — можно показать системный запрос разрешения (только по нажатию кнопки)\nasync function pushSetup(interactive) {\n  if (!pushOK()) return 'unsupported';\n  if (Notification.permission === 'denied') return 'denied';\n  if (Notification.permission !== 'granted') {\n    if (!interactive) return 'ask';\n    const p = await Notification.requestPermission();\n    if (p !== 'granted') return p === 'denied' ? 'denied' : 'ask';\n  }\n  const info = S.pushInfo || (S.pushInfo = await api('push/info'));\n  const reg = await navigator.serviceWorker.register('/sw.js');\n  await navigator.serviceWorker.ready;\n  let sub = await reg.pushManager.getSubscription();\n  if (sub && sub.options && sub.options.applicationServerKey && b64uC(sub.options.applicationServerKey) !== info.key) { await sub.unsubscribe().catch(() => {}); sub = null; }\n  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ub64uC(info.key) });\n  const j = sub.toJSON();\n  await api('push/subscribe', { endpoint: j.endpoint, keys: j.keys });\n  S.pushEndpoint = j.endpoint;\n  return 'ok';\n}\nconst NOTIF_LIST = [\n  ['people', 'var(--blue)', 'Кто-то взял смену', 'сразу видно, что время уже занято'],\n  ['bell', 'var(--green)', 'Освободилась смена', 'с кнопкой «Забрать» — кто первый, того и смена'],\n  ['store', 'var(--orange)', 'Отдел открыт', 'кто и во сколько открыл'],\n  ['cal', 'var(--purple)', 'Вас назначили или сняли', 'изменения в вашем графике'],\n  ['clock', 'var(--red)', 'Скоро смена', 'напоминание заранее и вечером накануне'],\n];\nfunction gateHtml(mode, err) {\n  const ios = isIOS(), android = /Android/i.test(navigator.userAgent);\n  const list = `<div class=\"group\">${NOTIF_LIST.map(([i, c, t, s2]) => `<div class=\"cell\"><span class=\"sq\" style=\"background:${c}\">${ic(i)}</span><div class=\"grow\"><div class=\"t\" style=\"font-weight:600;font-size:16px\">${t}</div><div class=\"s\">${s2}</div></div></div>`).join('')}</div>`;\n  const preview = `<div class=\"nprev\"><img src=\"/icon-192.png\" alt=\"\"><div><b>Освободилась смена</b><span>Пятница, 6 ноября, 16:00–22:00 — успейте забрать</span></div><em>сейчас</em></div>`;\n  const skip = can('settings') ? '<br><span class=\"skip\" id=\"g-skip\">Пропустить (только для руководителя)</span>' : '';\n  if (mode === 'ios') return `<div class=\"gate-in\"><div class=\"bell\">${ic('bell')}</div><h1>Установите приложение</h1>\n    <p class=\"sub\">На iPhone уведомления о сменах работают только из приложения на экране «Домой». Это займёт 10 секунд.</p>\n    <div class=\"group\">\n      <div class=\"cell\"><span class=\"sq\" style=\"background:var(--blue)\">${ic('share')}</span><div class=\"grow\"><div class=\"t\">1. Нажмите «Поделиться»</div><div class=\"s\">кнопка внизу экрана Safari</div></div></div>\n      <div class=\"cell\"><span class=\"sq\" style=\"background:var(--gray)\">${ic('plusSq')}</span><div class=\"grow\"><div class=\"t\">2. «На экран Домой» → «Добавить»</div><div class=\"s\">прокрутите список действий вниз</div></div></div>\n      <div class=\"cell\"><span class=\"sq\" style=\"background:var(--green)\">${ic('bell')}</span><div class=\"grow\"><div class=\"t\">3. Откройте приложение со значка</div><div class=\"s\">и разрешите уведомления</div></div></div>\n    </div><p class=\"hint-c\">Нужен iPhone с iOS 16.4 или новее</p>${skip}</div>`;\n  if (mode === 'denied') {\n    const how = ios ? ['Откройте «Настройки» iPhone', 'Уведомления → «Смены»', 'Включите «Допуск уведомлений»']\n      : android ? ['Нажмите и удерживайте значок приложения', '«О приложении» → «Уведомления»', 'Включите уведомления и вернитесь сюда']\n      : ['Нажмите на значок замка слева от адреса сайта', '«Уведомления» → «Разрешить»', 'Вернитесь сюда и нажмите «Проверить»'];\n    return `<div class=\"gate-in\"><div class=\"bell\" style=\"background:linear-gradient(135deg,#8e8e93,#636366)\">${ic('bell')}</div><h1>Уведомления заблокированы</h1>\n      <p class=\"sub\">Без них вы не узнаете, что смена освободилась или что вас назначили. Включите их в настройках:</p>\n      <div class=\"group\">${how.map((t, k) => `<div class=\"cell\"><span class=\"step-n\">${k + 1}</span><span class=\"grow t\" style=\"font-size:16px\">${t}</span></div>`).join('')}</div>\n      <button class=\"btn\" id=\"g-check\">${ic('refresh')}Я включил — проверить</button>${skip}</div>`;\n  }\n  return `<div class=\"gate-in\"><div class=\"bell\">${ic('bell')}</div><h1>Включите уведомления</h1>\n    <p class=\"sub\">Это обязательно: так вы первыми узнаете о свободных сменах и не пропустите свою.</p>\n    ${preview}${list}\n    ${err ? `<div class=\"note r\">${ic('warn')}<span>Не получилось включить: ${esc(err)}. Попробуйте ещё раз.</span></div>` : ''}\n    <button class=\"btn\" id=\"g-on\">${ic('bell')}Включить уведомления</button>\n    <p class=\"hint-c\" style=\"margin-top:10px\">Телефон спросит разрешение — нажмите «Разрешить»</p>\n    ${err ? '<br><span class=\"skip\" id=\"g-later\">Продолжить без уведомлений</span>' : skip}</div>`;\n}\nfunction showGate(mode, err) {\n  const g = $('#gate'); g.innerHTML = gateHtml(mode, err); g.classList.remove('hidden'); S.gate = mode;\n  const on = $('#g-on');\n  if (on) on.onclick = () => guard(on, async () => {\n    let r; try { r = await pushSetup(true); } catch (e) { return showGate('ask', e.message || 'ошибка браузера'); }\n    if (r === 'ok') { hideGate(); toast('Уведомления включены', 'ok'); api('push/test', {}).catch(() => {}); if (S.view === 'me') loadStats(); }\n    else showGate(r === 'denied' ? 'denied' : 'ask');\n  });\n  const ck = $('#g-check'); if (ck) ck.onclick = () => notifGate(true);\n  const sk = $('#g-skip') || $('#g-later'); if (sk) sk.onclick = () => { S.gateSkipped = true; hideGate(); };\n}\nfunction hideGate() { $('#gate').classList.add('hidden'); $('#gate').innerHTML = ''; S.gate = null; }\n// Проверка при каждом входе: если уведомления не включены — экран-требование\nasync function notifGate(manual) {\n  if (inTG() || !S.me) return; // в Telegram уведомления приходят от бота\n  try { S.pushInfo = await api('push/info'); } catch { return; }\n  let st;\n  try { st = await pushSetup(false); } catch (e) { st = 'error'; S.pushErr = e.message; }\n  if (st === 'ok') { if (S.gate) { hideGate(); if (manual) toast('Уведомления включены', 'ok'); } return; }\n  if (!S.pushInfo.required || S.gateSkipped) return;\n  if (st === 'unsupported') { if (isIOS() && !isStandalone()) showGate('ios'); return; } // старый браузер — пускаем\n  showGate(st === 'denied' ? 'denied' : 'ask', st === 'error' ? S.pushErr : '');\n}\ndocument.addEventListener('visibilitychange', () => { if (!document.hidden && S.gate) notifGate(true); });\n// нажали на уведомление, когда приложение уже открыто\nif ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'open') openDeep(new URL(e.data.url, location.origin)); });\nfunction openDeep(u) {\n  const d = u.searchParams.get('d'), sl = Number(u.searchParams.get('s')), v = u.searchParams.get('v') || 'cal';\n  const dp = u.searchParams.get('dept') || 'vata'; if (S.me && (S.me.depts || []).includes(dp) && dp !== S.dept) { S.dept = dp; S.data = null; S.msel = null; }\n  if (d && /^\\d{4}-\\d{2}-\\d{2}$/.test(d)) { S.ym = d.slice(0, 7); S.sel = d; S.pick = new Set(sl && u.searchParams.get('take') ? [sl] : []); }\n  if (S.me) showView(VIEWS.includes(v) && (v !== 'admin' || hasAdminArea()) ? v : 'cal');\n}\n\n// ================= PWA: установка, офлайн =================\nlet installEvt = null;\nconst isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;\nconst isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);\nwindow.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; renderInstall(); });\nwindow.addEventListener('appinstalled', () => { installEvt = null; toast('Приложение установлено на экран', 'ok'); renderInstall(); });\nif ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));\nwindow.addEventListener('online', () => { setOnline(true); poll(); });\nwindow.addEventListener('offline', () => setOnline(false));\nfunction installHidden() { try { return Number(localStorage.getItem('instHide') || 0) > Date.now(); } catch { return false; } }\nfunction renderInstall() {\n  const el = $('#install'); if (!el) return;\n  const can = !inTG() && !isStandalone() && !installHidden() && (installEvt || isIOS());\n  el.innerHTML = can ? `<div class=\"inst\">\n      <img src=\"/icon-192.png\" alt=\"\" width=\"52\" height=\"52\">\n      <div class=\"grow\"><b>Установите приложение</b><span>Запуск с экрана «Домой», работает даже без интернета</span></div>\n      <button class=\"btn sm\" id=\"inst-go\">Установить</button>\n      <button class=\"inst-x\" id=\"inst-x\" aria-label=\"Скрыть\">${ic('x')}</button></div>` : '';\n  if (!can) return;\n  $('#inst-x').onclick = () => { try { localStorage.setItem('instHide', String(Date.now() + 14 * 86400000)); } catch {} renderInstall(); };\n  $('#inst-go').onclick = async () => {\n    if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); if (r && r.outcome === 'accepted') installEvt = null; renderInstall(); return; }\n    openSheet(`<div style=\"display:flex;justify-content:center;margin:6px 0 12px\"><img src=\"/apple-touch-icon.png\" width=\"72\" height=\"72\" style=\"border-radius:16px\" alt=\"\"></div>\n      <div class=\"sh-t\">Добавить на экран «Домой»</div><div class=\"sh-s\">Три шага в Safari — и приложение будет открываться как обычное</div>\n      <div class=\"group\">\n        <div class=\"cell\"><span class=\"sq\" style=\"background:var(--blue)\">${ic('share')}</span><div class=\"grow\"><div class=\"t\">1. Нажмите «Поделиться»</div><div class=\"s\">кнопка внизу экрана Safari</div></div></div>\n        <div class=\"cell\"><span class=\"sq\" style=\"background:var(--gray)\">${ic('plusSq')}</span><div class=\"grow\"><div class=\"t\">2. «На экран Домой»</div><div class=\"s\">прокрутите список действий вниз</div></div></div>\n        <div class=\"cell\"><span class=\"sq\" style=\"background:var(--green)\">${ic('check')}</span><div class=\"grow\"><div class=\"t\">3. Нажмите «Добавить»</div><div class=\"s\">значок появится на экране телефона</div></div></div>\n      </div><button class=\"btn\" onclick=\"closeSheet()\">Понятно</button>`);\n  };\n}\nconst monthCacheKey = (ym) => `m:${S.me ? S.me.id : 0}:${S.dept === 'machines' ? 'M' : ''}${ym}`;\n\nasync function api(path, body) {\n  const opt = { credentials: 'same-origin', headers: {} };\n  if (S.token) opt.headers.authorization = 'Bearer ' + S.token; // для Telegram Web (там cookie в iframe не работают)\n  if (body instanceof FormData) { opt.method = 'POST'; opt.body = body; }\n  else if (body !== undefined) { opt.method = 'POST'; opt.headers['content-type'] = 'application/json'; opt.body = JSON.stringify(body); }\n  let r;\n  try { r = await fetch('/api/' + path, opt); } catch { setOnline(false); throw new Error('Нет связи с сервером. Проверьте интернет.'); }\n  setOnline(true);\n  let j = {};\n  try { j = await r.json(); } catch {}\n  if (r.status === 401 && !['login', 'setup', 'state', 'tg/webapp-auth'].includes(path)) { S.me = null; setToken(null); boot(); throw new Error(j.error || 'Нужно войти заново'); }\n  if (!r.ok) throw new Error(j.error || 'Ошибка ' + r.status);\n  return j;\n}\nfunction setOnline(v) { if (S.online === v) return; S.online = v; const el = $('#live'); if (el) { el.classList.toggle('off', !v); el.lastChild.textContent = v ? 'онлайн' : 'нет связи'; } }\n\nfunction toast(msg, type = 'inf') {\n  const t = document.createElement('div');\n  t.className = 'toast ' + type;\n  t.innerHTML = ic(type === 'ok' ? 'done' : type === 'err' ? 'warn' : 'info') + `<span>${esc(msg)}</span>`;\n  if (type === 'ok' || type === 'err') hap(type);\n  $('#toast').appendChild(t);\n  while ($('#toast').children.length > 3) $('#toast').firstChild.remove();\n  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, type === 'err' ? 4200 : 2600);\n}\n\n// ----- нижний лист (как в iOS) -----\nlet sheetTimer = null;\nfunction openSheet(html) {\n  clearTimeout(sheetTimer);\n  const s = $('#sheet');\n  $('#sheet-body').innerHTML = html;\n  s.classList.remove('hidden', 'closing');\n  $('#sheet-card').scrollTop = 0;\n  updateBackBtn();\n}\nfunction closeSheet() {\n  const s = $('#sheet'); if (s.classList.contains('hidden')) return;\n  s.classList.add('closing');\n  sheetTimer = setTimeout(() => { s.classList.add('hidden'); s.classList.remove('closing'); $('#sheet-body').innerHTML = ''; $('#sheet-card').style.transform = ''; updateBackBtn(); }, 250);\n}\nconst sheetOpen = () => !$('#sheet').classList.contains('hidden');\n$('#sheet').addEventListener('click', (e) => { if (e.target.hasAttribute('data-close')) closeSheet(); });\ndocument.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });\n(() => { // смахнуть лист вниз\n  const g = $('#grab'), card = $('#sheet-card'); let y0 = null;\n  g.addEventListener('pointerdown', (e) => { y0 = e.clientY; g.setPointerCapture(e.pointerId); card.style.transition = 'none'; });\n  g.addEventListener('pointermove', (e) => { if (y0 === null) return; const dy = Math.max(0, e.clientY - y0); card.style.transform = `translateY(${dy}px)`; });\n  const end = (e) => { if (y0 === null) return; const dy = e.clientY - y0; y0 = null; card.style.transition = 'transform .3s var(--ease)'; if (dy > 90) closeSheet(); else card.style.transform = ''; };\n  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);\n})();\nfunction askConfirm(title, text, okLabel, danger) {\n  return new Promise((res) => {\n    openSheet(`<div class=\"sh-t\">${esc(title)}</div>${text ? `<div class=\"sh-s\">${esc(text)}</div>` : '<div style=\"height:10px\"></div>'}\n      <div class=\"group\"><button class=\"cell center ${danger ? 'red' : 'blue'}\" id=\"cf-ok\"><b class=\"t\">${esc(okLabel)}</b></button></div>\n      <div class=\"group\"><button class=\"cell center blue\" id=\"cf-no\"><span class=\"t\">Отмена</span></button></div>`);\n    $('#cf-ok').onclick = () => { closeSheet(); res(true); };\n    $('#cf-no').onclick = () => { closeSheet(); res(false); };\n    $('#sheet').querySelector('.sheet-bg').addEventListener('click', () => res(false), { once: true });\n  });\n}\n\nasync function guard(btn, fn) {\n  if (btn) { if (btn.disabled) return; btn.disabled = true; btn.classList.add('busy-dots'); }\n  try { return await fn(); } catch (e) { toast(e.message, 'err'); } finally { if (btn) { btn.disabled = false; btn.classList.remove('busy-dots'); } }\n}\n\n// ----- сегменты -----\nfunction seg(id, items, value) {\n  const i = Math.max(0, items.findIndex(([v]) => v === value));\n  return `<div class=\"segc\" id=\"${id}\" style=\"--n:${items.length};--i:${i}\">${items.map(([v, t], k) => `<button data-v=\"${v}\" class=\"${k === i ? 'on' : ''}\">${t}</button>`).join('')}</div>`;\n}\nfunction onSeg(id, fn) {\n  const el = document.getElementById(id); if (!el) return;\n  el.onclick = (e) => {\n    const b = e.target.closest('button'); if (!b) return;\n    const bs = [...el.querySelectorAll('button')];\n    el.style.setProperty('--i', bs.indexOf(b));\n    bs.forEach((x) => x.classList.toggle('on', x === b));\n    fn(b.dataset.v);\n  };\n}\n\n// ================= вход =================\nconst LOGO = `<svg class=\"logo\" viewBox=\"0 0 84 84\"><defs><linearGradient id=\"lg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#4aa5ff\"/><stop offset=\"1\" stop-color=\"#006ee6\"/></linearGradient></defs><rect width=\"84\" height=\"84\" rx=\"20\" fill=\"url(#lg)\"/><g fill=\"none\" stroke=\"#fff\" stroke-width=\"4.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"19\" y=\"23\" width=\"46\" height=\"40\" rx=\"8\"/><path d=\"M19 35h46M31 17v10M53 17v10\"/><path d=\"M32 49l6 6 13-13\" stroke-width=\"5\"/></g></svg>`;\nconst VIEWS = ['cal', 'rep', 'me', 'calc', 'admin'];\nfunction inviteToken() {\n  const m = location.pathname.match(/^\\/i\\/([0-9a-f]{40})$/);\n  if (m) return m[1];\n  let sp = '';\n  try { sp = (TG.wa && TG.wa.initDataUnsafe && TG.wa.initDataUnsafe.start_param) || new URLSearchParams(TG.init).get('start_param') || ''; } catch {}\n  if (sp === 'm' && !S.spDone) { S.spDone = true; S.wantDept = 'machines'; } // кнопка «Открыть график» из группы Машинок\n  const t = sp.match(/^inv_([0-9a-f]{40})$/);\n  return t ? t[1] : null;\n}\n\n// ================= страница приглашения =================\nasync function renderInvite(token) {\n  stopPolling();\n  let info;\n  try { info = await api('invite?token=' + token); }\n  catch (e) {\n    S.invDone = true;\n    $('#app').innerHTML = `<div class=\"inv view\"><div class=\"inv-hero\">${LOGO}<h1>Ссылка не работает</h1><p>${esc(e.message)}</p><button class=\"btn\" id=\"inv-home\">Открыть приложение</button></div></div>`;\n    $('#inv-home').onclick = () => { history.replaceState(null, '', '/'); boot(); };\n    return;\n  }\n  const first = info.name.split(' ')[0];\n  const canBook = info.perms.includes('book');\n  const steps = canBook ? [\n    ['cal', 'Откройте «Календарь» и выберите день', 'Синяя точка — смена свободна, зелёная — ваша.'],\n    ['check', 'Нажмите свободное время', 'Можно выбрать оба отрезка — получится полный день 12 часов.'],\n    ['done', 'Нажмите «Забрать»', 'Смена сразу ваша: время зачёркивается и становится зелёным.'],\n    ['people', 'Кто первым нажал — того и смена', 'Двоим одно время не достанется: второй сразу увидит, что занято.'],\n    ['bell', 'Бот напомнит о смене', 'И сообщит, если освободится смена или вас назначат.'],\n  ] : [\n    ['cal', 'Откройте «Календарь»', 'Ваши смены — зелёные, смены коллег — синие.'],\n    ['people', 'Смены вам назначает руководитель', 'Как только он назначит — смена появится у вас.'],\n    ['bell', 'Бот пришлёт уведомление', 'О новой смене и перед её началом.'],\n  ];\n  if (info.perms.includes('cancel')) steps.push(['x', 'Не можете выйти? Отмените', 'Нажмите на свою смену → «Отменить». Время освободится для других.']);\n  if (info.perms.some((p) => p.startsWith('report_'))) steps.push(['doc', 'Отчёт — во вкладке «Отчёт»', 'Цифры «в период» и итоги считаются сами.']);\n  steps.push(['plusSq', 'Установите на экран «Домой»', 'Приложение будет открываться одним нажатием, как обычное.']);\n  $('#app').innerHTML = `<div class=\"inv view\">\n    <div class=\"inv-hero\">${LOGO}\n      ${info.inviter ? `<div class=\"inv-who\">${avatar(info.inviter, '#8e8e93', 'xs')}${esc(info.inviter)} приглашает вас</div>` : ''}\n      <h1>${esc(first)}, добро пожаловать!</h1>\n      <p>Это «${esc(info.title)}» — здесь вы выбираете смены, видите свои часы${info.perms.some((p) => p.startsWith('report_')) ? ' и отправляете отчёты' : ''}. Профиль уже создан — ничего вводить не нужно.</p>\n      <button class=\"btn\" id=\"inv-go\">${ic('arrowR')}Войти и начать</button>\n      ${info.bot && !inTG() ? `<div style=\"height:10px\"></div><button class=\"btn tint\" id=\"inv-tgo\">${ic('send')}Открыть в Telegram</button>` : ''}\n    </div>\n    <div class=\"gh\">Как это работает — смотрите</div>\n    <div class=\"demo\" id=\"demo\">\n      <div class=\"phone\"><div class=\"notch\"></div><div class=\"scr\">\n        <div class=\"d-toast\" id=\"dtoast\">${ic('done')}<span>Смена закреплена за вами</span></div>\n        <div class=\"d-push\" id=\"dpush\"><b>${ic('bot')}Бот графика</b><span id=\"dpush-t\">Скоро смена — через 60 минут</span></div>\n        <div class=\"d-title\">Ноябрь</div>\n        <div class=\"d-card\"><div class=\"d-wk\"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div>\n          <div class=\"d-days\">${[3, 4, 5, 6, 7, 8, 9].map((n) => `<span id=\"dd${n}\">${n}</span>`).join('')}</div></div>\n        <div class=\"d-rows\">\n          <div class=\"dr\" id=\"dr1\"><span class=\"bx\">${ic('check')}</span><span class=\"tm\" id=\"dr1t\">10:00 – 16:00</span><em id=\"dr1e\">Свободно</em></div>\n          <div class=\"dr\" id=\"dr2\"><span class=\"bx\">${ic('check')}</span><span class=\"tm\">16:00 – 22:00</span><em id=\"dr2e\">Свободно</em></div>\n        </div>\n        <div class=\"d-btn\" id=\"dbtn\">Выберите время</div>\n      </div><div class=\"finger\" id=\"finger\"></div></div>\n      <div class=\"demo-cap\"><b id=\"dstep\">1</b><span id=\"dcap\">Выберите день</span></div>\n      <div class=\"demo-dots\" id=\"ddots\"></div>\n    </div>\n    <div class=\"gh\">Коротко по шагам</div>\n    <div class=\"group\">${steps.map(([i, t, sub], k) => `<div class=\"cell\"><span class=\"step-n\">${k + 1}</span><div class=\"grow\"><div class=\"t\" style=\"font-weight:600;font-size:16px\">${esc(t)}</div><div class=\"s\">${esc(sub)}</div></div></div>`).join('')}</div>\n    <div class=\"gh\">Что вам доступно</div>\n    <div class=\"group\">${info.can.map((t) => `<div class=\"cell\"><span style=\"color:var(--green)\">${ic('done')}</span><span class=\"grow t\" style=\"font-size:16px\">${esc(t)}</span></div>`).join('')}\n      ${info.cannot.filter((t) => !/Приглашать|Настройки|удалять все|Назначать, переносить|часы всех/.test(t) || info.perms.length > 6).slice(0, 3).map((t) => `<div class=\"cell\"><span style=\"color:var(--ter)\">${ic('x')}</span><span class=\"grow t\" style=\"font-size:16px;color:var(--sec)\">${esc(t)}</span></div>`).join('')}</div>\n    <button class=\"btn\" id=\"inv-go2\">${ic('arrowR')}Войти и начать</button>\n    <p class=\"hint-c\" style=\"margin-top:12px\">Ссылка личная — не пересылайте её другим</p>\n  </div>`;\n  const go = (btn) => guard(btn, async () => {\n    const r = await api('invite/accept', { token, initData: TG.init || undefined });\n    setToken(r.token); S.invDone = true; S.demoRun = null; S.tgTried = true;\n    history.replaceState(null, '', '/'); S.view = 'cal';\n    await boot();\n    toast(`${first}, вы в команде!` + (r.linked ? ' Telegram подключён.' : ''), 'ok');\n  });\n  $('#inv-go').onclick = (e) => go(e.currentTarget);\n  $('#inv-go2').onclick = (e) => go(e.currentTarget);\n  const tgo = $('#inv-tgo'); if (tgo) tgo.onclick = () => openTgLink(`https://t.me/${info.bot}?startapp=inv_${token}`);\n  runDemo(canBook);\n}\n\n// Анимация «как забрать смену»: палец нажимает по экрану телефона\nasync function runDemo(canBook) {\n  const D = $('#demo'); if (!D) return;\n  const run = (S.demoRun = Symbol('demo'));\n  const alive = () => S.demoRun === run && document.body.contains(D);\n  const wait = (ms) => new Promise((r) => setTimeout(r, ms));\n  const $d = (id) => D.querySelector('#' + id);\n  const phone = D.querySelector('.phone'), finger = $d('finger');\n  const total = canBook ? 5 : 3;\n  $d('ddots').innerHTML = '<i></i>'.repeat(total);\n  const cap = (n, t) => { $d('dstep').textContent = n; const c = $d('dcap'); c.textContent = t; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; D.querySelectorAll('#ddots i').forEach((x, k) => x.classList.toggle('on', k === n - 1)); };\n  const moveTo = async (el) => {\n    const pr = phone.getBoundingClientRect(), r = el.getBoundingClientRect();\n    finger.style.transform = `translate(${r.left - pr.left + r.width / 2 - 15}px, ${r.top - pr.top + r.height / 2 - 15}px)`;\n    await wait(700);\n  };\n  const tap = async (el) => { await moveTo(el); finger.classList.remove('tap'); void finger.offsetWidth; finger.classList.add('tap'); await wait(260); };\n  while (alive()) {\n    D.classList.remove('day');\n    D.querySelectorAll('.d-days span').forEach((x) => x.classList.remove('sel'));\n    ['dr1', 'dr2'].forEach((id) => $d(id).className = 'dr');\n    $d('dr1t').textContent = '10:00 – 16:00'; $d('dr1e').textContent = 'Свободно'; $d('dr2e').textContent = 'Свободно';\n    $d('dbtn').className = 'd-btn'; $d('dbtn').textContent = canBook ? 'Выберите время' : 'Смены назначает руководитель';\n    $d('dtoast').classList.remove('show'); $d('dpush').classList.remove('show');\n    finger.style.opacity = 1; finger.style.transform = 'translate(200px, 360px)';\n    await wait(500); if (!alive()) break;\n    cap(1, 'Откройте «Календарь» и выберите день'); await wait(500);\n    await tap($d('dd5')); $d('dd5').classList.add('sel'); D.classList.add('day'); await wait(900); if (!alive()) break;\n    if (canBook) {\n      cap(2, 'Нажмите свободное время — оба отрезка = 12 часов');\n      await tap($d('dr1')); $d('dr1').classList.add('pk'); $d('dr1e').textContent = 'Выбрано'; $d('dbtn').classList.add('on'); $d('dbtn').textContent = 'Забрать 10:00–16:00 · 6 ч'; await wait(650);\n      await tap($d('dr2')); $d('dr2').classList.add('pk'); $d('dr2e').textContent = 'Выбрано'; $d('dbtn').textContent = 'Забрать 10:00–22:00 · 12 ч'; await wait(1000); if (!alive()) break;\n      cap(3, 'Нажмите «Забрать» — смена ваша');\n      await tap($d('dbtn')); $d('dbtn').classList.add('press'); await wait(150); $d('dbtn').classList.remove('press');\n      $d('dr2').classList.add('gone'); $d('dr1').className = 'dr tk'; $d('dr1t').textContent = '10:00 – 22:00'; $d('dr1e').textContent = 'Вы · 12 ч';\n      $d('dbtn').className = 'd-btn'; $d('dbtn').textContent = 'Все смены на этот день заняты';\n      await wait(350); $d('dtoast').classList.add('show'); await wait(1700); $d('dtoast').classList.remove('show'); if (!alive()) break;\n      cap(4, 'Кто первым нажал — того и смена. Коллеги видят: занято');\n      finger.style.opacity = 0; await wait(2200); if (!alive()) break;\n      cap(5, 'Бот напомнит о смене и сообщит о свободных');\n      $d('dpush-t').textContent = 'Скоро смена — через 60 минут. 10:00–22:00';\n      $d('dpush').classList.add('show'); await wait(2600); $d('dpush').classList.remove('show');\n    } else {\n      cap(2, 'Руководитель назначает вам смену');\n      finger.style.opacity = 0;\n      $d('dpush-t').textContent = 'Вас назначили на смену: 10:00–16:00'; $d('dpush').classList.add('show'); await wait(1300);\n      $d('dr1').className = 'dr tk'; $d('dr1e').textContent = 'Вы · 6 ч'; await wait(1500); $d('dpush').classList.remove('show'); if (!alive()) break;\n      cap(3, 'Перед сменой бот напомнит');\n      $d('dpush-t').textContent = 'Скоро смена — через 60 минут'; $d('dpush').classList.add('show'); await wait(2400); $d('dpush').classList.remove('show');\n    }\n    await wait(900);\n  }\n}\nfunction initialView() {\n  const q = new URLSearchParams(location.search).get('v');\n  const h = (location.hash.match(/^#(cal|rep|me|calc|admin)\\b/) || [])[1];\n  return VIEWS.includes(q) ? q : h || null;\n}\nlet tgReady = null;\nfunction hideBoot() { const b = document.getElementById('boot'); if (!b || b.classList.contains('out')) return; b.classList.add('out'); setTimeout(() => b.remove(), 500); }\nasync function boot() {\n  stopPolling();\n  { const bl = document.querySelector('#boot .boot-logo'); if (bl && !bl.innerHTML) bl.innerHTML = LOGO; }\n  applyLayout();\n  if (!tgReady) tgReady = loadTgScript();\n  await tgReady;\n  if (!S.routed) {\n    S.routed = true; const v = initialView(); if (v) S.view = v;\n    const q = new URLSearchParams(location.search), d = q.get('d');\n    if (d && /^\\d{4}-\\d{2}-\\d{2}$/.test(d)) { S.ym = d.slice(0, 7); S.sel = d; if (q.get('take') && q.get('s')) S.pick = new Set([Number(q.get('s'))]); }\n    if (q.get('dept')) S.wantDept = q.get('dept');\n  }\n  // ссылка-приглашение: /i/<код> в браузере или startapp=inv_<код> в Telegram\n  const inv = inviteToken();\n  if (inv && !S.invDone) { hideBoot(); return renderInvite(inv); }\n  let st;\n  try { st = await api('state'); } catch (e) { hideBoot(); $('#app').innerHTML = `<div class=\"auth\">${LOGO}<h1>Нет связи</h1><p class=\"sub\">${esc(e.message)}</p><button class=\"btn\" onclick=\"boot()\">Повторить</button></div>`; return; }\n  if (st.title) { S.title = st.title; document.title = st.title; }\n  S.support = st.support_note || ''; S.bot = st.bot || '';\n  // Внутри Telegram: пробуем войти автоматически по подписи Telegram (владелец входит даже в новую систему)\n  if (!st.user && inTG() && !S.tgTried) {\n    S.tgTried = true;\n    try { const r = await api('tg/webapp-auth', { initData: TG.init }); if (r.ok) { setToken(r.token); return boot(); } S.tgName = r.first_name || ''; } catch {}\n  }\n  if (st.setup_needed) { hideBoot(); return renderSetup(); }\n  if (!st.user) { hideBoot(); return renderLogin(); }\n  S.todayStaff = st.today_staff || null;\n  S.me = st.user; S.today = st.today;\n  S.tz = st.tz || S.tz; S.rate = st.rate || S.rate || 208; S.ava = { ...(S.ava || {}), ...(st.ava || {}) }; S.myToday = st.my_today || [];\n  S.mconf = st.m || S.mconf;\n  { // отдел: Вата или Машинки. Кто работает в обоих (и руководители) — выбирает при входе, выбор запоминается\n    const ds = S.me.depts || ['vata']; let saved = null; try { saved = localStorage.getItem('dept'); } catch {}\n    const want = S.wantDept || S.dept || saved; S.wantDept = null;\n    S.dept = ds.includes(want) ? want : ds[0];\n  }\n  if ((S.view === 'admin' && !hasAdminArea()) || (S.view === 'rep' && !hasReportTab())) S.view = 'cal';\n  // Вошли паролем внутри Telegram — привязываем Telegram, чтобы в следующий раз вход был автоматическим\n  if (inTG() && !S.me.tg_id && !S.tgLinkTried) {\n    S.tgLinkTried = true;\n    api('tg/webapp-link', { initData: TG.init }).then(() => { S.me.tg_id = 1; toast('Telegram привязан — дальше вход будет автоматическим', 'ok'); }).catch(() => {});\n  }\n  if (!S.ym) S.ym = S.today.slice(0, 7);\n  if (!S.sel) S.sel = S.today;\n  if (!S.st.anchor) S.st.anchor = S.today;\n  renderShell();\n  greet();\n  await showView(S.view);\n  startPolling();\n  notifGate();\n}\nfunction renderLogin() {\n  $('#app').innerHTML = `<form class=\"auth view\" id=\"f\">${LOGO}\n    <h1>${esc(S.title)}</h1><p class=\"sub\">Войдите, чтобы выбирать смены и отправлять отчёты</p>\n    <div class=\"group\"><label class=\"cell\"><input class=\"wide\" name=\"login\" placeholder=\"Логин\" autocomplete=\"username\" autocapitalize=\"none\" required></label>\n    <label class=\"cell\"><input class=\"wide\" name=\"password\" type=\"password\" placeholder=\"Пароль\" autocomplete=\"current-password\" required></label></div>\n    <button class=\"btn\">Войти</button>\n    <p class=\"sub\" style=\"margin:14px 0\">${inTG() ? `${S.tgName ? esc(S.tgName) + ', в' : 'В'}ойдите один раз — дальше Telegram будет входить автоматически` : 'Логин и пароль выдаёт руководитель'}</p>\n    ${S.support ? `<div class=\"support\">${ic('warn')}<span>${esc(S.support)}</span></div>` : ''}</form>`;\n  $('#f').onsubmit = (e) => { e.preventDefault(); const f = e.target; guard(f.querySelector('.btn'), async () => { const r = await api('login', { login: f.login.value, password: f.password.value }); setToken(r.token); boot(); }); };\n}\nfunction renderSetup() {\n  $('#app').innerHTML = `<form class=\"auth view\" id=\"f\">${LOGO}\n    <h1>Первый запуск</h1><p class=\"sub\">Создайте учётную запись руководителя. Сотрудников добавите потом.</p>\n    <div class=\"group\"><label class=\"cell\"><input class=\"wide\" name=\"name\" placeholder=\"Ваше имя\" required></label>\n    <label class=\"cell\"><input class=\"wide\" name=\"login\" placeholder=\"Логин (латиница)\" autocapitalize=\"none\" required></label>\n    <label class=\"cell\"><input class=\"wide\" name=\"password\" type=\"password\" placeholder=\"Пароль (от 4 символов)\" autocomplete=\"new-password\" required></label></div>\n    <button class=\"btn\">Создать и войти</button></form>`;\n  $('#f').onsubmit = (e) => { e.preventDefault(); const f = e.target; guard(f.querySelector('.btn'), async () => { const r = await api('setup', { name: f.name.value, login: f.login.value, password: f.password.value }); setToken(r.token); boot(); }); };\n}\nasync function logout() { if (!(await askConfirm('Выйти из аккаунта?', '', 'Выйти', true))) return; try { await api('logout', {}); } catch {} setToken(null); S.tgTried = true; S.me = null; S.data = null; boot(); }\n\n// ================= каркас =================\nfunction renderShell() {\n  const tabs = [['cal', 'cal', 'Календарь']];\n  if (hasReportTab()) tabs.push(['rep', 'doc', 'Отчёт']);\n  tabs.push(['me', 'chart', can('see_hours_all') ? 'Часы' : 'Мои часы']);\n  tabs.push(['calc', 'calc', 'Калькулятор']);\n  if (hasAdminArea()) tabs.push(['admin', 'gear', 'Управление']);\n  const btns = tabs.map(([k, i, t]) => `<button class=\"tab\" data-v=\"${k}\">${ic(i)}<span>${t}</span></button>`).join('');\n  // Телефон: одна колонка + нижнее меню. Компьютер: слева панель управления, справа большой календарь.\n  $('#app').innerHTML = `\n  <div class=\"side\" id=\"side\">\n    <header class=\"nav\" id=\"nav\"><div class=\"nav-in\"><div class=\"nav-l\" id=\"nav-l\"></div><div class=\"nav-t\" id=\"nav-t\"></div><div class=\"nav-r\" id=\"nav-r\"></div></div></header>\n    <div class=\"snav\" id=\"snav\">${btns}</div>\n    <main id=\"main\"></main>\n  </div>\n  <section class=\"calpane\" id=\"calpane\"></section>\n  <nav class=\"tabbar\"><div class=\"tabbar-in\" id=\"tabs\">${btns}</div></nav>`;\n  const onTab = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v === S.view) { toTop(true); if (S.view === 'admin' && S.adminTab) { S.adminTab = null; renderAdmin(); } return; } showView(b.dataset.v); };\n  $('#tabs').onclick = onTab; $('#snav').onclick = onTab;\n  $('#side').addEventListener('scroll', () => $('#nav').classList.toggle('scrolled', $('#side').scrollTop > 30), { passive: true });\n}\n// ----- раскладка: телефон / компьютер -----\nconst DESK_MQ = matchMedia('(min-width: 1100px)');\nconst DESK = () => document.body.classList.contains('desk');\nfunction applyLayout() { const was = DESK(); document.body.classList.toggle('desk', DESK_MQ.matches); return was !== DESK(); }\nDESK_MQ.addEventListener('change', () => { if (applyLayout() && S.me) { renderShell(); showView(S.view === 'profile' ? 'cal' : S.view); } });\nfunction toTop(smooth) { const el = DESK() ? $('#side') : window; if (el) el.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' }); }\nfunction setNav(title, left = '', right = '') {\n  $('#nav-t').textContent = title;\n  // в Telegram «Назад» — это системная кнопка Telegram, свою не дублируем\n  $('#nav-l').innerHTML = TG.wa && /profileBack|adminTab=null/.test(left) ? '' : left;\n  $('#nav-r').innerHTML = right;\n  updateBackBtn();\n}\nwindow.addEventListener('scroll', () => { const n = $('#nav'); if (n) n.classList.toggle('scrolled', window.scrollY > 30); }, { passive: true });\n\n// анимация появления — только при первом показе экрана, а не при каждом автообновлении\nfunction viewCls(key) { const c = S.lastView === key ? '' : 'view'; S.lastView = key; return c; }\nasync function showView(v) {\n  S.view = v; S.lastView = null;\n  try { if (!inTG() || !location.hash.includes('tgWebAppData')) history.replaceState(null, '', v === 'cal' ? '/' : '/?v=' + v); } catch {}\n  document.querySelectorAll('.tab[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v));\n  toTop();\n  if (DESK() && v !== 'cal') { if (!S.data || S.data.ym !== S.ym) loadMonth(); else renderCalPane(); }\n  if (v === 'cal') {\n    if (DESK()) setNav('День');\n    else setNav(calTitle(), `<button class=\"nbtn\" onclick=\"goToday()\">Сегодня</button>`, `<button class=\"nbtn\" onclick=\"exportXlsx(this)\" aria-label=\"Скачать Excel\">${ic('down')}</button>`);\n    $('#main').innerHTML = calSkeleton(); bindDeptSeg(); await loadMonth();\n  }\n  else if (v === 'me') { setNav(can('see_hours_all') ? 'Часы' : 'Мои часы'); $('#main').innerHTML = '<div class=\"empty\">Загрузка…</div>'; await loadStats(); }\n  else if (v === 'admin') { await renderAdmin(); }\n  else if (v === 'calc') { setNav('Калькулятор часов'); await renderCalcView(); }\n  else if (v === 'rep') { setNav('Отчёт'); await renderReport(); }\n}\n\n// ================= отделы =================\nconst DEPT_OPTS = [['vata', 'Вата'], ['machines', 'Машинки'], ['both', 'Оба']];\nconst DEPT_NAMES = { vata: 'Вата', machines: 'Машинки', both: 'Вата и Машинки' };\nconst multiDept = () => !!(S.me && (S.me.depts || []).length > 1);\nconst DEPT_T = { vata: 'Вата', machines: 'Машинки' };\nconst calTitle = () => DEPT_T[S.dept] || 'Календарь';\nconst deptSeg = () => multiDept() ? `<div class=\"dseg\">${seg('dept-seg', [['vata', `${ic('cotton')}Вата`], ['machines', `${ic('car')}Машинки`]], S.dept)}</div>` : '';\nfunction setDept(d) {\n  if (!(S.me.depts || []).includes(d) || d === S.dept) return;\n  S.dept = d; try { localStorage.setItem('dept', d); } catch {}\n  S.data = null; S.pick.clear(); S.msel = null; S.idx = {}; hap('tap');\n  if (S.view === 'cal') showView('cal'); else if (DESK()) loadMonth();\n}\nfunction bindDeptSeg() { onSeg('dept-seg', (v) => setDept(v)); }\n\n// ================= календарь =================\nfunction calSkeleton() {\n  const isM = S.dept === 'machines';\n  if (DESK()) return `<div class=\"view\"><h1 class=\"lt\">${calTitle()}</h1>${deptSeg()}\n  <div id=\"install\"></div><div id=\"offline\"></div>\n  <div class=\"calc\" id=\"day\"><div class=\"empty\">Загрузка…</div></div>\n  ${isM ? '' : '<div class=\"gh\">Показывать в календаре</div><div class=\"chips\" id=\"filter\"></div>'}\n  <div class=\"gh\">Месяц</div><div class=\"stats\" id=\"summary\"></div>\n  <div style=\"text-align:center;margin-top:6px\"><span class=\"live\" id=\"live\"><i></i>онлайн</span></div></div>`;\n  return `<div class=\"view\"><h1 class=\"lt\">${calTitle()}</h1>${deptSeg()}\n  <div id=\"install\"></div><div id=\"offline\"></div>\n  <div class=\"calc\">\n    <div class=\"cal-h\"><button class=\"nbtn\" onclick=\"shiftMonth(-1)\" aria-label=\"Предыдущий месяц\">${ic('chevL')}</button><b id=\"mtitle\">${fmtYm(S.ym)}</b><button class=\"nbtn\" onclick=\"shiftMonth(1)\" aria-label=\"Следующий месяц\">${ic('chevR')}</button></div>\n    <div class=\"wds\"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div>\n    <div class=\"cal-g\" id=\"grid\"></div>\n  </div>\n  <div class=\"calc\" id=\"day\"><div class=\"empty\">Загрузка…</div></div>\n  <div class=\"gh\">${isAdmin() ? 'Месяц' : 'Мой месяц'}</div><div class=\"stats\" id=\"summary\"></div>\n  ${isM ? '' : '<div class=\"gh\">Показывать в календаре</div><div class=\"chips\" id=\"filter\"></div>'}\n  <div style=\"text-align:center\"><span class=\"live\" id=\"live\"><i></i>онлайн</span></div></div>`;\n}\nasync function shiftMonth(n) {\n  S.ym = addMonths(S.ym, n);\n  S.sel = S.today.slice(0, 7) === S.ym ? S.today : S.ym + '-01';\n  S.pick.clear(); S.anim = S.paneAnim = n > 0 ? 'fromR' : 'fromL';\n  const mt = $('#mtitle'); if (mt) mt.textContent = fmtYm(S.ym);\n  await loadMonth();\n}\nasync function goToday() {\n  S.pick.clear();\n  if (S.today.slice(0, 7) !== S.ym) { S.anim = S.paneAnim = S.today.slice(0, 7) > S.ym ? 'fromR' : 'fromL'; S.ym = S.today.slice(0, 7); S.sel = S.today; const t = $('#mtitle'); if (t) t.textContent = fmtYm(S.ym); await loadMonth(); }\n  else { S.sel = S.today; if (S.view === 'cal') renderCal(); else if (DESK()) showView('cal'); renderCalPane(); }\n  const d = $('#day'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });\n}\nasync function loadMonth() {\n  const dept = S.dept;\n  try {\n    const d = await api((dept === 'machines' ? 'mmonth?ym=' : 'month?ym=') + S.ym);\n    if (d.ym !== S.ym || dept !== S.dept) return;\n    useMonth(d, false);\n    try { localStorage.setItem(monthCacheKey(S.ym), JSON.stringify({ at: Date.now(), d })); } catch {}\n  } catch (e) {\n    // нет сети — показываем последний сохранённый вариант месяца\n    let c = null; try { c = JSON.parse(localStorage.getItem(monthCacheKey(S.ym)) || 'null'); } catch {}\n    if (c && c.d) useMonth(c.d, c.at); else toast(e.message, 'err');\n  }\n}\nfunction useMonth(d, cachedAt) {\n  if ((d.dept || 'vata') !== S.dept) return;\n  S.data = d; if (!cachedAt) S.version = d.version; S.today = S.today || d.today;\n  if (d.ava) S.ava = { ...(S.ava || {}), ...d.ava }; if (d.rate) S.rate = d.rate;\n  if (!cachedAt) S.today = d.today;\n  S.offlineAt = cachedAt || null;\n  S.idx = {}; d.shifts.forEach((s) => (S.idx[s.date + '|' + s.slot_type_id] = s));\n  if (!S.sel || S.sel.slice(0, 7) !== S.ym) S.sel = S.today.slice(0, 7) === S.ym ? S.today : S.ym + '-01';\n  if (DESK()) renderCalPane();\n  if (S.view === 'cal') {\n    renderCal(); renderInstall();\n    const o = $('#offline');\n    if (o) o.innerHTML = cachedAt ? `<div class=\"note r\">${ic('wifi')}<span>Нет сети — показан сохранённый график от ${new Date(cachedAt).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Забрать смену можно, когда связь вернётся.</span></div>` : '';\n  }\n}\n\n// Склейка: подряд идущие смены одного сотрудника в один день = одна карточка (6 + 6 = 12 ч)\nfunction dayGroups(date) {\n  const d = S.data;\n  const slots = d.slots.filter((sl) => sl.active || S.idx[date + '|' + sl.id]).sort((a, b) => a.start_time.localeCompare(b.start_time));\n  const groups = [];\n  for (const sl of slots) {\n    const sh = S.idx[date + '|' + sl.id];\n    const last = groups[groups.length - 1];\n    if (sh && last && last.user_id === sh.user_id && last.end === sh.start_time) {\n      last.shifts.push(sh); last.slots.push(sl); last.end = sh.end_time; last.hours += sh.planned_hours;\n      last.actual += sh.actual_hours ?? sh.planned_hours; last.cut += sh.cut_hours || 0; continue;\n    }\n    groups.push(sh\n      ? { user_id: sh.user_id, name: sh.user_name, shifts: [sh], slots: [sl], start: sh.start_time, end: sh.end_time, hours: sh.planned_hours, actual: sh.actual_hours ?? sh.planned_hours, cut: sh.cut_hours || 0 }\n      : { user_id: null, shifts: [], slots: [sl], start: sl.start_time, end: sl.end_time, hours: sl.hours });\n  }\n  for (const g of groups) {\n    g.cut = Math.round((g.cut || 0) * 100) / 100;\n    const cs = g.shifts.find((s) => s.cut_hours);\n    g.reason = cs ? cs.cut_reason || '' : ''; g.cutBy = cs ? cs.cut_by_name || '' : '';\n    g.closed = g.shifts.length && g.shifts.every((s) => s.status === 'closed');\n    g.anyClosed = g.shifts.some((s) => s.status === 'closed');\n  }\n  return groups;\n}\nfunction matchesFilter(g, date) {\n  const f = S.filter;\n  if (f === 'all') return true;\n  if (f === 'free') return !g.user_id && date >= S.data.today;\n  if (f === 'mine') return g.user_id === S.me.id;\n  return g.user_id && 'u' + g.user_id === f;\n}\n\nfunction renderCal() {\n  if (S.dept === 'machines') return renderMCal();\n  const d = S.data; if (!d || !$('#day')) return;\n  const colors = {}; d.users.forEach((u) => (colors[u.id] = u.color));\n  // фильтр\n  const opts = [['all', 'Все'], ['free', 'Свободные'], ['mine', 'Мои'], ...d.users.filter((u) => u.id !== S.me.id).map((u) => ['u' + u.id, u.name + (u.active ? '' : ' (удалён)'), u.color])];\n  if (!opts.some((o) => o[0] === S.filter)) S.filter = 'all';\n  $('#filter').innerHTML = opts.map(([v, t, c]) => `<button class=\"chip ${v === S.filter ? 'on' : ''}\" data-v=\"${v}\">${c ? `<span class=\"dot\" style=\"background:${esc(c)}\"></span>` : ''}${esc(t)}</button>`).join('');\n  $('#filter').onclick = (e) => { const b = e.target.closest('.chip'); if (!b) return; S.filter = b.dataset.v; renderCal(); };\n\n  const n = Number(lastDay(S.ym).slice(8));\n  if ($('#grid')) {\n  // сетка месяца\n  const [y, m] = S.ym.split('-').map(Number);\n  const off = (new Date(y, m - 1, 1).getDay() + 6) % 7;\n  let html = '<div></div>'.repeat(off);\n  for (let i = 1; i <= n; i++) {\n    const date = S.ym + '-' + String(i).padStart(2, '0');\n    const past = date < d.today;\n    const gs = dayGroups(date);\n    const hasFree = !past && gs.some((g) => !g.user_id);\n    const any = gs.some((g) => matchesFilter(g, date) && (g.user_id || !past));\n    const dots = gs.map((g) => {\n      const cls = !g.user_id ? 'f' : (!g.closed && past) ? 'a' : g.user_id === S.me.id ? 'm' : 'o';\n      if (!g.user_id && past) return '';\n      return `<i class=\"${cls}${g.shifts.length > 1 ? ' w' : ''}\"></i>`;\n    }).join('');\n    const cls = ['dc', past ? 'off' : '', !past && !hasFree && !gs.some((g) => g.user_id === S.me.id) ? 'full' : '', date === d.today ? 'today' : '', date === S.sel ? 'sel' : '', S.filter !== 'all' && !any ? 'dim' : ''].join(' ');\n    html += `<button class=\"${cls}\" data-date=\"${date}\" aria-label=\"${fmtDay(date)}\"><span class=\"n\">${i}</span><span class=\"dots\">${dots}</span></button>`;\n  }\n  const g = $('#grid');\n  g.innerHTML = html;\n  if (S.anim) { g.classList.remove('fromR', 'fromL'); void g.offsetWidth; g.classList.add(S.anim); S.anim = null; }\n  g.onclick = (e) => { const b = e.target.closest('.dc'); if (!b || b.dataset.date === S.sel) return; S.sel = b.dataset.date; S.pick.clear(); g.querySelectorAll('.dc').forEach((x) => x.classList.toggle('sel', x === b)); renderDay(true); };\n  if (!g._swipe) { // смахивание месяцев\n    g._swipe = true; let x0 = null, y0 = 0;\n    g.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });\n    g.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftMonth(dx < 0 ? 1 : -1); }, { passive: true });\n  }\n\n  }\n  // сводка\n  const mine = d.shifts.filter((s) => s.user_id === S.me.id);\n  const cnt = {}; mine.forEach((s) => (cnt[s.date] = (cnt[s.date] || 0) + 1));\n  const full = Object.values(cnt).filter((c) => c >= 2).length;\n  const planned = mine.reduce((a, s) => a + s.planned_hours - (s.cut_hours || 0), 0);\n  const actual = mine.filter((s) => s.status === 'closed').reduce((a, s) => a + (s.actual_hours ?? s.planned_hours) - (s.cut_hours || 0), 0);\n  let freeAhead = 0;\n  for (let i = 1; i <= n; i++) { const date = S.ym + '-' + String(i).padStart(2, '0'); if (date >= d.today) freeAhead += dayGroups(date).filter((x) => !x.user_id).length; }\n  const stat = (v, l) => `<div class=\"stat\"><b>${v}</b><span>${l}</span></div>`;\n  $('#summary').innerHTML = isAdmin()\n    ? stat(d.shifts.length, 'занято смен') + stat(freeAhead, 'свободно впереди') + stat(d.shifts.filter((s) => s.status === 'booked' && s.date < d.today).length, 'нужно закрыть')\n    : stat(mine.length, 'мои смены') + stat(hrs(planned), 'запланировано') + stat(hrs(actual), 'отработано') + stat(full, 'дней по 12 ч');\n  renderDay(false);\n}\n\n// ----- большой календарь справа (компьютер) -----\nconst hcut = (t) => (t.endsWith(':00') ? t.slice(0, -3) : t);\nfunction renderCalPane() {\n  const pane = $('#calpane'); if (!pane || !DESK() || !S.data) return;\n  if (S.dept === 'machines') return renderMPane();\n  const d = S.data;\n  const colors = {}; d.users.forEach((u) => (colors[u.id] = u.color));\n  const [y, m] = S.ym.split('-').map(Number);\n  const off = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = Number(lastDay(S.ym).slice(8));\n  let cells = '<div class=\"cp-cell blank\"></div>'.repeat(off);\n  for (let i = 1; i <= n; i++) {\n    const date = S.ym + '-' + String(i).padStart(2, '0');\n    const past = date < d.today, gs = dayGroups(date);\n    const myH = gs.filter((g) => g.user_id === S.me.id).reduce((a, g) => a + g.hours, 0);\n    const any = gs.some((g) => matchesFilter(g, date) && (g.user_id || !past));\n    const chips = gs.map((g) => {\n      if (!g.user_id) {\n        if (past && !can('past')) return '';\n        const pk = date === S.sel && S.pick.has(g.slots[0].id);\n        return `<button class=\"cg free${pk ? ' pk' : ''}\" data-slot=\"${g.slots[0].id}\">${pk ? ic('check') : ''}<b>${hcut(g.start)}–${hcut(g.end)}</b><span>${pk ? 'выбрано' : 'свободно'}</span></button>`;\n      }\n      const me = g.user_id === S.me.id;\n      const cls = !g.closed && past ? 'a' : me ? 'm' : 'o';\n      return `<div class=\"cg ${cls}\" title=\"${esc(g.name)} · ${g.start}–${g.end}\"><i style=\"background:${esc(me ? 'var(--green)' : colors[g.user_id] || 'var(--blue)')}\"></i><b>${hcut(g.start)}–${hcut(g.end)}</b><span>${me ? 'Вы' : esc(String(g.name).split(' ')[0])}</span>${g.cut ? `<em class=\"cutm\">−${String(g.cut).replace('.', ',')}</em>` : ''}${g.closed ? ic('lock') : ''}</div>`;\n    }).join('');\n    const cls = ['cp-cell', past ? 'past' : '', date === d.today ? 'today' : '', date === S.sel ? 'sel' : '', S.filter !== 'all' && !any ? 'dim' : ''].join(' ');\n    cells += `<div class=\"${cls}\" data-date=\"${date}\" role=\"button\" tabindex=\"0\"><div class=\"cn\"><b>${i}</b>${myH ? `<em>${hrs(myH)}</em>` : ''}</div>${chips}</div>`;\n  }\n  const t = S.offlineAt ? `<span class=\"pill r\">${ic('wifi')}нет сети</span>` : '<span class=\"live\" id=\"live2\"><i></i>онлайн</span>';\n  pane.innerHTML = `<div class=\"cp-h\">\n      <div><h1>${fmtYm(S.ym)}</h1><div style=\"margin-top:4px\">${t}</div></div>\n      <div class=\"cp-tools\">\n        <button class=\"btn sm gray\" onclick=\"goToday()\">Сегодня</button>\n        <div class=\"seg2\"><button class=\"nbtn\" onclick=\"shiftMonth(-1)\" aria-label=\"Предыдущий месяц\">${ic('chevL')}</button><button class=\"nbtn\" onclick=\"shiftMonth(1)\" aria-label=\"Следующий месяц\">${ic('chevR')}</button></div>\n        <button class=\"btn sm tint\" onclick=\"exportXlsx(this)\">${ic('down')}Excel</button>\n      </div></div>\n    <div class=\"cp-wd\"><span>пн</span><span>вт</span><span>ср</span><span>чт</span><span>пт</span><span>сб</span><span>вс</span></div>\n    <div class=\"cp-grid\" id=\"cgrid\">${cells}</div>\n    <div class=\"cp-leg\"><span><i style=\"background:var(--green-t);box-shadow:inset 0 0 0 1.5px var(--green)\"></i>ваша смена</span><span><i style=\"background:var(--blue-t);box-shadow:inset 0 0 0 1.5px var(--blue)\"></i>коллеги</span><span><i style=\"box-shadow:inset 0 0 0 1.5px var(--fill3)\"></i>свободно — нажмите, чтобы выбрать</span><span><i style=\"background:var(--red-t);box-shadow:inset 0 0 0 1.5px var(--red)\"></i>нужно закрыть</span></div>`;\n  const g = $('#cgrid');\n  if (S.paneAnim) { g.classList.add(S.paneAnim); S.paneAnim = null; }\n  g.onclick = (e) => {\n    const cell = e.target.closest('.cp-cell[data-date]'); if (!cell) return;\n    const date = cell.dataset.date;\n    if (date !== S.sel) { S.sel = date; S.pick.clear(); }\n    const free = e.target.closest('.cg.free');\n    if (free) {\n      if (!isAdmin() && !can('book')) toast('Смены вам назначает руководитель');\n      else { const id = Number(free.dataset.slot); if (S.pick.has(id)) S.pick.delete(id); else S.pick.add(id); hap('tap'); }\n    }\n    renderCalPane();\n    if (S.view !== 'cal') showView('cal'); else { renderDay(true); g.querySelector('.sel') && 0; }\n  };\n}\n\nfunction renderDay(animate) {\n  if (S.dept === 'machines') return renderMDay(animate);\n  const d = S.data, date = S.sel, box = $('#day'); if (!d || !box) return;\n  const past = date < d.today, pastLock = past && !can('past');\n  const gs = dayGroups(date); S.groups = gs;\n  // убрать из выбора то, что уже заняли\n  for (const id of [...S.pick]) if (S.idx[date + '|' + id] || pastLock) S.pick.delete(id);\n  const myH = gs.filter((g) => g.user_id === S.me.id).reduce((a, g) => a + g.hours, 0);\n  const badge = date === d.today ? '<span class=\"pill b\">Сегодня</span>' : myH ? `<span class=\"pill g\">${ic('check')}у вас ${hrs(myH)}</span>` : '';\n  const just = S.just || new Set(); S.just = null;\n  // Строки-чекбоксы: занятая смена = галочка + зачёркнутое время (как выполненная задача)\n  const cards = gs.map((g, i) => {\n    let cls = '', who = '';\n    const time = `${g.start} – ${g.end}`;\n    const color = (d.users.find((u) => u.id === g.user_id) || {}).color;\n    const person = (label) => `<span class=\"pn\" data-prof=\"${g.user_id}\" role=\"button\">${avatar(g.name, color, 'xs', g.user_id)}${label}</span>`;\n    if (!g.user_id) {\n      if (pastLock) { cls = 'pastfree'; who = 'Никто не работал'; }\n      else { cls = S.pick.has(g.slots[0].id) ? 'picked' : past ? 'pastfree pastok' : ''; who = S.pick.has(g.slots[0].id) ? 'Выбрано' : past ? `${ic('past')}Никто не работал — можно поставить` : 'Свободно'; }\n    } else {\n      const me = g.user_id === S.me.id;\n      cls = 'taken ' + (me ? 'mine' : 'other');\n      if (g.closed) who = `${person(me ? 'Вы' : esc(g.name))}<span class=\"st\">${ic('lock')}закрыта · факт ${hrs(g.actual - g.cut)}</span>`;\n      else if (past) { cls = 'taken attn'; who = `${person(me ? 'Вы' : esc(g.name))}<span class=\"st\">${ic('warn')}${isAdmin() ? 'нужно закрыть' : 'ждёт закрытия'}</span>`; }\n      else who = person(me ? 'Вы' : esc(g.name)) + (me && !isAdmin() ? '<span class=\"st\">нажмите, чтобы изменить</span>' : '');\n    }\n    if (g.slots.some((s) => just.has(s.id))) cls += ' just';\n    if (g.cut) { cls += ' cutr'; who += `<span class=\"cutnote\">${ic('scissors')}<b>−${hrs(g.cut)}</b>${g.reason ? ' · ' + esc(g.reason) : ''}</span>`; }\n    const dim = !matchesFilter(g, date) && S.filter !== 'all' ? ' dim' : '';\n    const hb = g.cut ? `<span class=\"hrs cut\"><s>${hrs(g.hours)}</s>${hrs(g.hours - g.cut)}</span>` : `<span class=\"hrs\">${hrs(g.hours)}</span>`;\n    return `<button class=\"chk ${cls}${dim}\" data-i=\"${i}\" style=\"--d:${animate ? i * 45 : 0}ms\">\n      <span class=\"box\">${ic('check')}</span>\n      <div class=\"grow\"><span class=\"tm\">${time}</span><div class=\"who\">${who}</div></div>${hb}</button>`;\n  }).join('');\n\n  const picked = [...S.pick].map((id) => d.slots.find((s) => s.id === id)).filter(Boolean).sort((a, b) => a.start_time.localeCompare(b.start_time));\n  let action = '';\n  if (gs.some((g) => !g.user_id) && !pastLock && !isAdmin() && !can('book')) action = '<div class=\"hint-c\">Смены вам назначает руководитель</div>';\n  else if (gs.some((g) => !g.user_id) && !pastLock) {\n    let label = isAdmin() ? 'Выберите смену' : 'Выберите время';\n    if (picked.length) {\n      const h = picked.reduce((a, s) => a + s.hours, 0);\n      const contiguous = picked.every((s, k) => k === 0 || picked[k - 1].end_time === s.start_time);\n      const range = contiguous ? `${picked[0].start_time}–${picked[picked.length - 1].end_time}` : `${picked.length} смены`;\n      label = (past ? (isAdmin() ? 'Поставить задним числом ' : 'Записать себе ') : isAdmin() ? 'Назначить ' : 'Забрать ') + range + ' · ' + hrs(h);\n    }\n    action = `<button class=\"btn${past ? ' orange' : ''}\" id=\"day-go\" ${picked.length ? '' : 'disabled'}>${label}</button>`;\n    if (past) action = `<div class=\"hint-c\" style=\"margin-bottom:8px\">${ic('past')}Прошедший день — изменение уйдёт в группу</div>` + action;\n  } else if (pastLock) action = '<div class=\"hint-c\">День прошёл</div>';\n  else action = '<div class=\"hint-c\">Все смены на этот день заняты</div>';\n\n  box.innerHTML = `<div class=\"day-h\"><div><b>${fmtDay(date)}</b> <span>${wd(date)}</span></div>${badge}</div>\n    ${gs.length ? `<div class=\"chk-list${animate ? ' anim' : ''}\">${cards}</div>` : '<div class=\"empty\">Нет временных слотов</div>'}${action}`;\n  box.querySelector('.chk-list') && (box.querySelector('.chk-list').onclick = onCardClick);\n  const go = $('#day-go'); if (go) go.onclick = (e) => (isAdmin() ? adminAssignPicked() : bookPicked(e.currentTarget));\n}\n\nfunction onCardClick(e) {\n  const pn = e.target.closest('[data-prof]');\n  if (pn) { e.stopPropagation(); return openProfile(Number(pn.dataset.prof)); }\n  const b = e.target.closest('.chk'); if (!b) return;\n  const g = S.groups[Number(b.dataset.i)], date = S.sel, past = date < S.data.today, pastLock = past && !can('past');\n  if (!g.user_id) {\n    if (pastLock) return toast('Этот день уже прошёл');\n    if (!isAdmin() && !can('book')) return toast('Смены вам назначает руководитель');\n    const id = g.slots[0].id;\n    if (S.pick.has(id)) S.pick.delete(id); else S.pick.add(id);\n    hap('tap');\n    renderDay(false); renderCalPane();\n    return;\n  }\n  if (isAdmin()) return adminGroupSheet(date, g);\n  if (canCut(date) && g.user_id !== S.me.id) return cutSheet(date, g);\n  if (g.user_id !== S.me.id) return toast('Смену занял(а) ' + g.name);\n  if (g.cut && !can('cancel')) return toast(`Урезано ${hrs(g.cut)}${g.reason ? ': ' + g.reason : ''}`);\n  if (g.closed) return toast('Смена закрыта руководителем: ' + hrs(g.actual - g.cut));\n  if (pastLock) return toast('Смена прошла и ждёт закрытия руководителем');\n  if (!can('cancel')) return toast('Отменить смену может только руководитель — напишите ему');\n  cancelSheet(date, g);\n}\n\nasync function bookPicked(btn) {\n  const ids = [...S.pick];\n  await guard(btn, async () => {\n    let ok = 0; const errs = [];\n    for (const id of ids) {\n      try { await api('book', { date: S.sel, slot_type_id: id }); ok++; } catch (e) { errs.push(e.message); }\n    }\n    S.just = new Set(ids); S.pick.clear();\n    if (ok) toast(ok > 1 ? `Смены закреплены за вами (${ok})` : 'Смена закреплена за вами', 'ok');\n    if (errs.length) toast(errs[0], 'err');\n    await loadMonth();\n  });\n}\n\nfunction cancelSheet(date, g) {\n  const open = g.shifts.filter((s) => s.status === 'booked');\n  const parts = open.length > 1 ? open.map((s) => `<button class=\"cell center red\" data-ids=\"${s.id}\"><span class=\"t\">Отменить только ${s.start_time}–${s.end_time}</span></button>`).join('') : '';\n  openSheet(`<div class=\"sh-t\">${open.length > 1 ? 'Ваша смена ' + hrs(g.hours) : 'Отменить смену?'}</div>\n    <div class=\"sh-s\">${fmtDay(date)}, ${wd(date)} · ${g.start}–${g.end}<br>Освобождённое время сможет забрать другой сотрудник.</div>\n    <div class=\"group\"><button class=\"cell center red\" data-ids=\"${open.map((s) => s.id).join(',')}\"><b class=\"t\">${open.length > 1 ? 'Отменить всю смену' : 'Отменить смену'}</b></button>${parts}</div>\n    <div class=\"group\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Оставить</span></button></div>`);\n  $('#sheet-body').querySelectorAll('[data-ids]').forEach((b) => (b.onclick = () => guard(b, async () => {\n    for (const id of b.dataset.ids.split(',')) await api('cancel', { shift_id: Number(id) });\n    closeSheet(); toast('Смена отменена, время свободно', 'ok'); await loadMonth();\n  })));\n}\n\nconst activeUsers = () => S.data.users.filter((u) => u.active);\nfunction adminAssignPicked() {\n  const ids = [...S.pick];\n  openSheet(`<div class=\"sh-t\">Назначить сотрудника</div><div class=\"sh-s\">${fmtDay(S.sel)} · ${ids.length > 1 ? ids.length + ' смены' : '1 смена'}</div>\n    <div class=\"group\">${activeUsers().map((u) => `<button class=\"cell\" data-u=\"${u.id}\">${avatar(u.name, u.color, true, u.id)}<span class=\"grow t\">${esc(u.name)}</span>${u.role === 'admin' ? '<span class=\"v\" style=\"font-size:14px\">руководитель</span>' : ''}</button>`).join('')}</div>\n    <div class=\"group\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Отмена</span></button></div>`);\n  $('#sheet-body').querySelectorAll('[data-u]').forEach((b) => (b.onclick = () => guard(b, async () => {\n    for (const id of ids) await api('admin/assign', { date: S.sel, slot_type_id: id, user_id: Number(b.dataset.u) });\n    S.just = new Set(ids); S.pick.clear(); closeSheet(); toast('Назначено', 'ok'); await loadMonth();\n  })));\n}\n\nconst canCut = (date) => can('cut') && S.data && date <= S.data.today;\nconst cutBtn = (date, g) => canCut(date) ? `<div class=\"group\"><button class=\"cell red\" id=\"cut-open\">${ic('scissors')}<span class=\"grow t\">Урезать часы${g.shifts.length > 1 ? ' за весь день' : ''}</span>${g.cut ? `<span class=\"pill r\">−${hrs(g.cut)}</span>` : ''}${ic('chevR', 'chev')}</button></div>` : '';\nfunction bindCutBtn(date, g) { const b = $('#cut-open'); if (b) b.onclick = () => cutSheet(date, g); }\nfunction adminGroupSheet(date, g) {\n  if (g.shifts.length === 1) return adminSlotSheet(date, g.shifts[0].slot_type_id);\n  openSheet(`<div class=\"sh-t\">${esc(g.name)} · ${hrs(g.hours - g.cut)}</div><div class=\"sh-s\">${fmtDay(date)} · ${g.start}–${g.end}. Какую часть изменить?</div>\n    ${cutBtn(date, g)}\n    <div class=\"group\">${g.shifts.map((s) => `<button class=\"cell\" data-s=\"${s.slot_type_id}\"><span class=\"grow t\">${s.start_time} – ${s.end_time}</span><span class=\"v\">${s.status === 'closed' ? 'закрыта' : hrs(s.planned_hours)}</span>${ic('chevR', 'chev')}</button>`).join('')}</div>\n    <div class=\"group\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Отмена</span></button></div>`);\n  $('#sheet-body').querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => adminSlotSheet(date, Number(b.dataset.s))));\n  bindCutBtn(date, g);\n}\n\nfunction adminSlotSheet(date, slotId) {\n  const sh = S.idx[date + '|' + slotId], sl = S.data.slots.find((s) => s.id === slotId);\n  const time = sh ? sh.start_time + '–' + sh.end_time : sl.start_time + '–' + sl.end_time;\n  const past = date < S.data.today, locked = past && S.data.lock_past && !can('past');\n  const grp = sh && dayGroups(date).find((x) => x.shifts.some((y) => y.id === sh.id));\n  const uopts = (sel) => activeUsers().map((u) => `<option value=\"${u.id}\" ${u.id === sel ? 'selected' : ''}>${esc(u.name)}</option>`).join('');\n  let body = locked ? `<div class=\"note r\">${ic('lock')}<span>Прошедшие дни заблокированы — назначать, переносить и снимать нельзя. Закрывать смены и править часы можно.</span></div>` : '';\n  if (!sh) {\n    body += locked ? '' : `<div class=\"gh\">Назначить</div><div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Сотрудник</span><select id=\"as-u\">${uopts(null)}</select></label><button class=\"cell center blue\" id=\"as-go\"><b class=\"t\">Назначить</b></button></div>`;\n  } else if (sh.status === 'booked') {\n    if (!locked) {\n      body += `<div class=\"gh\">Переназначить</div><div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Сотрудник</span><select id=\"as-u\">${uopts(sh.user_id)}</select></label><button class=\"cell center blue\" id=\"as-go\"><span class=\"t\">Переназначить</span></button></div>\n      <div class=\"gh\">Перенести</div><div class=\"group\"><label class=\"cell\"><span class=\"grow t\">День</span><input type=\"date\" id=\"mv-d\" value=\"${date}\"></label>\n      <label class=\"cell\"><span class=\"grow t\">Время</span><select id=\"mv-s\">${S.data.slots.filter((s) => s.active).map((s) => `<option value=\"${s.id}\" ${s.id === slotId ? 'selected' : ''}>${s.start_time}–${s.end_time}</option>`).join('')}</select></label>\n      <button class=\"cell center blue\" id=\"mv-go\"><span class=\"t\">Перенести</span></button></div>`;\n    }\n    if (date <= S.data.today) body += `<div class=\"gh\">Закрыть смену</div><div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Отработано, ч</span><input inputmode=\"decimal\" id=\"cl-h\" value=\"${sh.planned_hours}\" style=\"width:90px\"></label><button class=\"cell center blue\" id=\"cl-go\"><b class=\"t\">Закрыть смену</b></button></div>`;\n    if (!locked) body += `<div class=\"group\"><button class=\"cell center red\" id=\"rm-go\"><span class=\"t\">Снять со смены</span></button></div>`;\n  } else {\n    body += `<div class=\"gh\">Смена закрыта · план ${hrs(sh.planned_hours)}</div><div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Отработано, ч</span><input inputmode=\"decimal\" id=\"cl-h\" value=\"${sh.actual_hours ?? sh.planned_hours}\" style=\"width:90px\"></label><button class=\"cell center blue\" id=\"cl-go\"><b class=\"t\">Сохранить часы</b></button></div>\n    <div class=\"group\"><button class=\"cell center blue\" id=\"ro-go\"><span class=\"t\">Открыть смену заново</span></button></div>`;\n  }\n  if (grp) body = cutBtn(date, grp) + body;\n  openSheet(`<div class=\"sh-t\">${fmtDay(date)}, ${wd(date)}</div><div class=\"sh-s\">${time} · ${sh ? esc(sh.user_name) : 'свободно'}</div>${body}\n    <div class=\"group\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Готово</span></button></div>`);\n  const done = async (msg) => { closeSheet(); toast(msg, 'ok'); await loadMonth(); };\n  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = () => guard(el, fn); };\n  on('as-go', async () => { await api('admin/assign', { date, slot_type_id: slotId, user_id: Number($('#as-u').value) }); await done('Назначено'); });\n  on('mv-go', async () => { await api('admin/move', { shift_id: sh.id, date: $('#mv-d').value, slot_type_id: Number($('#mv-s').value) }); await done('Смена перенесена'); });\n  on('rm-go', async () => { await api('admin/remove', { shift_id: sh.id }); await done('Сотрудник снят, время свободно'); });\n  on('cl-go', async () => { await api('admin/close', { shift_id: sh.id, actual_hours: $('#cl-h').value }); await done('Смена закрыта'); });\n  on('ro-go', async () => { await api('admin/reopen', { shift_id: sh.id }); await done('Смена снова открыта'); });\n  if (grp) bindCutBtn(date, grp);\n}\n\n// ----- урезать часы с причиной -----\nfunction cutSheet(date, g) {\n  const color = (S.data.users.find((u) => u.id === g.user_id) || {}).color;\n  const total = g.shifts.reduce((a, s) => a + (s.status === 'closed' ? (s.actual_hours ?? s.planned_hours) : s.planned_hours), 0);\n  const cur = g.cut || 0;\n  const quick = [1, 2, 3, 4].filter((x) => x < total);\n  openSheet(`<div class=\"cut-hero\">${avatar(g.name, color, 'lg', g.user_id)}<div class=\"grow\"><div class=\"t\">${esc(g.name)}</div><div class=\"s\">${fmtDay(date)}, ${wd(date)} · ${g.start}–${g.end}</div></div></div>\n    <div class=\"cut-calc\"><div><span>смена</span><b>${hrs(total)}</b></div><i>−</i><div class=\"mi\"><span>урезать</span><b id=\"cu-v\">${hrs(cur)}</b></div><i>=</i><div class=\"eq\"><span>засчитать</span><b id=\"cu-l\">${hrs(total - cur)}</b></div></div>\n    <div class=\"gh\">Сколько часов снять</div>\n    <div class=\"chips cu-ch\" id=\"cu-q\">${quick.map((x) => `<button class=\"chip\" data-h=\"${x}\">${x} ч</button>`).join('')}<button class=\"chip\" data-h=\"${total}\">Вся смена</button></div>\n    <div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Часов</span><input inputmode=\"decimal\" id=\"cu-h\" value=\"${cur ? String(cur).replace('.', ',') : ''}\" placeholder=\"0\" style=\"width:80px;text-align:right\"></label></div>\n    <div class=\"gh\">За что</div>\n    <div class=\"chips cu-ch\" id=\"cu-r\">${['Опоздание', 'Ушла раньше', 'Не вышла на смену', 'Нарушение правил'].map((x) => `<button class=\"chip\" data-r=\"${x}\">${x}</button>`).join('')}</div>\n    <div class=\"group\"><label class=\"cell\"><input class=\"wide\" id=\"cu-t\" maxlength=\"140\" placeholder=\"Например: опоздала на 3 часа\" value=\"${esc(g.reason || '')}\"></label></div>\n    <div class=\"gf\">Причину увидит сотрудник и руководители. Изменение уйдёт в группу Telegram и придёт уведомлением главным.</div>\n    <button class=\"btn red\" id=\"cu-go\">${ic('scissors')}<span id=\"cu-gl\">Урезать</span></button>\n    ${cur ? '<div style=\"height:10px\"></div><button class=\"btn tint\" id=\"cu-rm\">Вернуть все часы</button>' : ''}\n    <div class=\"group\" style=\"margin-top:12px\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Отмена</span></button></div>`);\n  const hIn = $('#cu-h'), tIn = $('#cu-t');\n  const val = () => { const n = Number(String(hIn.value).replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.min(n, total) : 0; };\n  const upd = () => {\n    const v = val();\n    $('#cu-v').textContent = hrs(v); $('#cu-l').textContent = hrs(total - v);\n    $('#cu-gl').textContent = v ? `Урезать ${hrs(v)} → засчитать ${hrs(total - v)}` : 'Урезать';\n    $('#cu-q').querySelectorAll('[data-h]').forEach((c) => c.classList.toggle('on', Number(c.dataset.h) === v));\n    $('#cu-go').disabled = !v || tIn.value.trim().length < 2;\n  };\n  hIn.oninput = upd; tIn.oninput = upd;\n  $('#cu-q').onclick = (e) => { const c = e.target.closest('[data-h]'); if (!c) return; hIn.value = c.dataset.h; hap('tap'); upd(); };\n  $('#cu-r').onclick = (e) => {\n    const c = e.target.closest('[data-r]'); if (!c) return; const v = val();\n    tIn.value = c.dataset.r === 'Опоздание' && v ? `Опоздала на ${plural(v, 'час', 'часа', 'часов')}` : c.dataset.r === 'Ушла раньше' && v ? `Ушла раньше на ${plural(v, 'час', 'часа', 'часов')}` : c.dataset.r;\n    hap('tap'); upd();\n  };\n  const send = (hours, reason, msg) => guard($('#cu-go'), async () => {\n    const r = await api('shifts/cut', { shift_ids: g.shifts.map((s) => s.id), hours, reason });\n    closeSheet(); toast(msg(r), 'ok'); await loadMonth();\n  });\n  $('#cu-go').onclick = () => send(val(), tIn.value.trim(), (r) => `Урезано. Засчитано ${hrs(r.hours)}`);\n  const rm = $('#cu-rm'); if (rm) rm.onclick = () => send(0, '', (r) => `Часы возвращены: ${hrs(r.hours)}`);\n  upd();\n}\n\n// ================= МАШИНКИ: свободный выбор часов =================\n// Рабочий день (10:00–22:00) делится по часам. В каждый час — не больше conf.cap человек (2).\n// Время выбирается нажатием на часы: первое нажатие — начало, следующее — до какого часа.\nconst MH = 46; // высота часа на шкале, px\nconst mh = (t) => Number(t.slice(0, 2));\nconst h2 = (h) => String(h).padStart(2, '0') + ':00';\nconst hrsOf = (h) => plural(h, 'час', 'часа', 'часов');\nfunction mDay(date) {\n  const d = S.data, c = d.conf, list = d.shifts.filter((s) => s.date === date);\n  const hours = []; for (let h = mh(c.open); h < mh(c.close); h++) hours.push(h);\n  const at = (h) => list.filter((s) => mh(s.start_time) <= h && mh(s.end_time) > h);\n  return { c, list, hours, at, cnt: (h) => at(h).length, mine: (h) => at(h).some((s) => s.user_id === S.me.id) };\n}\n// часы, в которые есть хотя бы одно свободное место\nfunction mFreeHours(date) { const m = mDay(date); return m.hours.filter((h) => m.cnt(h) < m.c.cap).length; }\nconst mGroup = (s) => ({ user_id: s.user_id, name: s.user_name, shifts: [s], start: s.start_time, end: s.end_time, hours: s.planned_hours, actual: s.actual_hours ?? s.planned_hours, cut: s.cut_hours || 0, reason: s.cut_reason || '', cutBy: s.cut_by_name || '', closed: s.status === 'closed' });\n\nfunction renderMCal() {\n  const d = S.data; if (!d || !$('#day') || d.dept !== 'machines') return;\n  const n = Number(lastDay(S.ym).slice(8));\n  if ($('#grid')) {\n    const [y, m] = S.ym.split('-').map(Number);\n    const off = (new Date(y, m - 1, 1).getDay() + 6) % 7;\n    let html = '<div></div>'.repeat(off);\n    for (let i = 1; i <= n; i++) {\n      const date = S.ym + '-' + String(i).padStart(2, '0'), past = date < d.today;\n      const list = d.shifts.filter((s) => s.date === date);\n      const free = past ? 0 : mFreeHours(date), mineToday = list.some((s) => s.user_id === S.me.id);\n      const dots = list.slice(0, 4).map((s) => `<i class=\"${s.status !== 'closed' && past ? 'a' : s.user_id === S.me.id ? 'm' : 'o'}\"></i>`).join('');\n      const cls = ['dc', past ? 'off' : '', !past && !free && !mineToday ? 'full' : '', date === d.today ? 'today' : '', date === S.sel ? 'sel' : ''].join(' ');\n      html += `<button class=\"${cls}\" data-date=\"${date}\" aria-label=\"${fmtDay(date)}\"><span class=\"n\">${i}</span><span class=\"dots\">${dots}</span></button>`;\n    }\n    const g = $('#grid'); g.innerHTML = html;\n    if (S.anim) { g.classList.remove('fromR', 'fromL'); void g.offsetWidth; g.classList.add(S.anim); S.anim = null; }\n    g.onclick = (e) => { const b = e.target.closest('.dc'); if (!b || b.dataset.date === S.sel) return; S.sel = b.dataset.date; S.msel = null; g.querySelectorAll('.dc').forEach((x) => x.classList.toggle('sel', x === b)); renderMDay(true); };\n    if (!g._swipe) {\n      g._swipe = true; let x0 = null, y0 = 0;\n      g.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });\n      g.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftMonth(dx < 0 ? 1 : -1); }, { passive: true });\n    }\n  }\n  const mine = d.shifts.filter((s) => s.user_id === S.me.id);\n  const myH = mine.reduce((a, s) => a + s.planned_hours - (s.cut_hours || 0), 0);\n  let freeAhead = 0;\n  for (let i = 1; i <= n; i++) { const date = S.ym + '-' + String(i).padStart(2, '0'); if (date >= d.today) freeAhead += mFreeHours(date); }\n  const stat = (v, l) => `<div class=\"stat\"><b>${v}</b><span>${l}</span></div>`;\n  const sm = $('#summary');\n  if (sm) sm.innerHTML = isAdmin()\n    ? stat(hrs(d.shifts.reduce((a, s) => a + s.planned_hours, 0)), 'часов занято') + stat(hrs(freeAhead), 'свободно впереди') + stat(d.shifts.filter((s) => s.status === 'booked' && s.date < d.today).length, 'нужно закрыть')\n    : stat(hrs(myH), 'мои часы') + stat(mine.length, 'моих смен') + stat(hrs(freeAhead), 'свободно впереди');\n  renderMDay(false);\n}\n\nfunction renderMDay(animate) {\n  const d = S.data, date = S.sel, box = $('#day'); if (!d || !box || d.dept !== 'machines') return;\n  const m = mDay(date), past = date < d.today, pastLock = past && !can('past');\n  const adminMode = isAdmin(), canPick = !pastLock && (adminMode || can('book'));\n  const ok = (h) => m.cnt(h) < m.c.cap && (adminMode || !m.mine(h));\n  // выбор, который стал невозможен (кто-то успел занять) — сбрасываем\n  if (S.msel && (S.msel.date !== date || !canPick || [...Array(S.msel.e - S.msel.s).keys()].some((k) => !ok(S.msel.s + k)))) S.msel = null;\n  const sel = S.msel, open = m.hours[0], N = m.hours.length;\n  // раскладка по дорожкам: в каждой дорожке смены не пересекаются\n  const lanesEnd = [], lane = new Map();\n  for (const s of [...m.list].sort((a, b) => a.start_time.localeCompare(b.start_time) || b.end_time.localeCompare(a.end_time))) {\n    let i = lanesEnd.findIndex((e) => e <= s.start_time); if (i < 0) { i = lanesEnd.length; lanesEnd.push(''); }\n    lanesEnd[i] = s.end_time; lane.set(s.id, i);\n  }\n  const NL = Math.max(m.c.cap, lanesEnd.length);\n  const myH = m.list.filter((s) => s.user_id === S.me.id).reduce((a, s) => a + s.planned_hours, 0);\n  const badge = date === d.today ? '<span class=\"pill b\">Сегодня</span>' : myH ? `<span class=\"pill g\">${ic('check')}у вас ${hrs(myH)}</span>` : '';\n  const rows = m.hours.map((h) => {\n    const n = m.cnt(h), mine = m.mine(h), full = n >= m.c.cap, insel = sel && h >= sel.s && h < sel.e;\n    const free = m.c.cap - n;\n    const tag = pastLock ? '' : full ? 'занято' : mine && !adminMode ? 'вы' : `${free} ${free === 1 ? 'место' : free < 5 ? 'места' : 'мест'}`;\n    return `<button class=\"mt-r${full ? ' full' : ''}${mine ? ' me' : ''}${insel ? ' in' : ''}\" data-h=\"${h}\"><span class=\"mt-t\">${h2(h)}</span><span class=\"mt-c\"><span class=\"mt-f\">${tag}</span></span></button>`;\n  }).join('');\n  const bars = m.list.map((s) => {\n    const a = mh(s.start_time), b = mh(s.end_time), me = s.user_id === S.me.id;\n    const cls = ['mt-bar', s.status !== 'closed' && past ? 'attn' : me ? 'mine' : 'other', s.cut_hours ? 'cut' : '', s.status === 'closed' ? 'closed' : ''].join(' ');\n    const color = (d.users.find((u) => u.id === s.user_id) || {}).color;\n    const h = s.planned_hours - (s.cut_hours || 0);\n    return `<button class=\"${cls}\" data-s=\"${s.id}\" style=\"top:${(a - open) * MH + 2}px;height:${(b - a) * MH - 4}px;left:calc(${lane.get(s.id)} * 100% / ${NL} + 4px);width:calc(100% / ${NL} - 6px)\">\n      <span class=\"mb-n\">${avatar(s.user_name, color, 'xs', s.user_id)}<b>${me ? 'Вы' : esc(String(s.user_name).split(' ')[0])}</b>${s.status === 'closed' ? ic('lock') : ''}</span>\n      <span class=\"mb-t\">${hcut(s.start_time)}–${hcut(s.end_time)} · ${s.cut_hours ? `<s>${hrs(s.planned_hours)}</s> ` : ''}${hrs(h)}</span>\n      ${s.cut_hours ? `<span class=\"mb-cut\">${ic('scissors')}−${hrs(s.cut_hours)}${s.cut_reason ? ' · ' + esc(s.cut_reason) : ''}</span>` : ''}</button>`;\n  }).join('');\n  const band = sel ? `<div class=\"mt-sel\" style=\"top:${(sel.s - open) * MH + 1}px;height:${(sel.e - sel.s) * MH - 2}px\"><span>${h2(sel.s)}–${h2(sel.e)} · ${hrs(sel.e - sel.s)}</span></div>` : '';\n  let action = '', ctl = '';\n  if (!canPick) action = `<div class=\"hint-c\">${pastLock ? 'День прошёл' : 'Время вам назначает руководитель'}</div>`;\n  else {\n    const opt = (from, to, v) => { let o = ''; for (let h = from; h <= to; h++) o += `<option value=\"${h}\" ${h === v ? 'selected' : ''}>${h2(h)}</option>`; return o; };\n    const close = mh(m.c.close);\n    ctl = `<div class=\"mt-ctl\"><label><span>С</span><select id=\"ms-s\"><option value=\"\">—</option>${opt(open, close - 1, sel ? sel.s : -1)}</select></label><label><span>До</span><select id=\"ms-e\"><option value=\"\">—</option>${opt(open + 1, close, sel ? sel.e : -1)}</select></label>\n      <button class=\"chip\" id=\"ms-all\">${ic('sun')}Весь день · ${hrs(N)}</button></div>`;\n    const lbl = sel ? `${past ? (adminMode ? 'Поставить задним числом ' : 'Записать себе ') : adminMode ? 'Назначить ' : 'Забрать '}${h2(sel.s)}–${h2(sel.e)} · ${hrs(sel.e - sel.s)}` : 'Нажмите на время — сначала начало, потом конец';\n    action = `${past ? `<div class=\"hint-c\" style=\"margin-bottom:8px\">${ic('past')}Прошедший день — изменение уйдёт в группу</div>` : ''}<button class=\"btn${past ? ' orange' : ''}\" id=\"day-go\" ${sel ? '' : 'disabled'}>${lbl}</button>`;\n  }\n  box.innerHTML = `<div class=\"day-h\"><div><b>${fmtDay(date)}</b> <span>${wd(date)}</span></div>${badge}</div>\n    <div class=\"mt-leg\"><span><i class=\"lg-m\"></i>вы</span><span><i class=\"lg-o\"></i>коллеги</span><span><i class=\"lg-f\"></i>занято (${m.c.cap} чел.)</span>${canPick ? '<span><i class=\"lg-s\"></i>выбрано</span>' : ''}</div>\n    <div class=\"mt${animate ? ' anim' : ''}\" style=\"--h:${MH}px;--n:${N}\">\n      <div class=\"mt-rows\">${rows}</div><div class=\"mt-end\"><span class=\"mt-t\">${m.c.close}</span></div>\n      <div class=\"mt-lanes\">${band}${bars}</div>\n    </div>${ctl}${action}`;\n  box.querySelector('.mt').onclick = (e) => {\n    const bar = e.target.closest('.mt-bar');\n    if (bar) { const s = m.list.find((x) => x.id === Number(bar.dataset.s)); if (s) mBarClick(date, s, past, pastLock); return; }\n    const r = e.target.closest('.mt-r'); if (!r) return;\n    if (!canPick) return toast(pastLock ? 'Этот день уже прошёл' : 'Время вам назначает руководитель');\n    mPick(Number(r.dataset.h), m, ok);\n  };\n  const ss = $('#ms-s'), se = $('#ms-e');\n  const fromSel = () => {\n    const a = Number(ss.value), b = Number(se.value);\n    if (!ss.value) return;\n    let e = se.value && b > a ? b : a + 1;\n    for (let h = a; h < e; h++) if (!ok(h)) { if (h === a) { toast(mBusyMsg(h, m)); S.msel = null; return renderMDay(false); } e = h; break; }\n    S.msel = { date, s: a, e }; renderMDay(false);\n  };\n  if (ss) { ss.onchange = fromSel; se.onchange = fromSel; }\n  const all = $('#ms-all');\n  if (all) all.onclick = () => {\n    // самый длинный свободный для вас отрезок дня\n    let best = null, cur = null;\n    for (const h of m.hours) { if (ok(h)) { cur = cur ? { s: cur.s, e: h + 1 } : { s: h, e: h + 1 }; if (!best || cur.e - cur.s > best.e - best.s) best = cur; } else cur = null; }\n    if (!best) return toast('Свободного времени в этот день нет');\n    if (best.e - best.s < N) toast(`Весь день занят — выбрано самое длинное свободное: ${h2(best.s)}–${h2(best.e)}`);\n    S.msel = { date, ...best }; hap('tap'); renderMDay(false);\n  };\n  const go = $('#day-go'); if (go) go.onclick = (e) => (adminMode ? mAssignSheet() : mBookSel(e.currentTarget));\n}\nfunction mBusyMsg(h, m) { const who = m.at(h); return m.mine(h) && !isAdmin() ? 'В это время вы уже работаете' : `В ${h2(h)} уже ${who.map((s) => String(s.user_name).split(' ')[0]).join(' и ')} — мест нет`; }\nfunction mPick(h, m, ok) {\n  const date = S.sel, sel = S.msel;\n  if (!ok(h)) return toast(mBusyMsg(h, m));\n  const range = (a, b) => { for (let x = a; x < b; x++) if (!ok(x)) return false; return true; };\n  if (!sel) S.msel = { date, s: h, e: h + 1 };\n  else if (h >= sel.e) S.msel = range(sel.e, h + 1) ? { date, s: sel.s, e: h + 1 } : { date, s: h, e: h + 1 };\n  else if (h < sel.s) S.msel = range(h, sel.s) ? { date, s: h, e: sel.e } : { date, s: h, e: h + 1 };\n  else if (sel.e - sel.s === 1) S.msel = null;            // нажали на единственный выбранный час — снять выбор\n  else if (h === sel.e - 1) S.msel = { date, s: sel.s, e: h }; // последний час — укоротить\n  else if (h === sel.s) S.msel = { date, s: h + 1, e: sel.e }; // первый час — укоротить\n  else S.msel = { date, s: sel.s, e: h + 1 };              // в середине — закончить здесь\n  hap('tap'); renderMDay(false);\n}\nasync function mBookSel(btn) {\n  const sel = S.msel; if (!sel) return;\n  await guard(btn, async () => {\n    const r = await api('mbook', { date: sel.date, start: h2(sel.s), end: h2(sel.e) });\n    S.msel = null; toast(`Ваше время: ${h2(sel.s)}–${h2(sel.e)} · ${hrs(r.hours)}`, 'ok'); await loadMonth();\n  });\n}\nfunction mAssignSheet() {\n  const sel = S.msel; if (!sel) return;\n  openSheet(`<div class=\"sh-t\">Кто работает?</div><div class=\"sh-s\">Машинки · ${fmtDay(sel.date)} · ${h2(sel.s)}–${h2(sel.e)} · ${hrs(sel.e - sel.s)}</div>\n    <div class=\"group\">${activeUsers().map((u) => `<button class=\"cell\" data-u=\"${u.id}\">${avatar(u.name, u.color, true, u.id)}<span class=\"grow t\">${esc(u.name)}</span>${u.role === 'admin' ? '<span class=\"v\" style=\"font-size:14px\">руководитель</span>' : ''}</button>`).join('') || '<div class=\"empty\">Нет сотрудников Машинок. Пригласите их в «Команде».</div>'}</div>\n    <div class=\"group\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Отмена</span></button></div>`);\n  $('#sheet-body').querySelectorAll('[data-u]').forEach((b) => (b.onclick = () => guard(b, async () => {\n    await api('admin/massign', { date: sel.date, start: h2(sel.s), end: h2(sel.e), user_id: Number(b.dataset.u) });\n    S.msel = null; closeSheet(); toast('Назначено', 'ok'); await loadMonth();\n  })));\n}\nfunction mBarClick(date, s, past, pastLock) {\n  const g = mGroup(s);\n  if (isAdmin()) return mAdminSheet(date, s);\n  if (canCut(date) && s.user_id !== S.me.id) return cutSheet(date, g);\n  if (s.user_id !== S.me.id) return toast(`${s.user_name} · ${s.start_time}–${s.end_time}`);\n  if (g.cut && !can('cancel')) return toast(`Урезано ${hrs(g.cut)}${g.reason ? ': ' + g.reason : ''}`);\n  if (g.closed) return toast('Смена закрыта руководителем: ' + hrs(g.actual - g.cut));\n  if (pastLock) return toast('Смена прошла и ждёт закрытия руководителем');\n  if (!can('cancel')) return toast('Отменить смену может только руководитель — напишите ему');\n  cancelSheet(date, g);\n}\nfunction mAdminSheet(date, sh) {\n  const c = S.data.conf, g = mGroup(sh);\n  const past = date < S.data.today, locked = past && S.data.lock_past && !can('past');\n  const opt = (from, to, v) => { let o = ''; for (let h = from; h <= to; h++) o += `<option value=\"${h}\" ${h === v ? 'selected' : ''}>${h2(h)}</option>`; return o; };\n  let body = cutBtn(date, g);\n  if (locked) body += `<div class=\"note r\">${ic('lock')}<span>Прошедшие дни заблокированы — менять время и людей нельзя. Закрывать смены и править часы можно.</span></div>`;\n  if (sh.status === 'booked' && !locked) {\n    body += `<div class=\"gh\">Изменить</div><div class=\"group\">\n      <label class=\"cell\"><span class=\"grow t\">Сотрудник</span><select id=\"mu-u\">${activeUsers().map((u) => `<option value=\"${u.id}\" ${u.id === sh.user_id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label>\n      <label class=\"cell\"><span class=\"grow t\">С</span><select id=\"mu-s\">${opt(mh(c.open), mh(c.close) - 1, mh(sh.start_time))}</select></label>\n      <label class=\"cell\"><span class=\"grow t\">До</span><select id=\"mu-e\">${opt(mh(c.open) + 1, mh(c.close), mh(sh.end_time))}</select></label>\n      <button class=\"cell center blue\" id=\"mu-go\"><b class=\"t\">Сохранить</b></button></div>`;\n  }\n  if (sh.status === 'booked' && date <= S.data.today) body += `<div class=\"gh\">Закрыть смену</div><div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Отработано, ч</span><input inputmode=\"decimal\" id=\"cl-h\" value=\"${sh.planned_hours}\" style=\"width:90px\"></label><button class=\"cell center blue\" id=\"cl-go\"><b class=\"t\">Закрыть смену</b></button></div>`;\n  if (sh.status === 'closed') body += `<div class=\"gh\">Смена закрыта · план ${hrs(sh.planned_hours)}</div><div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Отработано, ч</span><input inputmode=\"decimal\" id=\"cl-h\" value=\"${sh.actual_hours ?? sh.planned_hours}\" style=\"width:90px\"></label><button class=\"cell center blue\" id=\"cl-go\"><b class=\"t\">Сохранить часы</b></button></div>\n    <div class=\"group\"><button class=\"cell center blue\" id=\"ro-go\"><span class=\"t\">Открыть смену заново</span></button></div>`;\n  if (sh.status === 'booked' && !locked) body += `<div class=\"group\"><button class=\"cell center red\" id=\"rm-go\"><span class=\"t\">Снять со смены</span></button></div>`;\n  openSheet(`<div class=\"sh-t\">${esc(sh.user_name)} · ${hrs(sh.planned_hours - (sh.cut_hours || 0))}</div><div class=\"sh-s\">Машинки · ${fmtDay(date)}, ${wd(date)} · ${sh.start_time}–${sh.end_time}</div>${body}\n    <div class=\"group\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Готово</span></button></div>`);\n  const done = async (msg) => { closeSheet(); toast(msg, 'ok'); await loadMonth(); };\n  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = () => guard(el, fn); };\n  on('mu-go', async () => { await api('admin/mupdate', { shift_id: sh.id, user_id: Number($('#mu-u').value), start: h2(Number($('#mu-s').value)), end: h2(Number($('#mu-e').value)) }); await done('Сохранено'); });\n  on('rm-go', async () => { await api('admin/remove', { shift_id: sh.id }); await done('Снято, время свободно'); });\n  on('cl-go', async () => { await api('admin/close', { shift_id: sh.id, actual_hours: $('#cl-h').value }); await done('Смена закрыта'); });\n  on('ro-go', async () => { await api('admin/reopen', { shift_id: sh.id }); await done('Смена снова открыта'); });\n  bindCutBtn(date, g);\n}\n// большой календарь справа (компьютер)\nfunction renderMPane() {\n  const pane = $('#calpane'), d = S.data; if (!pane || d.dept !== 'machines') return;\n  const colors = {}; d.users.forEach((u) => (colors[u.id] = u.color));\n  const [y, m] = S.ym.split('-').map(Number);\n  const off = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = Number(lastDay(S.ym).slice(8));\n  let cells = '<div class=\"cp-cell blank\"></div>'.repeat(off);\n  for (let i = 1; i <= n; i++) {\n    const date = S.ym + '-' + String(i).padStart(2, '0'), past = date < d.today;\n    const list = d.shifts.filter((s) => s.date === date);\n    const myH = list.filter((s) => s.user_id === S.me.id).reduce((a, s) => a + s.planned_hours, 0);\n    const free = past ? 0 : mFreeHours(date);\n    const chips = list.map((s) => {\n      const me = s.user_id === S.me.id, cls = s.status !== 'closed' && past ? 'a' : me ? 'm' : 'o';\n      return `<div class=\"cg ${cls}\"><i style=\"background:${esc(me ? 'var(--green)' : colors[s.user_id] || 'var(--blue)')}\"></i><b>${hcut(s.start_time)}–${hcut(s.end_time)}</b><span>${me ? 'Вы' : esc(String(s.user_name).split(' ')[0])}</span>${s.cut_hours ? `<em class=\"cutm\">−${String(s.cut_hours).replace('.', ',')}</em>` : ''}${s.status === 'closed' ? ic('lock') : ''}</div>`;\n    }).join('') + (free ? `<div class=\"cg free\"><b>свободно</b><span>${hrs(free)}</span></div>` : '');\n    const cls = ['cp-cell', past ? 'past' : '', date === d.today ? 'today' : '', date === S.sel ? 'sel' : ''].join(' ');\n    cells += `<div class=\"${cls}\" data-date=\"${date}\" role=\"button\" tabindex=\"0\"><div class=\"cn\"><b>${i}</b>${myH ? `<em>${hrs(myH)}</em>` : ''}</div>${chips}</div>`;\n  }\n  const t = S.offlineAt ? `<span class=\"pill r\">${ic('wifi')}нет сети</span>` : '<span class=\"live\" id=\"live2\"><i></i>онлайн</span>';\n  pane.innerHTML = `<div class=\"cp-h\">\n      <div><h1>${ic('car')} Машинки · ${fmtYm(S.ym)}</h1><div style=\"margin-top:4px\">${t} <span class=\"pill n\">${d.conf.open}–${d.conf.close} · до ${d.conf.cap} чел. одновременно</span></div></div>\n      <div class=\"cp-tools\">\n        <button class=\"btn sm gray\" onclick=\"goToday()\">Сегодня</button>\n        <div class=\"seg2\"><button class=\"nbtn\" onclick=\"shiftMonth(-1)\" aria-label=\"Предыдущий месяц\">${ic('chevL')}</button><button class=\"nbtn\" onclick=\"shiftMonth(1)\" aria-label=\"Следующий месяц\">${ic('chevR')}</button></div>\n        <button class=\"btn sm tint\" onclick=\"exportXlsx(this)\">${ic('down')}Excel</button>\n      </div></div>\n    <div class=\"cp-wd\"><span>пн</span><span>вт</span><span>ср</span><span>чт</span><span>пт</span><span>сб</span><span>вс</span></div>\n    <div class=\"cp-grid\" id=\"cgrid\">${cells}</div>\n    <div class=\"cp-leg\"><span><i style=\"background:var(--green-t);box-shadow:inset 0 0 0 1.5px var(--green)\"></i>ваша смена</span><span><i style=\"background:var(--blue-t);box-shadow:inset 0 0 0 1.5px var(--blue)\"></i>коллеги</span><span><i style=\"box-shadow:inset 0 0 0 1.5px var(--fill3)\"></i>свободные часы — выберите день слева</span><span><i style=\"background:var(--red-t);box-shadow:inset 0 0 0 1.5px var(--red)\"></i>нужно закрыть</span></div>`;\n  const g = $('#cgrid');\n  if (S.paneAnim) { g.classList.add(S.paneAnim); S.paneAnim = null; }\n  g.onclick = (e) => {\n    const cell = e.target.closest('.cp-cell[data-date]'); if (!cell) return;\n    if (cell.dataset.date !== S.sel) { S.sel = cell.dataset.date; S.msel = null; }\n    renderMPane();\n    if (S.view !== 'cal') showView('cal'); else renderMDay(true);\n  };\n}\nasync function exportMXlsx(btn) {\n  await guard(btn, async () => {\n    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');\n    const d = S.data; if (!d) return;\n    const rows = [['Дата', 'День недели', 'Сотрудник', 'С', 'До', 'Часов', 'Урезано, ч', 'Причина', 'Засчитано, ч', 'Статус']];\n    for (const s of d.shifts) {\n      const base = s.status === 'closed' ? (s.actual_hours ?? s.planned_hours) : s.planned_hours;\n      rows.push([dObj(s.date), wd(s.date), s.user_name, s.start_time, s.end_time, s.planned_hours, s.cut_hours || 0, s.cut_reason || '', base - (s.cut_hours || 0), s.status === 'closed' ? 'закрыта' : s.date < d.today ? 'ждёт закрытия' : 'запланирована']);\n    }\n    const st = await api(`stats?from=${S.ym}-01&to=${lastDay(S.ym)}`);\n    const rate = st.rate || S.rate || 0;\n    const rows2 = [['Сотрудник', 'Смен', 'Часов (Вата + Машинки)', 'Урезано, ч', `Зарплата (${rate} ₽/ч)`]];\n    st.rows.filter((r) => r.shifts).forEach((r) => rows2.push([r.name, r.shifts, r.planned_hours, r.cut_hours, Math.round(r.planned_hours * rate)]));\n    const wb = XLSX.utils.book_new();\n    const ws1 = XLSX.utils.aoa_to_sheet(rows, { cellDates: true, dateNF: 'dd.mm.yyyy' });\n    ws1['!cols'] = [{ wch: 12 }, { wch: 13 }, { wch: 20 }, { wch: 7 }, { wch: 7 }, { wch: 7 }, { wch: 10 }, { wch: 26 }, { wch: 12 }, { wch: 14 }];\n    const ws2 = XLSX.utils.aoa_to_sheet(rows2); ws2['!cols'] = [{ wch: 22 }, { wch: 8 }, { wch: 22 }, { wch: 11 }, { wch: 20 }];\n    XLSX.utils.book_append_sheet(wb, ws1, 'Машинки');\n    XLSX.utils.book_append_sheet(wb, ws2, 'Часы');\n    await deliverXlsx(wb, `mashinki-${S.ym}.xlsx`);\n  });\n}\n\n// ================= приветствие при входе =================\n// до 11:30 — «Доброе утро», днём — «И снова здравствуйте», после 21:40 — «Спасибо за работу». Время — часовой пояс заведения.\nconst SMILE = '<svg class=\"smile\" viewBox=\"0 0 36 36\" aria-hidden=\"true\"><g transform=\"rotate(180 18 18)\"><circle cx=\"18\" cy=\"18\" r=\"16.5\" fill=\"#ffcc4d\"/><ellipse cx=\"12.4\" cy=\"13.6\" rx=\"2.1\" ry=\"3\" fill=\"#664500\"/><ellipse cx=\"23.6\" cy=\"13.6\" rx=\"2.1\" ry=\"3\" fill=\"#664500\"/><path d=\"M9.8 20.6c1.9 4.1 4.9 5.9 8.2 5.9s6.3-1.8 8.2-5.9\" fill=\"none\" stroke=\"#664500\" stroke-width=\"2.3\" stroke-linecap=\"round\"/></g></svg>';\nfunction venueMinutes() {\n  try {\n    const hm = new Intl.DateTimeFormat('en-GB', { timeZone: S.tz || 'Asia/Yekaterinburg', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());\n    const [h, m] = hm.split(':').map(Number); return h * 60 + m;\n  } catch { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }\n}\nfunction greetText(min, first, mine) {\n  const h = mine.reduce((a, x) => a + x.planned_hours - (x.cut_hours || 0), 0);\n  const range = mine.length ? `${mine[0].start_time}–${mine[mine.length - 1].end_time}` : '';\n  if (min < 11 * 60 + 30) return { mode: 'morning', title: `Доброе утро,<br>${first}`, sub: `Хорошей смены ${SMILE}`, note: range ? `Сегодня ${range} · ${hrs(h)}` : '' };\n  if (min >= 21 * 60 + 40) return { mode: 'evening', title: `${first},<br>спасибо за работу`, sub: h ? `Сегодня вы отработали ${hrs(h)}` : 'Хорошего вечера', note: '' };\n  return { mode: 'day', title: `И снова здравствуйте,<br>${first}`, sub: range ? `Ваша смена сегодня&nbsp;<span style=\"white-space:nowrap\">${range}</span>` : 'Сегодня у вас нет смены', note: '' };\n}\nfunction greet() {\n  if (S.greeted || !S.me) { hideBoot(); return; } S.greeted = true;\n  const first = esc(String(S.me.name || '').trim().split(/\\s+/)[0] || '');\n  const g = greetText(venueMinutes(), first, S.myToday || []);\n  const el = document.createElement('div');\n  el.id = 'hello'; el.className = 'hello ' + g.mode; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Приветствие');\n  const mine = S.me.depts || ['vata'], staff = S.todayStaff || { vata: [], machines: [] };\n  // карточки отделов: кто сегодня на смене; нажатие открывает отдел\n  const card = (d, i) => {\n    const list = staff[d] || [], open = mine.includes(d);\n    const people = list.length ? list.map((p) => `<div class=\"hl-p\">${avatar(p.name, p.color, 'sm', p.user_id)}<span class=\"hl-pn\">${p.user_id === S.me.id ? 'Вы' : esc(p.name)}</span><span class=\"hl-pt\">${hcut(p.start)}–${hcut(p.end)} · ${hrs(p.hours)}</span></div>`).join('')\n      : `<div class=\"hl-none\">Сегодня никто не записан</div>`;\n    const tag = open ? `<span class=\"hl-go\">открыть${ic('chevR')}</span>` : `<span class=\"hl-go off\">${ic('lock')}не ваш отдел</span>`;\n    return `<${open ? 'button' : 'div'} class=\"hl-card${open ? '' : ' off'}${S.dept === d && mine.length > 1 ? ' last' : ''}\" ${open ? `data-d=\"${d}\"` : ''} style=\"--d:${380 + i * 90}ms\">\n      <div class=\"hl-ch\"><span class=\"hl-ic ${d}\">${ic(d === 'machines' ? 'car' : 'cotton')}</span><div class=\"hl-ct\"><b>${DEPT_T[d]}</b><small>${list.length ? plural(list.length, 'человек', 'человека', 'человек') + ' на смене' : 'никого нет'}</small></div>${tag}</div>\n      <div class=\"hl-ps\">${people}</div></${open ? 'button' : 'div'}>`;\n  };\n  const order = mine.includes('machines') && !mine.includes('vata') ? ['machines', 'vata'] : ['vata', 'machines'];\n  el.innerHTML = `<div class=\"hl-bg\"><i></i><i></i><i></i></div>${g.mode === 'evening' ? `<div class=\"hl-moon\">${'<i></i>'.repeat(14)}</div>` : ''}\n    <div class=\"hl-in\">\n      <div class=\"hl-top\"><div class=\"hl-av\">${avatar(S.me.name, S.me.color, 'xl', S.me.id)}</div>\n      <h1>${g.title}</h1><p>${g.sub}</p>${g.note ? `<div class=\"hl-note\">${ic('clock')}${g.note}</div>` : ''}</div>\n      <div class=\"hl-q\">Сегодня на смене</div>\n      ${order.map(card).join('')}\n      <button class=\"hl-cont\" data-close>Продолжить${mine.length > 1 ? ` — ${DEPT_T[S.dept]}` : ''}</button>\n    </div>`;\n  document.body.appendChild(el);\n  hideBoot(); hap('ok');\n  let gone = false;\n  const close = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 450); };\n  el.onclick = (e) => {\n    const b = e.target.closest('[data-d]');\n    if (b) { e.stopPropagation(); hap('tap'); if (b.dataset.d !== S.dept) setDept(b.dataset.d); else if (S.view !== 'cal') showView('cal'); try { localStorage.setItem('dept', b.dataset.d); } catch {} if (S.view !== 'cal') showView('cal'); return close(); }\n    if (e.target.closest('.hl-card.off')) return toast('Это не ваш отдел — график откроет руководитель');\n    if (e.target.closest('[data-close]') || !e.target.closest('.hl-card,.hl-top')) close();\n  };\n}\n\n// ================= калькулятор часов =================\n// Сверху — смены сотрудников (6 или 12 ч), нажатие добавляет часы в расчёт. Снизу — калькулятор, результат × ставка = зарплата.\nS.cx = { ym: null, tokens: [], used: new Set(), hist: '', data: null };\nconst CX_OPS = { '+': '+', '-': '−', '*': '×', '/': '÷' };\nconst cxNum = (v) => { const r = Math.round(v * 100) / 100; return String(r); };\nconst cxShow = (str) => str.replace('-', '−').replace('.', ',');\nconst rub = (n) => Math.round(n).toLocaleString('ru-RU').replace(/ /g, ' ') + ' ₽';\nasync function loadCalcData(keep) {\n  const cx = S.cx; if (!cx.ym) cx.ym = S.today.slice(0, 7);\n  try {\n    const r = await api(`shifts?from=${cx.ym}-01&to=${lastDay(cx.ym)}`);\n    if (r.rate) S.rate = r.rate;\n    cx.data = r; cx.today = r.today;\n  } catch (e) { if (!keep) $('#main').innerHTML = `<div class=\"empty\">${esc(e.message)}</div>`; return; }\n  if (S.view === 'calc') drawCalcList();\n}\nfunction cxPeople() {\n  const by = {};\n  for (const s of (S.cx.data ? S.cx.data.shifts : [])) {\n    const p = by[s.user_id] || (by[s.user_id] = { id: s.user_id, name: s.user_name, color: s.user_color, active: s.user_active, days: {} });\n    const d = p.days[s.date] || (p.days[s.date] = { date: s.date, h: 0, cut: 0, reason: '', open: false });\n    const base = s.status === 'closed' ? (s.actual_hours ?? s.planned_hours) : s.planned_hours;\n    d.h += base - (s.cut_hours || 0); d.full = (d.full || 0) + base; d.cut += s.cut_hours || 0;\n    if (s.cut_reason) d.reason = s.cut_reason;\n  }\n  const list = Object.values(by).map((p) => ({ ...p, days: Object.values(p.days).sort((a, b) => a.date.localeCompare(b.date)) }));\n  list.sort((a, b) => (a.id === S.me.id ? -1 : b.id === S.me.id ? 1 : a.name.localeCompare(b.name, 'ru')));\n  return list;\n}\nasync function renderCalcView() {\n  if (!S.cx.ym) S.cx.ym = S.today.slice(0, 7);\n  const k = (v, cls, label, aria) => `<button class=\"ck ${cls || ''}\" data-k=\"${v}\" aria-label=\"${aria || label}\">${label}</button>`;\n  $('#main').innerHTML = `<div class=\"${viewCls('calc')}\"><h1 class=\"lt\">Калькулятор</h1>\n    <div class=\"cal-h\" style=\"margin-bottom:6px\"><button class=\"nbtn\" onclick=\"cxMonth(-1)\" aria-label=\"Предыдущий месяц\">${ic('chevL')}</button><b id=\"cx-m\" style=\"font-size:17px\">${fmtYm(S.cx.ym)}</b><button class=\"nbtn\" onclick=\"cxMonth(1)\" aria-label=\"Следующий месяц\">${ic('chevR')}</button></div>\n    <div class=\"gf\" style=\"margin:0 0 10px\">${can('see_hours_all') ? 'Нажмите на смену — её часы добавятся в расчёт. «Все» — добавить весь месяц человека.' : 'Нажмите на смену — её часы добавятся в расчёт.'}</div>\n    <div id=\"cx-list\"><div class=\"empty\">Загрузка…</div></div>\n    <div class=\"cxbox\">\n      <div class=\"cdisp\"><div class=\"chist\" id=\"c-h\"></div><div class=\"cexpr\" id=\"c-e\">0</div><div class=\"clive\" id=\"c-l\"></div></div>\n      <button class=\"zp\" id=\"c-zp\" ${can('settings') ? '' : 'disabled'}><div><span>Зарплата</span><small id=\"c-f\"></small></div><b id=\"c-s\">0 ₽</b></button>\n      <div class=\"ckeys\" id=\"c-k\">\n        ${k('back', 'fn', `<svg viewBox=\"0 0 24 24\" class=\"i\"><path d=\"M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z\"/><path d=\"M11.5 9.5l5 5M16.5 9.5l-5 5\"/></svg>`, 'Стереть')}${k('C', 'fn', 'C', 'Очистить')}${k('%', 'fn', '%')}${k('/', 'op', '÷', 'Разделить')}\n        ${k('7', '', '7')}${k('8', '', '8')}${k('9', '', '9')}${k('*', 'op', '×', 'Умножить')}\n        ${k('4', '', '4')}${k('5', '', '5')}${k('6', '', '6')}${k('-', 'op', '−', 'Минус')}\n        ${k('1', '', '1')}${k('2', '', '2')}${k('3', '', '3')}${k('+', 'op', '+', 'Плюс')}\n        ${k('neg', '', '<span style=\"font-size:24px\">⁺∕₋</span>', 'Сменить знак')}${k('0', '', '0')}${k('.', '', ',', 'Запятая')}${k('=', 'op', '=', 'Равно')}\n      </div>\n    </div></div>`;\n  $('#c-k').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; hap('tap'); cxKey(b.dataset.k); };\n  $('#c-zp').onclick = cxRate;\n  cxDraw();\n  if (S.cx.data && S.cx.data.shifts && S.cx.loadedYm === S.cx.ym) drawCalcList();\n  await loadCalcData(); S.cx.loadedYm = S.cx.ym;\n}\nasync function cxMonth(n) { S.cx.ym = addMonths(S.cx.ym, n); $('#cx-m').textContent = fmtYm(S.cx.ym); $('#cx-list').innerHTML = '<div class=\"empty\">Загрузка…</div>'; await loadCalcData(); S.cx.loadedYm = S.cx.ym; }\nfunction drawCalcList() {\n  const box = $('#cx-list'); if (!box) return;\n  const ppl = cxPeople(), rate = S.rate || 0, t = S.cx.today || S.today;\n  if (!ppl.length) { box.innerHTML = `<div class=\"group\"><div class=\"empty\">В этом месяце смен нет</div></div>`; return; }\n  box.innerHTML = ppl.map((p) => {\n    const sum = p.days.reduce((a, d) => a + d.h, 0);\n    const chips = p.days.map((d) => {\n      const id = p.id + '|' + d.date, dd = dObj(d.date);\n      const cls = ['cch', d.full >= 12 ? 'w' : '', d.cut ? 'cut' : '', d.date > t ? 'fut' : '', S.cx.used.has(id) ? 'used' : ''].join(' ');\n      return `<button class=\"${cls}\" data-c=\"${id}\" data-h=\"${cxNum(d.h)}\" title=\"${esc(fmtDay(d.date))}${d.cut ? ' · урезано ' + hrs(d.cut) + (d.reason ? ': ' + esc(d.reason) : '') : ''}\"><span class=\"d\">${dd.getDate()} ${WS[dd.getDay()].toLowerCase()}</span><b>${cxShow(cxNum(d.h))}</b>${d.cut ? `<span class=\"m\">−${cxShow(cxNum(d.cut))}</span>` : ''}</button>`;\n    }).join('');\n    return `<div class=\"cw\"><div class=\"cw-h\">${avatar(p.name, p.color, true, p.id)}<div class=\"grow\"><div class=\"t\">${p.id === S.me.id ? 'Вы' : esc(p.name)}</div><div class=\"s\">${p.days.length} ${plural(p.days.length, 'день', 'дня', 'дней').split(' ')[1]} · ${hrs(sum)} · ${rub(sum * rate)}</div></div><button class=\"btn sm tint\" data-all=\"${p.id}\">Все</button></div><div class=\"cchips\">${chips}</div></div>`;\n  }).join('');\n  box.onclick = (e) => {\n    const all = e.target.closest('[data-all]');\n    if (all) { box.querySelectorAll(`.cch[data-c^=\"${all.dataset.all}|\"]`).forEach((c) => { if (!S.cx.used.has(c.dataset.c)) cxChip(c.dataset.c, c.dataset.h, true); }); hap('ok'); cxDraw(); return; }\n    const c = e.target.closest('.cch'); if (!c) return; hap('tap'); cxChip(c.dataset.c, c.dataset.h); cxDraw();\n  };\n}\nfunction cxChip(id, h, silent) {\n  const cx = S.cx, T = cx.tokens;\n  if (cx.used.has(id)) { // повторное нажатие убирает смену из расчёта\n    const i = T.findIndex((x) => x.chip === id);\n    if (i >= 0) { if (i > 0) T.splice(i - 1, 2); else T.splice(0, T[1] ? 2 : 1); }\n    cx.used.delete(id); return;\n  }\n  const last = T[T.length - 1];\n  if (last && last.res) { T.length = 0; cx.hist = ''; }\n  else if (last && last.t === 'n') T.push({ t: 'o', s: '+' });\n  T.push({ t: 'n', s: String(h), chip: id }); cx.used.add(id);\n}\nfunction cxKey(k) {\n  const cx = S.cx, T = cx.tokens, last = T[T.length - 1];\n  const plain = last && last.t === 'n' && !last.chip && !last.res;\n  if (/^\\d$/.test(k)) {\n    if (last && last.res) { T.length = 0; cx.used.clear(); cx.hist = ''; T.push({ t: 'n', s: k }); }\n    else if (plain) { if (last.s.replace(/[-.]/g, '').length < 10) last.s = last.s === '0' ? k : last.s === '-0' ? '-' + k : last.s + k; }\n    else { if (last && last.t === 'n') T.push({ t: 'o', s: '+' }); T.push({ t: 'n', s: k }); }\n  } else if (k === '.') {\n    if (last && last.res) { T.length = 0; cx.used.clear(); cx.hist = ''; T.push({ t: 'n', s: '0.' }); }\n    else if (plain) { if (!last.s.includes('.')) last.s += '.'; }\n    else { if (last && last.t === 'n') T.push({ t: 'o', s: '+' }); T.push({ t: 'n', s: '0.' }); }\n  } else if (CX_OPS[k]) {\n    if (!last) { if (k === '-') T.push({ t: 'n', s: '-' }); }\n    else if (last.t === 'o') last.s = k;\n    else if (last.s === '-') {}\n    else { if (last.res) delete last.res; T.push({ t: 'o', s: k }); }\n  } else if (k === '=') {\n    const v = cxEval(); if (v === null || T.length < 2) return cxDraw();\n    cx.hist = cxText() + ' ='; T.length = 0; T.push({ t: 'n', s: cxNum(v), res: true });\n  } else if (k === 'back') {\n    if (!last) {} else if (last.res) { T.length = 0; cx.hist = ''; }\n    else if (last.t === 'o') T.pop();\n    else if (last.chip) cxChip(last.chip);\n    else { last.s = last.s.slice(0, -1); if (!last.s || last.s === '-') T.pop(); }\n  } else if (k === 'C') { T.length = 0; cx.used.clear(); cx.hist = ''; }\n  else if (k === '%') { if (last && last.t === 'n' && !last.chip) { last.s = cxNum(Number(last.s) / 100); } }\n  else if (k === 'neg') { if (last && last.t === 'n' && !last.chip) last.s = last.s.startsWith('-') ? last.s.slice(1) : '-' + last.s; }\n  cxDraw();\n}\nfunction cxEval() {\n  const T = S.cx.tokens.slice(); while (T.length && T[T.length - 1].t === 'o') T.pop();\n  if (!T.length) return 0;\n  const out = [], ops = [], pr = { '+': 1, '-': 1, '*': 2, '/': 2 };\n  const apply = () => { const o = ops.pop(), b = out.pop(), a = out.pop(); out.push(o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : b === 0 ? NaN : a / b); };\n  for (const x of T) {\n    if (x.t === 'n') { const n = Number(x.s); if (!Number.isFinite(n)) return null; out.push(n); }\n    else { while (ops.length && pr[ops[ops.length - 1]] >= pr[x.s]) apply(); ops.push(x.s); }\n  }\n  while (ops.length) apply();\n  const v = out[0]; return Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;\n}\nconst cxText = () => S.cx.tokens.map((x) => (x.t === 'o' ? CX_OPS[x.s] : cxShow(x.s))).join('');\nfunction cxDraw() {\n  const e = $('#c-e'); if (!e) return;\n  const txt = cxText() || '0', v = cxEval(), rate = S.rate || 0;\n  e.textContent = txt;\n  e.style.fontSize = (txt.length > 18 ? 30 : txt.length > 12 ? 40 : txt.length > 8 ? 52 : 64) + 'px';\n  $('#c-h').textContent = S.cx.hist;\n  $('#c-l').textContent = v === null ? 'Ошибка' : S.cx.tokens.length > 1 && !S.cx.tokens[S.cx.tokens.length - 1].res ? '= ' + cxShow(cxNum(v)) : '';\n  const h = v === null ? 0 : v;\n  $('#c-s').textContent = rub(h * rate);\n  $('#c-f').innerHTML = `${esc(cxShow(cxNum(h)))} ч × ${rate} ₽${can('settings') ? ' ' + ic('pencil') : ''}`;\n  document.querySelectorAll('.cch[data-c]').forEach((c) => c.classList.toggle('used', S.cx.used.has(c.dataset.c)));\n}\nfunction cxRate() {\n  if (!can('settings')) return;\n  openSheet(`<div class=\"sh-t\">Ставка за час</div><div class=\"sh-s\">На неё умножаются часы в калькуляторе и в выгрузке Excel</div>\n    <div class=\"group\"><label class=\"cell\"><span class=\"grow t\">₽ за 1 час</span><input inputmode=\"decimal\" id=\"rt-v\" value=\"${S.rate}\" style=\"width:100px;text-align:right\"></label></div>\n    <button class=\"btn\" id=\"rt-go\">Сохранить</button>\n    <div class=\"group\" style=\"margin-top:12px\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Отмена</span></button></div>`);\n  $('#rt-go').onclick = (e) => guard(e.currentTarget, async () => { const v = String($('#rt-v').value).replace(',', '.'); await api('admin/settings', { rate: v }); S.rate = Number(v); closeSheet(); toast('Ставка: ' + v + ' ₽/ч', 'ok'); cxDraw(); drawCalcList(); });\n}\ndocument.addEventListener('keydown', (e) => {\n  if (S.view !== 'calc' || sheetOpen() || e.metaKey || e.ctrlKey || /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) return;\n  const map = { Enter: '=', '=': '=', Backspace: 'back', Escape: 'C', Delete: 'C', ',': '.', '.': '.', '+': '+', '-': '-', '*': '*', '/': '/', '%': '%' };\n  const k = /^\\d$/.test(e.key) ? e.key : map[e.key]; if (!k) return;\n  e.preventDefault(); cxKey(k);\n});\n\n// ================= профиль сотрудника =================\n// Открывается поверх любой вкладки; «Назад» возвращает туда, откуда пришли (стек — можно ходить от напарника к напарнику)\nconst WS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];\nconst plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c); };\nasync function openProfile(uid) {\n  closeSheet();\n  if (S.view !== 'profile') { S.back = { view: S.view, adminTab: S.adminTab }; S.pstack = []; }\n  else if (S.prof && S.prof.uid !== uid) S.pstack.push(S.prof.uid);\n  else if (S.prof && S.prof.uid === uid) return;\n  S.view = 'profile';\n  S.prof = { uid, ym: S.today.slice(0, 7), sel: null };\n  toTop();\n  $('#main').innerHTML = '<div class=\"empty\">Загрузка…</div>';\n  await renderProfile();\n}\nfunction profileBack() {\n  if (S.pstack && S.pstack.length) { const uid = S.pstack.pop(); S.prof = { uid, ym: S.today.slice(0, 7), sel: null }; toTop(); return renderProfile(); }\n  const b = S.back || { view: 'cal' }; S.back = null; S.prof = null;\n  if (b.view === 'admin') S.adminTab = b.adminTab;\n  showView(b.view);\n}\nasync function profMonth(n) { S.prof.ym = addMonths(S.prof.ym, n); S.prof.sel = null; S.prof.anim = n > 0 ? 'fromR' : 'fromL'; await renderProfile(); }\n\n// смены сотрудника за день, склеенные в один отрезок, если идут подряд (6 + 6 = 12 ч)\nfunction mergeRuns(list) {\n  const runs = [];\n  for (const s of [...list].sort((a, b) => a.start_time.localeCompare(b.start_time))) {\n    const r = runs[runs.length - 1];\n    if (r && r.user_id === s.user_id && r.end === s.start_time) { r.end = s.end_time; r.hours += s.planned_hours; r.items.push(s); continue; }\n    runs.push({ user_id: s.user_id, name: s.user_name, color: s.user_color, start: s.start_time, end: s.end_time, hours: s.planned_hours, items: [s] });\n  }\n  return runs;\n}\n\nasync function renderProfile() {\n  const P = S.prof; if (!P) return;\n  let r;\n  try { r = await api(`profile?user_id=${P.uid}&ym=${P.ym}`); } catch (e) { toast(e.message, 'err'); if (!P.data) profileBack(); return; }\n  if (S.view !== 'profile' || S.prof !== P) return;\n  P.data = r;\n  const u = r.user, me = u.id === S.me.id;\n  document.querySelectorAll('.tab[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === (S.back && S.back.view)));\n  setNav(u.name, `<button class=\"nbtn\" onclick=\"profileBack()\">${ic('chevL')}Назад</button>`, can('users') ? `<button class=\"nbtn\" onclick=\"editUser(${u.id})\" aria-label=\"Изменить\">${ic('pencil')}</button>` : '');\n  const by = {};\n  for (const s of r.shifts) (by[s.date] = by[s.date] || []).push(s);\n  const ownOf = (date) => (by[date] || []).filter((s) => s.user_id === u.id);\n  const mates = {}; // с кем делил дни\n  for (const [date, list] of Object.entries(by)) {\n    const others = list.filter((s) => s.user_id !== u.id);\n    for (const s of others) {\n      const m = (mates[s.user_id] = mates[s.user_id] || { id: s.user_id, name: s.user_name, color: s.user_color, days: new Set(), hours: 0 });\n      m.days.add(date); m.hours += s.planned_hours;\n    }\n  }\n  const mateList = Object.values(mates).sort((a, b) => b.days.size - a.days.size);\n  if (!P.sel || P.sel.slice(0, 7) !== P.ym) {\n    const workedDates = Object.keys(by).sort();\n    P.sel = (r.today.slice(0, 7) === P.ym && (by[r.today] || ownOf(r.today).length)) ? r.today\n      : workedDates.find((x) => x >= r.today) || workedDates[workedDates.length - 1] || (r.today.slice(0, 7) === P.ym ? r.today : P.ym + '-01');\n  }\n  // неделя\n  const week = r.week.map((w, k) => { const d = dObj(w.date); return `<div class=\"${w.worked ? 'on' : ''}\" style=\"--d:${k * 35}ms\"><span class=\"d\">${WS[d.getDay()]}</span><span class=\"n ${w.date === r.today ? 'ul' : ''}\">${d.getDate()}</span><span class=\"o\">${ic('check')}</span></div>`; }).join('');\n  // месяц\n  const [y, m] = P.ym.split('-').map(Number);\n  const off = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = Number(lastDay(P.ym).slice(8));\n  let grid = '<div></div>'.repeat(off);\n  for (let i = 1; i <= n; i++) {\n    const date = P.ym + '-' + String(i).padStart(2, '0');\n    const own = ownOf(date), past = date <= r.today;\n    const h = own.reduce((a, s) => a + s.planned_hours, 0);\n    let cls = 'pt';\n    if (own.length) cls += past ? (h >= 12 ? ' w12' : ' w') : ' plan';\n    else if (!past) cls += ' fut';\n    if (date === P.sel) cls += ' sel';\n    const others = [...new Map((by[date] || []).filter((s) => s.user_id !== u.id).map((s) => [s.user_id, s.user_color])).values()].slice(0, 3);\n    grid += `<button class=\"${cls}\" data-date=\"${date}\"><span class=\"${date === r.today ? 'ul' : ''}\">${i}</span>${others.length ? `<span class=\"pd\">${others.map((c) => `<i style=\"background:${esc(c)}\"></i>`).join('')}</span>` : ''}</button>`;\n  }\n  const t = r.totals;\n  const kpi = (icon, color, v, l, k) => `<div class=\"kpi\" style=\"--d:${k * 40}ms\"><div class=\"sq\" style=\"background:${color}\">${ic(icon)}</div><b>${v}</b><span>${l}</span></div>`;\n  const role = u.role === 'admin' ? 'руководитель' : 'сотрудник';\n  $('#main').innerHTML = `<div class=\"${viewCls('p' + u.id + P.ym)}\">\n    <div class=\"ph\">${avatar(u.name, u.color, 'xl', u.id)}<h2>${esc(u.name)}${me ? ' <span class=\"pill b\" style=\"vertical-align:middle\">это вы</span>' : ''}</h2><div class=\"s\">${role}${u.login ? ' · ' + esc(u.login) : ''}${u.active ? '' : ' · удалён'}</div></div>\n    <div class=\"calc\">\n      <div class=\"streak\"><b class=\"${r.streak ? '' : 'zero'}\">${plural(r.streak, 'день', 'дня', 'дней')} подряд</b><span>${r.week_count} из 7 за неделю</span></div>\n      <div class=\"wk\">${week}</div>\n      <div class=\"hr\"></div>\n      <div class=\"pm-h\"><b>${fmtYm(P.ym)}</b><div><button class=\"nbtn\" onclick=\"profMonth(-1)\" aria-label=\"Предыдущий месяц\">${ic('chevL')}</button><button class=\"nbtn\" onclick=\"profMonth(1)\" aria-label=\"Следующий месяц\">${ic('chevR')}</button></div></div>\n      <div class=\"pwd\"><span>пн</span><span>вт</span><span>ср</span><span>чт</span><span>пт</span><span>сб</span><span>вс</span></div>\n      <div class=\"pg\" id=\"pgrid\">${grid}</div>\n      <div class=\"legend2\"><span><i style=\"background:var(--green)\"></i>12 ч</span><span><i style=\"background:var(--green-t)\"></i>6 ч</span><span><i style=\"box-shadow:inset 0 0 0 1.8px var(--green)\"></i>впереди</span><span><i style=\"background:var(--blue);border-radius:50%;width:8px;height:8px\"></i>с кем работал(а)</span></div>\n    </div>\n    <div class=\"kpis\">\n      ${kpi('cal', 'var(--orange)', t.days, plural(t.days, 'день', 'дня', 'дней').replace(/^\\d+ /, '') + ' в месяце', 0)}\n      ${kpi('clock', 'var(--blue)', hrs(t.planned_hours), 'запланировано', 1)}\n      ${r.full ? kpi('done', 'var(--green)', hrs(t.actual_hours), 'отработано', 2) : kpi('people', 'var(--teal)', mateList.length, 'напарников', 2)}\n      ${kpi('sun', 'var(--purple)', t.full_days, 'дней по 12 ч', 3)}\n    </div>\n    <div id=\"pday\"></div>\n    <div class=\"gh\">С кем ${u.active ? 'работает' : 'работал(а)'} — ${MN[m - 1].toLowerCase()}</div>\n    <div class=\"group\">${mateList.length ? mateList.map((x) => `<button class=\"cell\" data-prof=\"${x.id}\">${avatar(x.name, x.color, 'lg', x.id)}<div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${esc(x.name)}${x.id === S.me.id ? ' <span class=\"pill b\">вы</span>' : ''}</div><div class=\"s\">${plural(x.days.size, 'общий день', 'общих дня', 'общих дней')} · ${[...x.days].sort().slice(0, 4).map((dd) => dObj(dd).getDate()).join(', ')}${x.days.size > 4 ? '…' : ''}</div></div>${ic('chevR', 'chev')}</button>`).join('') : '<div class=\"empty\">В этом месяце смены ни с кем не пересекались</div>'}</div>\n  </div>`;\n  const pg = $('#pgrid');\n  if (P.anim) { pg.classList.add(P.anim); P.anim = null; }\n  pg.onclick = (e) => { const b = e.target.closest('.pt'); if (!b) return; P.sel = b.dataset.date; pg.querySelectorAll('.pt').forEach((x) => x.classList.toggle('sel', x === b)); renderProfileDay(); };\n  let x0 = null, y0 = 0;\n  pg.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });\n  pg.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) profMonth(dx < 0 ? 1 : -1); }, { passive: true });\n  $('#main').querySelectorAll('.group [data-prof]').forEach((b) => (b.onclick = () => openProfile(Number(b.dataset.prof))));\n  renderProfileDay();\n}\n\nfunction renderProfileDay() {\n  const P = S.prof, r = P.data, u = r.user, date = P.sel, box = $('#pday'); if (!box) return;\n  const list = r.shifts.filter((s) => s.date === date);\n  const own = mergeRuns(list.filter((s) => s.user_id === u.id));\n  const others = mergeRuns(list.filter((s) => s.user_id !== u.id));\n  const past = date < r.today;\n  const status = (run) => run.items.every((s) => s.status === 'closed') ? `<span class=\"pill g\">${ic('lock')}закрыта</span>` : past ? '<span class=\"pill r\">ждёт закрытия</span>' : date === r.today ? '<span class=\"pill b\">сегодня</span>' : '<span class=\"pill n\">впереди</span>';\n  box.innerHTML = `<div class=\"gh\">${fmtDay(date)}, ${wd(date)}</div>\n    <div class=\"group\">${own.length ? own.map((run) => `<div class=\"cell\"><span class=\"sq\" style=\"background:var(--green)\">${ic('check')}</span><div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${run.start} – ${run.end}</div><div class=\"s\">${esc(u.name)} · ${hrs(run.hours)}</div></div>${status(run)}</div>`).join('')\n      : `<div class=\"cell\"><span class=\"sq\" style=\"background:var(--fill3)\">${ic('x')}</span><span class=\"grow t\" style=\"color:var(--sec)\">${past ? 'Не работал(а)' : 'Смен нет'}</span></div>`}\n    ${others.map((run) => `<button class=\"cell\" data-prof=\"${run.user_id}\">${avatar(run.name, run.color, true, run.user_id)}<div class=\"grow\"><div class=\"t\">${run.user_id === S.me.id ? 'Вы' : esc(run.name)}</div><div class=\"s\">вместе · ${run.start} – ${run.end} · ${hrs(run.hours)}</div></div>${ic('chevR', 'chev')}</button>`).join('')}</div>`;\n  box.querySelectorAll('[data-prof]').forEach((b) => (b.onclick = () => openProfile(Number(b.dataset.prof))));\n}\n\n// ================= статистика / мои часы =================\nfunction statRange() {\n  const st = S.st;\n  if (st.mode === 'week') { const shift = (dObj(st.anchor).getDay() + 6) % 7; const from = addDays(st.anchor, -shift); return { from, to: addDays(from, 6), label: fmtDay(from) + ' — ' + fmtDay(addDays(from, 6)) }; }\n  if (st.mode === 'custom' && st.from && st.to) return { from: st.from, to: st.to, label: fmtDay(st.from) + ' — ' + fmtDay(st.to) };\n  const ym = st.anchor.slice(0, 7); return { from: ym + '-01', to: lastDay(ym), label: fmtYm(ym) };\n}\nfunction statMove(n) { if (S.st.mode === 'week') S.st.anchor = addDays(S.st.anchor, 7 * n); else S.st.anchor = addMonths(S.st.anchor.slice(0, 7), n) + '-01'; loadStats(); }\nconst ST_LABEL = { booked: ['Запланирована', 'b'], closed: ['Закрыта', 'g'] };\n\n// ----- блок «Уведомления» в «Мои часы» -----\nfunction pushBlock() {\n  if (inTG()) return `<div class=\"gh\">Уведомления</div><div class=\"group nf\"><div class=\"cell\"><span class=\"sq\" style=\"background:#2aabee\">${ic('bell')}</span><div class=\"grow\"><div class=\"t\">Приходят от бота в Telegram</div><div class=\"s\">Чтобы получать системные уведомления на телефон — откройте приложение в браузере и установите на экран</div></div></div></div><div style=\"height:22px\"></div>`;\n  const perm = pushOK() ? Notification.permission : 'unsupported';\n  const on = perm === 'granted' && S.pushInfo && S.pushInfo.devices > 0;\n  const info = S.pushInfo || { prefs: {}, types: {} };\n  const state = on ? `<span class=\"pill g\">${ic('check')}включены</span>` : perm === 'denied' ? '<span class=\"pill r\">заблокированы</span>' : perm === 'unsupported' ? '<span class=\"pill n\">не поддерживаются</span>' : '<span class=\"pill r\">выключены</span>';\n  return `<div class=\"gh\">Системные уведомления</div><div class=\"group nf\">\n    <div class=\"cell\"><span class=\"sq\" style=\"background:var(--red)\">${ic('bell')}</span><div class=\"grow\"><div class=\"t\">На этом устройстве</div><div class=\"s\">${on ? 'всего устройств: ' + info.devices : perm === 'unsupported' ? (isIOS() ? 'на iPhone — только из приложения на экране «Домой»' : 'этот браузер их не умеет') : 'нажмите, чтобы включить'}</div></div>${state}</div>\n    ${!on && perm !== 'unsupported' ? `<button class=\"cell blue\" id=\"pu-on\"><span class=\"t\" style=\"padding-left:42px;font-weight:600\">Включить уведомления</span></button>` : ''}\n    ${Object.entries(info.types || {}).map(([k, t]) => `<label class=\"cell\"><span class=\"grow t\" style=\"padding-left:42px;font-size:16px\">${esc(t)}</span><input type=\"checkbox\" class=\"sw\" data-pp=\"${k}\" ${info.prefs[k] ? 'checked' : ''}></label>`).join('')}\n    ${on ? `<button class=\"cell blue\" id=\"pu-test\"><span class=\"t\" style=\"padding-left:42px\">Прислать тестовое уведомление</span></button>` : ''}\n  </div><div class=\"gf\">Уведомления приходят, даже когда приложение закрыто.</div>`;\n}\nfunction bindPushBlock() {\n  const on = $('#pu-on'); if (on) on.onclick = () => guard(on, async () => { const r = await pushSetup(true); if (r === 'ok') { S.pushInfo = await api('push/info'); toast('Уведомления включены', 'ok'); api('push/test', {}).catch(() => {}); loadStats(); } else showGate(r === 'denied' ? 'denied' : 'ask'); });\n  const tst = $('#pu-test'); if (tst) tst.onclick = () => guard(tst, async () => { const r = await api('push/test', {}); toast(r.sent ? 'Отправлено — проверьте уведомления' : 'Не удалось доставить: подпишитесь заново', r.sent ? 'ok' : 'err'); });\n  document.querySelectorAll('[data-pp]').forEach((x) => (x.onchange = () => guard(null, async () => {\n    const body = {}; document.querySelectorAll('[data-pp]').forEach((y) => (body[y.dataset.pp] = y.checked));\n    const r = await api('push/prefs', body); S.pushInfo.prefs = r.prefs; hap('tap');\n  })));\n}\n\n// ----- блок «Telegram» в «Мои часы» -----\nfunction tgBlock() {\n  if (!S.bot) return can('settings') ? `<div class=\"gh\">Telegram</div><div class=\"group nf\"><button class=\"cell\" onclick=\"openAdmin('tg')\"><span class=\"sq\" style=\"background:#2aabee\">${ic('bot')}</span><div class=\"grow\"><div class=\"t\">Бот ещё не подключён</div><div class=\"s\">Управление → Telegram → «Подключить бота»</div></div>${ic('chevR', 'chev')}</button></div><div style=\"height:22px\"></div>` : '';\n  if (S.me.tg_id) return `<div class=\"gh\">Telegram</div><div class=\"group nf\">\n    <div class=\"cell\"><span class=\"sq\" style=\"background:#2aabee\">${ic('send')}</span><div class=\"grow\"><div class=\"t\">Telegram подключён</div><div class=\"s\">${S.me.tg_username ? '@' + esc(S.me.tg_username) + ' · ' : ''}бот @${esc(S.bot)}</div></div><span class=\"pill g\">${ic('check')}</span></div>\n    <label class=\"cell\"><span class=\"sq\" style=\"background:var(--red)\">${ic('bell')}</span><span class=\"grow t\">Уведомления о сменах</span><input type=\"checkbox\" class=\"sw\" id=\"tg-ntf\" ${S.me.tg_notify ? 'checked' : ''}></label>\n    <button class=\"cell blue\" id=\"tg-open\"><span class=\"t\" style=\"padding-left:42px\">Открыть бота</span></button>\n    <button class=\"cell red\" id=\"tg-off\"><span class=\"t\" style=\"padding-left:42px\">Отключить Telegram</span></button></div>\n    <div class=\"gf\">Напоминания перед сменой, «вас назначили», «освободилась смена» — с кнопкой «Забрать».</div>`;\n  return `<div class=\"gh\">Telegram</div><div class=\"group nf\"><button class=\"cell\" id=\"tg-link\"><span class=\"sq\" style=\"background:#2aabee\">${ic('send')}</span><div class=\"grow\"><div class=\"t\" style=\"color:var(--blue);font-weight:600\">Подключить Telegram</div><div class=\"s\">Напоминания о сменах и кнопка «Забрать» прямо в чате</div></div>${ic('chevR', 'chev')}</button></div>\n    <div class=\"gf\">Откроется бот @${esc(S.bot)} — нажмите «Старт», и аккаунт привяжется.</div>`;\n}\nfunction bindTgBlock() {\n  const l = $('#tg-link');\n  if (l) l.onclick = () => guard(l, async () => {\n    const r = await api('tg/link-code', {});\n    openTgLink(r.url);\n    toast('Нажмите «Старт» в боте — затем вернитесь сюда', 'inf');\n    const until = Date.now() + 5 * 60000; // ждём привязку и обновляем экран\n    const iv = setInterval(async () => { if (Date.now() > until || S.view !== 'me') return clearInterval(iv); try { const me = (await api('me')).user; if (me.tg_id) { clearInterval(iv); S.me = me; toast('Telegram подключён', 'ok'); loadStats(); } } catch {} }, 3000);\n  });\n  const n = $('#tg-ntf'); if (n) n.onchange = () => guard(null, async () => { await api('tg/notify', { on: n.checked }); S.me.tg_notify = n.checked ? 1 : 0; toast(n.checked ? 'Уведомления включены' : 'Уведомления выключены', 'ok'); });\n  const o = $('#tg-open'); if (o) o.onclick = () => openTgLink('https://t.me/' + S.bot);\n  const off = $('#tg-off'); if (off) off.onclick = async () => { if (!(await askConfirm('Отключить Telegram?', 'Уведомления в Telegram перестанут приходить', 'Отключить', true))) return; try { await api('tg/unlink', {}); S.me.tg_id = null; toast('Telegram отключён', 'ok'); loadStats(); } catch (e) { toast(e.message, 'err'); } };\n}\n\nasync function loadStats() {\n  const r = statRange();\n  const uid = can('see_hours_all') ? S.st.user : String(S.me.id);\n  let st, list = null, hist = null, users = [], teamList = null;\n  try {\n    const q = `from=${r.from}&to=${r.to}`;\n    const calls = [api('stats?' + q + (can('see_hours_all') && uid ? '&user_id=' + uid : '')), uid ? api('shifts?' + q + '&user_id=' + uid) : null, !can('see_hours_all') ? api('history') : null, can('see_hours_all') ? api('admin/users') : null, !can('see_hours_all') ? api('team') : null, api('me')];\n    const res = await Promise.all(calls);\n    if (res[5] && res[5].user) S.me = res[5].user;\n    try { S.pushInfo = await api('push/info'); } catch {}\n    st = res[0]; list = res[1]; hist = res[2]; users = res[3] ? res[3].users : []; teamList = res[4] ? res[4].users : null;\n  } catch (e) { $('#main').innerHTML = `<div class=\"empty\">${esc(e.message)}</div>`; return; }\n  if (S.view !== 'me') return;\n  const t = st.total, m = S.st.mode;\n  const kpi = (icon, color, v, l, k) => `<div class=\"kpi\" style=\"--d:${k * 40}ms\"><div class=\"sq\" style=\"background:${color}\">${ic(icon)}</div><b>${v}</b><span>${l}</span></div>`;\n  const selU = users.find((u) => String(u.id) === S.st.user);\n  let html = `<div class=\"${viewCls('st' + r.from + r.to + uid)}\"><h1 class=\"lt\">${can('see_hours_all') ? 'Часы' : 'Мои часы'}</h1>\n    ${!can('see_hours_all') ? `<div class=\"group\"><button class=\"cell\" onclick=\"openProfile(S.me.id)\">${avatar(S.me.name, S.me.color, 'lg', S.me.id)}<div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${esc(S.me.name)}</div><div class=\"s\">Мой профиль и календарь</div></div>${ic('chevR', 'chev')}</button></div>` : ''}\n    ${seg('st-mode', [['week', 'Неделя'], ['month', 'Месяц'], ['custom', 'Период']], m)}\n    ${m !== 'custom'\n      ? `<div class=\"cal-h\" style=\"margin-bottom:12px\"><button class=\"nbtn\" onclick=\"statMove(-1)\" aria-label=\"Назад\">${ic('chevL')}</button><b style=\"font-size:17px\">${r.label}</b><button class=\"nbtn\" onclick=\"statMove(1)\" aria-label=\"Вперёд\">${ic('chevR')}</button></div>`\n      : `<div class=\"group\"><label class=\"cell\"><span class=\"grow t\">С</span><input type=\"date\" id=\"cf\" value=\"${S.st.from}\"></label><label class=\"cell\"><span class=\"grow t\">По</span><input type=\"date\" id=\"ct\" value=\"${S.st.to}\"></label></div>`}\n    ${can('see_hours_all') ? `<div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Сотрудник</span><select id=\"st-u\"><option value=\"\">Все</option>${users.map((u) => `<option value=\"${u.id}\" ${String(u.id) === S.st.user ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label></div>` : ''}\n    <div class=\"kpis\">\n      ${kpi('clock', 'var(--blue)', hrs(t.planned_hours), 'запланировано', 0)}\n      ${kpi('done', 'var(--green)', hrs(t.actual_hours), 'отработано (закрытые)', 1)}\n      ${kpi('cal', 'var(--orange)', t.shifts, 'всего смен', 2)}\n      ${kpi('sun', 'var(--purple)', t.full_days, 'полных дней (12 ч)', 3)}\n      <div class=\"kpi wide\" style=\"--d:160ms;display:flex;align-items:center;gap:12px\"><div class=\"sq\" style=\"background:var(--teal);margin:0\">${ic('moon')}</div><div><b style=\"font-size:20px\">${t.single_shifts}</b><span>неполных дней</span></div></div>\n      ${t.cut_hours ? `<div class=\"kpi wide\" style=\"--d:200ms;display:flex;align-items:center;gap:12px\"><div class=\"sq\" style=\"background:var(--red);margin:0\">${ic('scissors')}</div><div><b style=\"font-size:20px;color:var(--red)\">−${hrs(t.cut_hours)}</b><span>урезано (уже вычтено из часов)</span></div></div>` : ''}\n    </div>`;\n  if (can('see_hours_all') && !uid) {\n    html += `<div class=\"gh\">По сотрудникам</div><div class=\"group\">${st.rows.map((x) => `<button class=\"cell\" data-prof=\"${x.id}\">${avatar(x.name, x.color, 'lg', x.id)}<div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${esc(x.name)}${x.active ? '' : ' <span class=\"pill n\">удалён</span>'}</div><div class=\"s\">${x.shifts} смен · 12 ч: ${x.full_days} · меньше: ${x.single_shifts}${x.cut_hours ? ` · <span style=\"color:var(--red)\">−${hrs(x.cut_hours)}</span>` : ''}</div></div><div style=\"text-align:right\"><div class=\"t\" style=\"font-weight:600\">${hrs(x.planned_hours)}</div><div class=\"s\">факт ${hrs(x.actual_hours)}</div></div>${ic('chevR', 'chev')}</button>`).join('') || '<div class=\"empty\">Нет сотрудников</div>'}</div>`;\n  }\n  if (list) {\n    html += `<div class=\"gh\">${selU ? esc(selU.name) + ' — смены' : 'Смены за период'}</div><div class=\"group\">${list.shifts.length ? list.shifts.map((s) => {\n      let tag = ST_LABEL[s.status] || [s.status, 'n'];\n      if (s.status === 'booked' && s.date < list.today) tag = ['Ждёт закрытия', 'r'];\n      const base = s.status === 'closed' ? (s.actual_hours ?? s.planned_hours) : s.planned_hours;\n      return `<div class=\"cell\"><div class=\"grow\"><div class=\"t\">${fmtDay(s.date)}, ${wd(s.date)}</div><div class=\"s\">${s.start_time} – ${s.end_time}${s.cut_hours ? `<br><span style=\"color:var(--red)\">−${hrs(s.cut_hours)}${s.cut_reason ? ' · ' + esc(s.cut_reason) : ''}</span>` : ''}</div></div><span class=\"pill ${tag[1]}\">${tag[0]}</span><b style=\"min-width:48px;text-align:right${s.cut_hours ? ';color:var(--red)' : ''}\">${hrs(base - (s.cut_hours || 0))}</b></div>`;\n    }).join('') : '<div class=\"empty\">Смен нет</div>'}</div>`;\n  }\n  html += pushBlock();\n  html += tgBlock();\n  if (teamList && teamList.length) {\n    html += `<div class=\"gh\">Команда</div><div class=\"group\">${teamList.map((x) => `<button class=\"cell\" data-prof=\"${x.id}\">${avatar(x.name, x.color, 'lg', x.id)}<div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${esc(x.name)}${x.id === S.me.id ? ' <span class=\"pill b\">вы</span>' : ''}</div><div class=\"s\">${x.next_date ? 'ближайшая смена — ' + (x.next_date === S.today ? 'сегодня' : fmtDay(x.next_date)) : 'смен впереди нет'} · ${plural(x.days30, 'день', 'дня', 'дней')} за месяц</div></div>${ic('chevR', 'chev')}</button>`).join('')}</div>`;\n  }\n  if (hist) html += `<div class=\"gh\">История</div><div class=\"group\">${histHtml(hist.items) || '<div class=\"empty\">Пока пусто</div>'}</div>`;\n  html += `<div class=\"group\"><button class=\"cell center red\" onclick=\"logout()\">${ic('logout')}<span class=\"t\">Выйти</span></button></div></div>`;\n  $('#main').innerHTML = html;\n  bindTgBlock(); bindPushBlock();\n  onSeg('st-mode', (v) => { S.st.mode = v; if (v === 'custom' && !S.st.from) { S.st.from = S.today.slice(0, 7) + '-01'; S.st.to = lastDay(S.today.slice(0, 7)); } loadStats(); });\n  const cf = $('#cf'), ct = $('#ct');\n  if (cf) cf.onchange = ct.onchange = () => { if (cf.value && ct.value) { S.st.from = cf.value; S.st.to = ct.value; loadStats(); } };\n  const su = $('#st-u'); if (su) su.onchange = () => { S.st.user = su.value; loadStats(); };\n  $('#main').querySelectorAll('[data-prof]').forEach((b) => (b.onclick = () => openProfile(Number(b.dataset.prof))));\n}\n\nconst ACT = {\n  book: 'занял(а) смену', cancel: 'отменил(а) смену', admin_assign: 'назначен(а) на смену', admin_unassign: 'снят(а) — смена передана другому',\n  admin_move: 'смена перенесена', admin_remove: 'снят(а) со смены', admin_close: 'смена закрыта', admin_hours: 'исправлены часы',\n  admin_reopen: 'смена открыта заново', admin_close_past: 'закрыты прошедшие смены', admin_settings: 'изменены настройки',\n  user_create: 'добавлен сотрудник', user_update: 'изменены данные сотрудника', user_delete: 'удалён сотрудник',\n  slot_create: 'добавлен слот', slot_update: 'изменён слот', slot_delete: 'удалён слот',\n  report_send: 'отправил(а) отчёт', report_delete: 'удалён отчёт', dept_open: 'открыл(а) отдел', tg_message: 'сообщение в Telegram',\n};\nconst RED = new Set(['cancel', 'admin_remove', 'admin_unassign', 'user_delete', 'report_delete']);\nfunction histHtml(items) {\n  return items.map((h) => `<div class=\"cell\"><div class=\"grow\"><div class=\"t\" style=\"font-size:15px\">${h.user_name ? esc(h.user_name) + ' — ' : ''}<span style=\"${RED.has(h.action) ? 'color:var(--red)' : ''}\">${ACT[h.action] || esc(h.action)}</span>${h.shift_date ? ' · ' + fmtDay(h.shift_date) : ''}${h.slot_label ? ' ' + esc(h.slot_label) : ''}</div>\n    <div class=\"s\">${fmtTs(h.ts)}${h.actor_name && h.actor_name !== h.user_name ? ' · кем: ' + esc(h.actor_name) : ''}${h.details && h.action !== 'admin_settings' ? ' · ' + esc(h.details) : ''}</div></div></div>`).join('');\n}\n\n// ================= отчёты =================\nconst DEPT_NAME = { machines: 'Машинки', vata: 'Вата', both: 'Оба отдела' };\nconst REP_FIELDS = {\n  machines: [\n    { h: 'Машинки' },\n    { k: 'cash', l: 'Нал', dec: 1 }, { k: 'cashless', l: 'Б/н', dec: 1 }, { k: 'promo', l: 'Прокатов акции' },\n    { k: 'clients', l: 'Клиентов общее' }, { k: 'period', l: 'Откатались в период', auto: 'clients', man: 'periodManual' },\n    { k: 'total', l: 'Итог', calc: ['cash', 'cashless'] },\n    { h: 'Тележки' },\n    { k: 'cartCash', l: 'Нал', dec: 1 }, { k: 'cartCashless', l: 'Б/н', dec: 1 }, { k: 'cartClients', l: 'Клиентов общее' },\n    { k: 'cartPeriod', l: 'Откатались в период', auto: 'cartClients', man: 'cartPeriodManual' },\n    { k: 'cartTotal', l: 'Итог', calc: ['cartCash', 'cartCashless'] },\n    { h: 'Розыгрыш' }, { k: 'raffle', l: 'Розыгрыш' },\n  ],\n  vata: [\n    { h: 'Вата' }, { k: 'cashless', l: 'Б/н', dec: 1 }, { k: 'cash', l: 'Нал', dec: 1 }, { k: 'cups', l: 'Стаканов' },\n    { k: 'total', l: 'Итого', calc: ['cash', 'cashless'] },\n  ],\n};\nS.rep = { dept: 'machines', openDept: 'vata', ctx: null, photo: null, photoUrl: null };\nconst toN = (v) => { const n = Number(String(v ?? '').replace(',', '.').replace(/\\s/g, '')); return Number.isFinite(n) ? n : 0; };\nconst fmtMoney = (n) => (Math.round(n * 100) / 100).toLocaleString('ru-RU');\nconst newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));\nconst draftKey = (dept) => `rep:${S.me.id}:${dept}:${S.rep.ctx ? S.rep.ctx.today : S.today}`;\nfunction loadDraft(dept) {\n  let d = null;\n  try { d = JSON.parse(localStorage.getItem(draftKey(dept)) || 'null'); } catch {}\n  if (!d) d = { values: {}, client_id: newId() };\n  if (!d.client_id) d.client_id = newId();\n  if (dept === 'machines' && d.values.raffle === undefined && S.rep.ctx) d.values.raffle = String(S.rep.ctx.raffle_default);\n  return d;\n}\nfunction saveDraft(dept, d) { try { localStorage.setItem(draftKey(dept), JSON.stringify(d)); } catch {} }\n\nasync function renderReport() {\n  $('#main').innerHTML = '<div class=\"empty\">Загрузка…</div>';\n  try { S.rep.ctx = await api('reports/context'); } catch (e) { $('#main').innerHTML = `<div class=\"empty\">${esc(e.message)}</div>`; return; }\n  if (S.view !== 'rep') return;\n  const c = S.rep.ctx;\n  const depts = repDepts();\n  if (depts.length && !depts.includes(S.rep.dept)) S.rep.dept = depts[0];\n  const openOpts = [['machines', 'Машинки'], ['vata', 'Вата'], ['both', 'Оба']];\n  $('#main').innerHTML = `<div class=\"view\"><h1 class=\"lt\">Отчёт</h1>\n  ${c.tg_ready ? '' : `<div class=\"note r\">${ic('warn')}<span>Telegram-бот не настроен: отчёты сохраняются, но в чаты не уходят. ${can('settings') ? 'Настройте в «Управление → Telegram».' : 'Сообщите руководителю.'}</span></div>`}\n  ${can('open_dept') ? `<div class=\"gh\">Открытие отдела</div>\n  <div class=\"group\" style=\"padding:12px 12px 14px\">\n    ${seg('open-seg', openOpts, S.rep.openDept)}\n    <div class=\"slide\" id=\"slide\"><div class=\"slide-fill\" id=\"sfill\"></div><div class=\"slide-txt\" id=\"stxt\">Сдвиньте — отдел открыт</div><div class=\"slide-knob\" id=\"knob\">${ic('arrowR')}</div></div>\n    <div id=\"opens\" style=\"margin-top:10px\"></div>\n  </div>` : '<div id=\"opens\" class=\"hidden\"></div>'}\n  ${depts.length ? `<div class=\"gh\">Отчёт</div>\n  ${depts.length > 1 ? seg('dept-seg', depts.map((d) => [d, DEPT_NAME[d]]), S.rep.dept) : ''}\n  <div id=\"rep-info\"></div>\n  <div id=\"rep-form\"></div>` : `<div class=\"note\">${ic('lock')}<span>Отправлять отчёты вам не разрешено. Если это ошибка — напишите руководителю.</span></div><div id=\"rep-info\" class=\"hidden\"></div>`}\n  <div class=\"gh\" id=\"rep-list-h\">Отчёты за сегодня</div><div class=\"group\" id=\"rep-list\"></div>\n  <div class=\"rep-dock hidden\" id=\"rep-dock\"></div></div>`;\n  onSeg('open-seg', (v) => (S.rep.openDept = v));\n  onSeg('dept-seg', (v) => { S.rep.dept = v; clearPhoto(); renderRepForm(); renderRepInfo(); });\n  if (can('open_dept')) initSlider();\n  if (depts.length) renderRepForm();\n  renderRepInfo();\n}\n\nfunction renderRepInfo() {\n  const c = S.rep.ctx; if (!c || !$('#rep-info')) return;\n  const dept = S.rep.dept, last = c.last[dept];\n  let info = last ? `<div class=\"note\">${ic('clock')}<span>Прошлый отчёт: <b>${esc(last.time)}</b> · ${esc(last.user_name)}${dept === 'machines' ? ` · клиентов ${last.clients}, тележки ${last.cartClients}` : ''}</span></div>`\n    : `<div class=\"note\">${ic('info')}<span>Сегодня отчётов по «${DEPT_NAME[dept]}» ещё не было${dept === 'machines' ? ' — «в период» = «клиентов общее»' : ''}.</span></div>`;\n  if (!c.my_shifts.length && !can('shifts')) info += `<div class=\"note r\">${ic('cal')}<span>Сегодня у вас нет смены в графике. Если вы работаете — займите смену в календаре.</span></div>`;\n  $('#rep-info').innerHTML = info;\n  $('#opens').innerHTML = c.opens.length\n    ? c.opens.map((o) => `<div style=\"display:flex;align-items:center;gap:8px;font-size:14px;color:var(--sec);padding:3px 2px\"><span style=\"color:var(--green)\">${ic('done')}</span><span class=\"grow\" style=\"flex:1\">${DEPT_NAME[o.dept]} — ${esc(o.time)}, ${esc(o.user_name)}</span>${o.tg_ok ? '' : '<span class=\"pill r\">не ушло</span>'}</div>`).join('')\n    : '<div style=\"font-size:14px;color:var(--sec);text-align:center\">Сегодня отделы ещё не открывали</div>';\n  const list = c.reports.filter((r) => r.dept === dept);\n  $('#rep-list-h').textContent = `Отчёты за сегодня — ${DEPT_NAME[dept]} (${list.length})`;\n  $('#rep-list').innerHTML = list.length ? list.map((r) => `<div class=\"cell\"><b style=\"min-width:48px\">${esc(r.report_time)}</b><div class=\"grow\"><div class=\"t\" style=\"font-size:15px\">${esc(r.user_name)}</div><div class=\"s\">итог ${fmtMoney(r.total)}${r.clients != null ? ' · клиентов ' + r.clients : ''}${r.has_photo ? ' · с фото' : ''}</div></div>\n    ${r.tg_ok ? `<span class=\"pill g\">${ic('check')}Telegram</span>` : r.tg_state === 'sending' ? `<span class=\"pill n\">отправляется…</span>` : `${(r.user_id === S.me.id || can('reports_view')) ? `<button class=\"btn sm tint\" onclick=\"resendReport(${r.id},this)\">${ic('refresh')}Повторить</button>` : '<span class=\"pill r\">не ушло</span>'}`}</div>`).join('')\n    : '<div class=\"empty\">Пока нет</div>';\n  repRecalc();\n}\n\nfunction renderRepForm() {\n  const c = S.rep.ctx, dept = S.rep.dept, d = loadDraft(dept);\n  S.rep.draft = d;\n  let html = '', open = false, footer = '';\n  const closeGroup = () => { if (open) { html += '</div>' + (footer ? `<div class=\"gf\">${footer}</div>` : '<div style=\"height:22px\"></div>'); footer = ''; } };\n  for (const f of REP_FIELDS[dept]) {\n    if (f.h) { closeGroup(); html += `<div class=\"gh\">${f.h}</div><div class=\"group nf\">`; open = true; continue; }\n    const v = d.values[f.k] ?? '';\n    if (f.calc) html += `<div class=\"cell\"><span class=\"grow t\">${f.l}</span><b id=\"f-${f.k}\" style=\"font-size:17px;font-variant-numeric:tabular-nums\">0</b></div>`;\n    else if (f.auto) {\n      html += `<label class=\"cell\"><span class=\"grow t\">${f.l}</span><input id=\"f-${f.k}\" inputmode=\"numeric\" value=\"${esc(v)}\" placeholder=\"0\" autocomplete=\"off\" style=\"width:110px\"></label>\n        <label class=\"cell\"><span class=\"grow t\" style=\"font-size:15px;color:var(--sec)\">Ввести вручную</span><input type=\"checkbox\" class=\"sw\" data-man=\"${f.man}\" ${d[f.man] ? 'checked' : ''}></label>`;\n      footer = `<span id=\"h-${f.k}\"></span>`;\n    } else html += `<label class=\"cell\"><span class=\"grow t\">${f.l}</span><input id=\"f-${f.k}\" inputmode=\"${f.dec ? 'decimal' : 'numeric'}\" value=\"${esc(v)}\" placeholder=\"0\" autocomplete=\"off\" style=\"width:140px\"></label>`;\n  }\n  closeGroup();\n  const ph = c.photo_time ? `Фото чека закрытия${c.photo_required ? ' — обязательно' : ''}` : `Фото — по желанию (чек закрытия после ${esc(c.photo_from)})`;\n  html += `<div class=\"gh\">${ph}</div><div class=\"group\">\n    <label class=\"cell blue tap ic\" style=\"cursor:pointer\"><div class=\"sq\" style=\"background:var(--blue)\">${ic('camera')}</div><span class=\"grow t\" id=\"plabel\">${S.rep.photo ? 'Переснять чек' : 'Сфотографировать чек'}</span><input type=\"file\" accept=\"image/*\" capture=\"environment\" id=\"pinput\" class=\"pin\" style=\"display:none\"></label>\n    <label class=\"cell blue tap ic\" style=\"cursor:pointer\"><div class=\"sq\" style=\"background:var(--purple)\">${ic('gallery')}</div><span class=\"grow t\" id=\"glabel\">${S.rep.photo ? 'Выбрать другое фото' : 'Добавить чек из галереи'}</span><input type=\"file\" accept=\"image/*\" id=\"pgal\" class=\"pin\" style=\"display:none\"></label>\n    <div class=\"photo-prev ${S.rep.photoUrl ? '' : 'hidden'}\" id=\"pprev\"><img id=\"pimg\" src=\"${S.rep.photoUrl || ''}\" alt=\"Фото\"><button type=\"button\" id=\"pdel\" aria-label=\"Удалить фото\">${ic('x')}</button></div></div>\n  <p class=\"hint-c\" style=\"margin:10px 0 18px\">Время отчёта ставится автоматически в момент отправки</p>`;\n  const dock = $('#rep-dock');\n  if (dock) { dock.innerHTML = `<button class=\"btn\" id=\"rep-send\">${ic('send')}Отправить отчёт — ${DEPT_NAME[dept]}</button>`; dock.classList.remove('hidden'); }\n  $('#rep-form').innerHTML = html;\n  $('#rep-form').oninput = (e) => {\n    if (!e.target.id.startsWith('f-')) return;\n    e.target.value = e.target.value.replace(/[^\\d.,]/g, '');\n    S.rep.draft.values[e.target.id.slice(2)] = e.target.value; saveDraft(dept, S.rep.draft); repRecalc();\n  };\n  $('#rep-form').querySelectorAll('[data-man]').forEach((sw) => (sw.onchange = () => toggleManual(sw.dataset.man, sw.checked)));\n  const onPhoto = async (e) => {\n    const f = e.target.files && e.target.files[0]; if (!f) return;\n    if (f.type && !f.type.startsWith('image/')) return toast('Нужно именно фото', 'err');\n    const lbl = e.target.id === 'pgal' ? $('#glabel') : $('#plabel'); lbl.textContent = 'Обработка…';\n    S.rep.photo = await compressImage(f);\n    if (S.rep.photoUrl) URL.revokeObjectURL(S.rep.photoUrl);\n    S.rep.photoUrl = URL.createObjectURL(S.rep.photo);\n    $('#pimg').src = S.rep.photoUrl; $('#pprev').classList.remove('hidden');\n    $('#plabel').textContent = 'Переснять чек'; $('#glabel').textContent = 'Выбрать другое фото';\n    e.target.value = ''; hap('ok');\n  };\n  $('#pinput').onchange = onPhoto; $('#pgal').onchange = onPhoto;\n  $('#pdel').onclick = () => { clearPhoto(); $('#pprev').classList.add('hidden'); $('#plabel').textContent = 'Сфотографировать чек'; $('#glabel').textContent = 'Добавить чек из галереи'; };\n  $('#rep-send').onclick = confirmReport;\n  repRecalc();\n}\nfunction clearPhoto() { if (S.rep.photoUrl) URL.revokeObjectURL(S.rep.photoUrl); S.rep.photo = null; S.rep.photoUrl = null; document.querySelectorAll('.pin').forEach((i) => (i.value = '')); }\n\n// Сжимаем фото на телефоне до ~1600px — отправка в разы быстрее на мобильном интернете\n// Фото чека → JPEG до 1600 px и не больше ~1 МБ (быстро уходит в Telegram и помещается в базу для «Повторить»)\nasync function compressImage(file) {\n  let src = null;\n  try { src = await createImageBitmap(file); } catch {\n    try { // запасной путь (например, старые iPhone): через обычную картинку\n      const url = URL.createObjectURL(file);\n      src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });\n    } catch { return file; }\n  }\n  try {\n    const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;\n    const k = Math.min(1, 1600 / Math.max(w, h));\n    const cv = document.createElement('canvas');\n    cv.width = Math.round(w * k); cv.height = Math.round(h * k);\n    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);\n    let blob = null;\n    for (const q of [0.85, 0.75, 0.6]) {\n      blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q));\n      if (blob && blob.size < 1024 * 1024) break;\n    }\n    return blob && (blob.size < file.size || file.type !== 'image/jpeg') ? blob : file;\n  } catch { return file; }\n}\n\nfunction repRecalc() {\n  const c = S.rep.ctx, dept = S.rep.dept, d = S.rep.draft; if (!c || !d || !$('#rep-form')) return;\n  const val = (k) => toN(($('#f-' + k) || {}).value);\n  for (const f of REP_FIELDS[dept]) {\n    const el = $('#f-' + (f.k || '')); if (!el) continue;\n    if (f.calc) el.textContent = fmtMoney(val(f.calc[0]) + val(f.calc[1]));\n    if (f.auto) {\n      const last = c.last[dept], prev = last ? (last[f.auto] || 0) : 0, manual = !!d[f.man];\n      const hint = $('#h-' + f.k);\n      if (manual) { el.readOnly = false; el.classList.remove('auto', 'bad'); hint.textContent = 'Значение введено вручную.'; }\n      else {\n        const diff = val(f.auto) - prev;\n        el.readOnly = true; el.classList.add('auto'); el.classList.toggle('bad', diff < 0); el.value = diff >= 0 ? diff : '!';\n        hint.innerHTML = diff < 0 ? `<span style=\"color:var(--red)\">Клиентов меньше, чем в прошлом отчёте (${prev}) — проверьте число.</span>` : `Считается само: клиентов общее − ${prev}${last ? ' (отчёт ' + esc(last.time) + ')' : ''}.`;\n      }\n    }\n  }\n}\nfunction toggleManual(key, on) { S.rep.draft[key] = on; saveDraft(S.rep.dept, S.rep.draft); repRecalc(); if (on) { const f = REP_FIELDS[S.rep.dept].find((x) => x.man === key); const el = $('#f-' + f.k); el.value = ''; el.focus(); } }\nfunction collectReport() {\n  const out = {};\n  for (const f of REP_FIELDS[S.rep.dept]) if (f.k && !f.calc) out[f.k] = ($('#f-' + f.k) || {}).value || '0';\n  if (S.rep.dept === 'machines') { out.periodManual = !!S.rep.draft.periodManual; out.cartPeriodManual = !!S.rep.draft.cartPeriodManual; }\n  return out;\n}\nfunction confirmReport() {\n  const c = S.rep.ctx, dept = S.rep.dept, v = collectReport();\n  if (c.photo_time && c.photo_required && !S.rep.photo) return toast('Прикрепите фото чека закрытия', 'err');\n  const rows = dept === 'machines'\n    ? [['Итог машинки', fmtMoney(toN(v.cash) + toN(v.cashless))], ['Клиентов общее', toN(v.clients)], ['Откатались в период', $('#f-period').value || '—'],\n       ['Итог тележки', fmtMoney(toN(v.cartCash) + toN(v.cartCashless))], ['Тележки в период', $('#f-cartPeriod').value || '—'], ['Розыгрыш', toN(v.raffle)]]\n    : [['Б/н', fmtMoney(toN(v.cashless))], ['Нал', fmtMoney(toN(v.cash))], ['Стаканов', toN(v.cups)], ['Итого', fmtMoney(toN(v.cash) + toN(v.cashless))]];\n  const warn = dept === 'machines' && ((!v.periodManual && toN(v.clients) < ((c.last.machines || {}).clients || 0)) || (!v.cartPeriodManual && toN(v.cartClients) < ((c.last.machines || {}).cartClients || 0)));\n  openSheet(`<div class=\"sh-t\">Отправить отчёт?</div><div class=\"sh-s\">${DEPT_NAME[dept]} · проверьте цифры, время подставится само</div>\n    ${warn ? `<div class=\"note r\">${ic('warn')}<span>«Клиентов общее» меньше, чем в прошлом отчёте. Сервер не примет такой отчёт — исправьте число или включите «Ввести вручную».</span></div>` : ''}\n    <div class=\"group\"><div class=\"kv\" style=\"padding-top:12px\">${rows.map(([a, b]) => `<span>${a}</span><span>${esc(b)}</span>`).join('')}${S.rep.photo ? '<span>Фото</span><span>прикреплено</span>' : ''}</div></div>\n    <button class=\"btn green\" id=\"rs-go\">${ic('send')}Отправить</button><div style=\"height:10px\"></div><button class=\"btn gray\" onclick=\"closeSheet()\">Исправить</button>`);\n  $('#rs-go').onclick = (e) => guard(e.currentTarget, sendReportNow);\n}\n// Спросить сервер, чем закончилась отправка отчёта (по номеру или по client_id)\nasync function waitReport(q, seconds = 45) {\n  const url = 'reports/status?' + (q.id ? 'id=' + q.id : 'cid=' + encodeURIComponent(q.cid));\n  const until = Date.now() + seconds * 1000;\n  while (Date.now() < until) {\n    try { const st = await api(url); if (!st.found) return null; if (!st.pending) return st; } catch {}\n    await new Promise((res) => setTimeout(res, 1500));\n  }\n  return { pending: true };\n}\nasync function sendReportNow() {\n  const dept = S.rep.dept, d = S.rep.draft;\n  const fd = new FormData();\n  fd.append('client_id', d.client_id); fd.append('dept', dept); fd.append('data', JSON.stringify(collectReport()));\n  if (S.rep.photo) fd.append('photo', S.rep.photo, 'check.jpg');\n  const status = (t) => { const el = $('#sheet-body .sh-s'); if (el) el.textContent = t; };\n  status(S.rep.photo ? 'Отправляем отчёт и фото чека…' : 'Отправляем отчёт…');\n  let r;\n  try { r = await api('reports/send', fd); }\n  catch (e) {\n    // связь оборвалась — отчёт мог уже сохраниться: спрашиваем сервер, а не шлём заново\n    status('Связь прервалась — проверяем, дошёл ли отчёт…');\n    r = await waitReport({ cid: d.client_id }, 20);\n    if (!r) throw e; // отчёт не сохранился — можно просто нажать «Отправить» ещё раз\n  }\n  if (r.pending) { status('Отчёт сохранён. Ждём ответ Telegram…'); r = await waitReport({ id: r.id }); }\n  closeSheet();\n  if (r.pending) toast('Отчёт сохранён и ещё отправляется в Telegram — статус в списке ниже', 'inf');\n  else if (r.tg_ok === false) toast('Отчёт сохранён, но в Telegram не ушёл: ' + (r.tg_error || '') + '. Нажмите «Повторить» — уйдёт вместе с фото', 'err');\n  else toast(r.already ? 'Этот отчёт уже был отправлен' : 'Отчёт отправлен в Telegram', 'ok');\n  d.client_id = newId(); d.periodManual = false; d.cartPeriodManual = false; saveDraft(dept, d);\n  clearPhoto();\n  S.rep.ctx = await api('reports/context');\n  renderRepForm(); renderRepInfo();\n}\nasync function resendReport(id, btn) { await guard(btn, async () => { const r = await api('reports/resend', { id }); toast(r.with_photo ? 'Отправлено в Telegram вместе с фото' : 'Отправлено в Telegram', 'ok'); await refreshRepInfo(); }); }\nasync function refreshRepInfo() { try { S.rep.ctx = await api('reports/context'); renderRepInfo(); } catch {} }\n\nfunction initSlider() {\n  const tr = $('#slide'), kn = $('#knob'), fill = $('#sfill'), txt = $('#stxt');\n  let drag = false, x0 = 0, max = 0, done = false;\n  const set = (dx) => { kn.style.transform = `translateX(${dx}px)`; fill.style.width = dx + kn.offsetWidth + 4 + 'px'; };\n  const reset = () => { done = false; tr.classList.remove('on', 'busy'); kn.style.transition = fill.style.transition = 'transform .35s var(--ease), width .35s var(--ease)'; set(0); txt.textContent = 'Сдвиньте — отдел открыт'; setTimeout(() => { kn.style.transition = fill.style.transition = ''; }, 360); };\n  kn.onpointerdown = (e) => { if (done) return; drag = true; x0 = e.clientX; max = tr.clientWidth - kn.offsetWidth - 8; kn.setPointerCapture(e.pointerId); tr.classList.add('busy'); e.preventDefault(); };\n  kn.onpointermove = (e) => {\n    if (!drag) return;\n    const dx = Math.max(0, Math.min(max, e.clientX - x0)); set(dx);\n    if (dx >= max * 0.92) { drag = false; done = true; set(max); tr.classList.add('on'); txt.textContent = 'Отправка…'; if (navigator.vibrate) navigator.vibrate(15); doOpen(false).finally(() => setTimeout(reset, 1800)); }\n  };\n  kn.onpointerup = kn.onpointercancel = () => { if (drag) { drag = false; if (!done) reset(); } };\n}\nasync function doOpen(force) {\n  const txt = () => $('#stxt') || {};\n  try {\n    const r = await api('dept/open', { dept: S.rep.openDept, force });\n    if (r.need_confirm) {\n      txt().textContent = 'Уже открыт сегодня';\n      openSheet(`<div class=\"sh-t\">Отдел уже открыт</div><div class=\"sh-s\">Сегодня уже отправляли:</div>\n        <div class=\"group\">${r.existing.map((x) => `<div class=\"cell\"><span class=\"grow t\">${DEPT_NAME[x.dept]}</span><span class=\"v\">${esc(x.time)}, ${esc(x.user_name)}</span></div>`).join('')}</div>\n        <div class=\"group\"><button class=\"cell center blue\" id=\"op-force\"><b class=\"t\">Отправить ещё раз</b></button></div>\n        <div class=\"group\"><button class=\"cell center blue\" onclick=\"closeSheet()\"><span class=\"t\">Не отправлять</span></button></div>`);\n      $('#op-force').onclick = () => guard($('#op-force'), async () => { closeSheet(); await doOpen(true); });\n      return;\n    }\n    const bad = r.results.filter((x) => !x.tg_ok);\n    txt().textContent = bad.length ? 'Сохранено, Telegram: ошибка' : 'Отправлено';\n    if (bad.length) toast('Не ушло в Telegram: ' + bad.map((x) => DEPT_NAME[x.dept] + ' — ' + x.tg_error).join('; '), 'err');\n    else toast(DEPT_NAME[S.rep.openDept] + ' — открыт', 'ok');\n    await refreshRepInfo();\n  } catch (e) { txt().textContent = 'Ошибка'; toast(e.message, 'err'); }\n}\n\n// ================= управление =================\nconst ADMIN_PAGES = [\n  ['users', 'Команда и приглашения', 'people', 'var(--blue)', ['users']], ['shifts', 'Закрытие смен', 'lock', 'var(--orange)', ['shifts']],\n  ['slots', 'Время смен', 'clock', 'var(--purple)', ['settings']], ['reports', 'Отчёты', 'doc', 'var(--green)', ['reports_view']],\n  ['tg', 'Telegram и бот', 'send', 'var(--teal)', ['settings']], ['log', 'Журнал', 'list', 'var(--gray)', ['users', 'shifts']],\n].filter((p) => true);\nconst adminPages = () => ADMIN_PAGES.filter((p) => p[4].some(can));\nasync function renderAdmin() {\n  const p = adminPages().find((x) => x[0] === S.adminTab);\n  if (!p) {\n    S.adminTab = null;\n    setNav('Управление');\n    $('#main').innerHTML = `<div class=\"view\"><h1 class=\"lt\">Управление</h1>\n      <div class=\"group\"><button class=\"cell\" onclick=\"openProfile(S.me.id)\">${avatar(S.me.name, S.me.color, 'lg', S.me.id)}<div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${esc(S.me.name)} ${S.me.is_owner ? '<span class=\"pill b\">владелец</span>' : ''}</div><div class=\"s\">${S.me.is_owner ? 'полный доступ' : esc(S.me.login) + ' · ' + S.me.perms.length + ' из ' + ALL_P.length + ' прав'}</div></div>${ic('chevR', 'chev')}</button></div>\n      ${can('users') ? `<div class=\"group\"><button class=\"cell blue\" onclick=\"addUserSheet()\"><span class=\"sq\" style=\"background:var(--blue)\">${ic('plus')}</span><span class=\"t\" style=\"font-weight:600\">Пригласить человека</span></button></div>` : ''}\n      <div class=\"group\">${adminPages().map(([k, t, i, c]) => `<button class=\"cell ic\" data-p=\"${k}\"><div class=\"sq\" style=\"background:${c}\">${ic(i)}</div><span class=\"grow t\">${t}</span>${ic('chevR', 'chev')}</button>`).join('')}</div>\n      <div class=\"group\"><button class=\"cell center red\" onclick=\"logout()\">${ic('logout')}<span class=\"t\">Выйти</span></button></div></div>`;\n    $('#main').querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { S.adminTab = b.dataset.p; toTop(); renderAdmin(); }));\n    return;\n  }\n  const right = S.adminTab === 'users' ? `<button class=\"nbtn\" onclick=\"addUserSheet()\" aria-label=\"Добавить\">${ic('plus')}</button>` : '';\n  setNav(p[1], `<button class=\"nbtn\" onclick=\"S.adminTab=null;renderAdmin()\">${ic('chevL')}Управление</button>`, right);\n  if (!$('#adm')) $('#main').innerHTML = `<div class=\"view\"><h1 class=\"lt\">${p[1]}</h1><div id=\"adm\"><div class=\"empty\">Загрузка…</div></div></div>`;\n  else { const h = $('#main .lt'); if (h) h.textContent = p[1]; }\n  try {\n    const fn = { users: admUsers, shifts: admShifts, slots: admSlots, reports: admReports, tg: admTg, log: admLog }[S.adminTab];\n    await fn();\n  } catch (e) { $('#adm').innerHTML = `<div class=\"empty\">${esc(e.message)}</div>`; }\n}\nfunction openAdmin(tab) { S.view = 'admin'; S.adminTab = tab; document.querySelectorAll('.tab[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === 'admin')); $('#main').innerHTML = ''; toTop(); renderAdmin(); }\n\n// ----- люди, права, приглашения -----\nconst PERM_GROUPS = [\n  ['Смены', ['book', 'cancel', 'past']],\n  ['Отчёты', ['report_machines', 'report_vata', 'open_dept']],\n  ['Управление', ['shifts', 'cut', 'see_hours_all', 'reports_view', 'users', 'settings']],\n];\nconst ALL_P = PERM_GROUPS.flatMap((g) => g[1]);\nconst PRESETS = [\n  ['employee', 'Сотрудник', ['book', 'cancel', 'report_machines', 'report_vata', 'open_dept']],\n  ['trainee', 'Стажёр', ['report_machines', 'report_vata']],\n  ['senior', 'Старший', ['book', 'cancel', 'past', 'report_machines', 'report_vata', 'open_dept', 'shifts', 'cut', 'see_hours_all', 'reports_view']],\n  ['admin', 'Руководитель', ALL_P],\n];\nconst presetOf = (perms, role) => role === 'admin' ? 'admin' : (PRESETS.find(([, , p]) => p.length === perms.length && p.every((x) => perms.includes(x))) || ['custom'])[0];\nfunction permEditor(id, perms, role, locked) {\n  const cat = S.permsCatalog || {};\n  const pre = presetOf(perms, role);\n  return `<div id=\"${id}\">\n    ${locked ? '' : seg(id + '-pre', [...PRESETS.map(([k, t]) => [k, t]), ...(pre === 'custom' ? [['custom', 'Своё']] : [])], pre)}\n    ${PERM_GROUPS.map(([g, list]) => `<div class=\"gh\">${g}</div><div class=\"group\">${list.map((k) => {\n      const mine = can(k);\n      return `<label class=\"cell\"><span class=\"grow\"><span class=\"t\" style=\"font-size:16px\">${esc(cat[k] || k)}</span>${!mine && !locked ? '<span class=\"s\">у вас нет этого права — выдать нельзя</span>' : ''}</span><input type=\"checkbox\" class=\"sw\" data-perm=\"${k}\" ${perms.includes(k) ? 'checked' : ''} ${locked || !mine ? 'disabled' : ''}></label>`;\n    }).join('')}</div>`).join('')}</div>`;\n}\nfunction bindPermEditor(id) {\n  const box = document.getElementById(id); if (!box) return;\n  const read = () => [...box.querySelectorAll('[data-perm]')].filter((x) => x.checked).map((x) => x.dataset.perm);\n  const setAll = (list) => box.querySelectorAll('[data-perm]').forEach((x) => { if (!x.disabled) x.checked = list.includes(x.dataset.perm); });\n  onSeg(id + '-pre', (v) => { const p = PRESETS.find((x) => x[0] === v); if (p) setAll(p[2]); hap('tap'); });\n  box.querySelectorAll('[data-perm]').forEach((x) => (x.onchange = () => {\n    const pre = presetOf(read(), ''); const sg = document.getElementById(id + '-pre'); if (!sg) return;\n    const bs = [...sg.querySelectorAll('button')]; const i = bs.findIndex((b) => b.dataset.v === pre);\n    sg.style.setProperty('--i', i < 0 ? -10 : i); bs.forEach((b, k) => b.classList.toggle('on', k === i));\n  }));\n  return { read, isAdmin: () => { const sg = document.getElementById(id + '-pre'); return sg && sg.querySelector('button.on') && sg.querySelector('button.on').dataset.v === 'admin'; } };\n}\nconst permSummary = (u) => u.is_owner ? 'владелец · все права' : u.role === 'admin' ? 'руководитель · все права' : (PRESETS.find((p) => p[0] === presetOf(u.perms, u.role)) || [, 'свои права'])[1].toLowerCase() + ' · ' + u.perms.length + ' из ' + ALL_P.length + ' прав';\n\nasync function admUsers() {\n  const r = await api('admin/users');\n  S._users = r.users; S.permsCatalog = r.perms_catalog;\n  $('#adm').innerHTML = `<div class=\"group\"><button class=\"cell blue\" onclick=\"addUserSheet()\"><span class=\"sq\" style=\"background:var(--blue)\">${ic('plus')}</span><div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">Пригласить человека</div><div class=\"s\">Создайте профиль и отправьте ссылку — вход без пароля</div></div></button></div>\n    <div class=\"gh\">Команда (${r.users.length})</div>\n    <div class=\"group\">${r.users.map((u) => {\n      const inv = u.invite_expires ? `<span class=\"pill ${u.invite_used ? 'g' : 'b'}\">${u.invite_used ? 'вошёл по ссылке' : 'ссылка ждёт'}</span>` : '';\n      return `<button class=\"cell\" onclick=\"openProfile(${u.id})\">${avatar(u.name, u.color, 'lg', u.id)}<div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${esc(u.name)} ${u.is_owner ? '<span class=\"pill b\">владелец</span>' : ''}</div><div class=\"s\">${DEPT_NAMES[u.perms.includes('shifts') ? 'both' : u.dept || 'vata']} · ${esc(permSummary(u))}${u.tg_id ? ' · Telegram' : ''}${u.last_seen ? '' : ' · ещё не входил'}</div></div>${inv}${ic('chevR', 'chev')}</button>`;\n    }).join('')}</div>`;\n}\n\nfunction addUserSheet() {\n  if (!S.permsCatalog) return api('admin/users').then((r) => { S._users = r.users; S.permsCatalog = r.perms_catalog; addUserSheet(); });\n  openSheet(`<div class=\"sh-t\">Пригласить человека</div><div class=\"sh-s\">Вы создаёте профиль и решаете, что человеку можно. Ему останется только открыть ссылку.</div>\n    <div class=\"group\"><label class=\"cell\"><input class=\"wide\" id=\"nu-n\" placeholder=\"Имя и фамилия\" autocomplete=\"off\"></label></div>\n    <div class=\"gh\">Отдел</div>${seg('nu-dp', DEPT_OPTS, S.dept || 'vata')}\n    ${permEditor('nu-p', PRESETS[0][2], '', false)}\n    <div class=\"gh\">Срок ссылки</div>${seg('nu-d', [['1', '1 день'], ['7', '7 дней'], ['30', '30 дней']], '7')}\n    <details style=\"margin-bottom:16px\"><summary class=\"gh\" style=\"cursor:pointer;list-style:none\">Логин и пароль — необязательно ›</summary>\n      <div class=\"group\"><label class=\"cell\"><input class=\"wide\" id=\"nu-l\" placeholder=\"Логин (придумаем сами)\" autocapitalize=\"none\"></label>\n      <label class=\"cell\"><input class=\"wide\" id=\"nu-pw\" placeholder=\"Пароль (если нужен вход без ссылки)\"></label></div></details>\n    <button class=\"btn\" id=\"nu-go\">${ic('send')}Создать и получить ссылку</button>`);\n  const pe = bindPermEditor('nu-p');\n  let days = '7'; onSeg('nu-d', (v) => (days = v));\n  let dept = S.dept || 'vata'; onSeg('nu-dp', (v) => (dept = v));\n  $('#nu-go').onclick = () => guard($('#nu-go'), async () => {\n    const name = $('#nu-n').value.trim(); if (!name) { $('#nu-n').focus(); throw new Error('Введите имя'); }\n    const r = await api('admin/users/create', { name, dept, perms: pe.read(), role: pe.isAdmin() ? 'admin' : 'employee', login: $('#nu-l').value.trim() || undefined, password: $('#nu-pw').value || undefined, days });\n    if (S.adminTab === 'users' && $('#adm')) admUsers();\n    inviteSheet(name, r.invite, true);\n  });\n  setTimeout(() => $('#nu-n') && $('#nu-n').focus(), 350);\n}\n\nfunction inviteSheet(name, inv, fresh) {\n  const first = String(name).split(' ')[0];\n  const text = `${first}, вас пригласили в «${S.title}». Откройте ссылку — вход выполнится сам, ничего вводить не нужно:`;\n  const links = [inv.tg_url && ['tg', 'Telegram', inv.tg_url], ['web', 'Браузер', inv.url]].filter(Boolean);\n  let cur = links[0];\n  const draw = () => { $('#inv-link').textContent = cur[2]; $('#inv-hint').textContent = cur[0] === 'tg' ? 'Откроется прямо в Telegram — вход и привязка уведомлений сразу.' : 'Откроется в браузере телефона — потом можно установить на экран «Домой».'; };\n  openSheet(`<div style=\"display:flex;justify-content:center;margin:2px 0 10px\"><span class=\"sq\" style=\"width:64px;height:64px;flex:0 0 64px;border-radius:18px;background:${fresh ? 'var(--green)' : 'var(--blue)'}\"><svg class=\"i\" viewBox=\"0 0 24 24\" style=\"width:34px;height:34px\">${ICONS[fresh ? 'check' : 'send']}</svg></span></div>\n    <div class=\"sh-t\">${fresh ? 'Профиль создан' : 'Ссылка-приглашение'}</div><div class=\"sh-s\">Отправьте эту ссылку — по ней ${esc(first)} войдёт сразу, без логина и пароля.</div>\n    ${links.length > 1 ? seg('inv-kind', links.map(([k, t]) => [k, t]), cur[0]) : ''}\n    <div class=\"group nf\"><div class=\"cell\" style=\"padding:12px 16px\"><code id=\"inv-link\" style=\"font-size:13px;word-break:break-all;color:var(--blue);user-select:all\"></code></div></div>\n    <div class=\"gf\" id=\"inv-hint\"></div>\n    <div class=\"group\">\n      <button class=\"cell blue\" id=\"inv-tg\"><span class=\"sq\" style=\"background:#2aabee\">${ic('send')}</span><span class=\"t\">Отправить в Telegram</span></button>\n      ${navigator.share ? `<button class=\"cell blue\" id=\"inv-share\"><span class=\"sq\" style=\"background:var(--green)\">${ic('share')}</span><span class=\"t\">Поделиться…</span></button>` : ''}\n      <button class=\"cell blue\" id=\"inv-copy\"><span class=\"sq\" style=\"background:var(--gray)\">${ic('doc')}</span><span class=\"t\">Скопировать ссылку</span></button>\n    </div>\n    <div class=\"gf\" style=\"margin-top:-14px\">Действует до ${new Date(inv.expires).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}. Не отправляйте её в общий чат — по ней входят под этим человеком.</div>\n    <button class=\"btn gray\" onclick=\"closeSheet()\">Готово</button>`);\n  draw();\n  onSeg('inv-kind', (v) => { cur = links.find((l) => l[0] === v); draw(); });\n  $('#inv-tg').onclick = () => openTgLink(`https://t.me/share/url?url=${encodeURIComponent(cur[2])}&text=${encodeURIComponent(text)}`);\n  const sh = $('#inv-share'); if (sh) sh.onclick = () => navigator.share({ title: S.title, text, url: cur[2] }).catch(() => {});\n  $('#inv-copy').onclick = async () => {\n    try { await navigator.clipboard.writeText(text + '\\n' + cur[2]); toast('Ссылка скопирована', 'ok'); }\n    catch { const r = document.createRange(); r.selectNodeContents($('#inv-link')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast('Выделено — нажмите «Скопировать»', 'inf'); }\n  };\n}\n\nasync function afterUserChange() { if (S.view === 'profile') await renderProfile(); else if (S.adminTab === 'users' && $('#adm')) await admUsers(); }\nasync function editUser(id) {\n  try { const r = await api('admin/users'); S._users = r.users; S.permsCatalog = r.perms_catalog; } catch (e) { return toast(e.message, 'err'); }\n  const u = S._users.find((x) => x.id === id); if (!u) return toast('Сотрудник удалён', 'err');\n  const self = u.id === S.me.id;\n  const locked = (u.is_owner && !S.me.is_owner) || (self && !S.me.is_owner) || u.perms.some((x) => !can(x));\n  openSheet(`<div style=\"display:flex;justify-content:center;margin-bottom:8px\">${avatar(u.name, u.color, 'lg', u.id)}</div><div class=\"sh-t\">${esc(u.name)}</div>\n    <div class=\"sh-s\">${esc(permSummary(u))}${u.tg_id ? ' · Telegram подключён' : ''}</div>\n    <div class=\"group\"><label class=\"cell\"><span class=\"t\" style=\"width:70px\">Имя</span><input class=\"wide\" id=\"eu-n\" value=\"${esc(u.name)}\"></label></div>\n    <div class=\"gh\">Приглашение</div>\n    <div class=\"group\"><button class=\"cell blue\" id=\"eu-inv\"><span class=\"sq\" style=\"background:var(--blue)\">${ic('send')}</span><div class=\"grow\"><div class=\"t\">${u.invite_expires ? 'Новая ссылка-приглашение' : 'Создать ссылку-приглашение'}</div><div class=\"s\">${u.invite_expires ? 'сейчас действует до ' + new Date(u.invite_expires).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + (u.invite_used ? ' · уже входил' : ' · ещё не открывал') : 'вход без логина и пароля'}</div></div></button>\n      ${u.invite_expires ? '<button class=\"cell red\" id=\"eu-rev\"><span class=\"t\" style=\"padding-left:42px\">Отозвать ссылку</span></button>' : ''}</div>\n    ${locked ? `<div class=\"note\">${ic('lock')}<span>${u.is_owner ? 'Это владелец — его права менять нельзя.' : self ? 'Свои права может менять только владелец.' : 'У этого человека есть права, которых нет у вас, — менять их нельзя.'}</span></div>` : ''}\n    <div class=\"gh\">Отдел</div>${seg('eu-dp', DEPT_OPTS, u.dept || 'vata')}\n    ${u.perms.includes('shifts') ? '<div class=\"gf\" style=\"margin-top:-12px\">С правом управлять сменами человек видит оба отдела.</div>' : ''}\n    ${permEditor('eu-p', u.perms, u.role, locked)}\n    <details style=\"margin-bottom:16px\"><summary class=\"gh\" style=\"cursor:pointer;list-style:none\">Логин и пароль ›</summary>\n      <div class=\"group\"><label class=\"cell\"><span class=\"t\" style=\"width:70px\">Логин</span><input class=\"wide\" id=\"eu-l\" value=\"${esc(u.login)}\" autocapitalize=\"none\"></label>\n      <label class=\"cell\"><span class=\"t\" style=\"width:70px\">Пароль</span><input class=\"wide\" id=\"eu-pw\" placeholder=\"новый, если нужно\"></label></div></details>\n    <button class=\"btn\" id=\"eu-go\">Сохранить</button>\n    ${!self && !u.is_owner ? `<div style=\"height:14px\"></div><div class=\"group nf\"><button class=\"cell center red\" id=\"eu-del\"><span class=\"t\">Удалить из команды</span></button></div><div class=\"gf\">Отработанные часы останутся в статистике. Будущие незакрытые смены освободятся.</div>` : ''}`);\n  const pe = bindPermEditor('eu-p');\n  let dept = u.dept || 'vata'; onSeg('eu-dp', (v) => (dept = v));\n  $('#eu-inv').onclick = () => guard($('#eu-inv'), async () => { const r = await api('admin/invites/create', { user_id: id }); inviteSheet(u.name, r.invite, false); if (S.adminTab === 'users' && $('#adm')) admUsers(); });\n  const rev = $('#eu-rev'); if (rev) rev.onclick = async () => { if (!(await askConfirm('Отозвать ссылку?', 'По старой ссылке войти больше не получится', 'Отозвать', true))) return; try { await api('admin/invites/revoke', { user_id: id }); toast('Ссылка отозвана', 'ok'); afterUserChange(); } catch (e) { toast(e.message, 'err'); } };\n  $('#eu-go').onclick = () => guard($('#eu-go'), async () => {\n    const body = { id, name: $('#eu-n').value, login: $('#eu-l').value, password: $('#eu-pw').value || undefined, dept };\n    if (!locked) { body.perms = pe.read(); body.role = pe.isAdmin() ? 'admin' : 'employee'; }\n    await api('admin/users/update', body);\n    closeSheet(); toast('Сохранено', 'ok'); if (self) { S.view = 'admin'; return boot(); } await afterUserChange();\n  });\n  const del = $('#eu-del');\n  if (del) del.onclick = async () => {\n    if (!(await askConfirm('Удалить ' + u.name + '?', 'Будущие смены освободятся, часы останутся в статистике', 'Удалить', true))) return;\n    try { const r = await api('admin/users/delete', { id }); toast('Удалён. Освобождено будущих смен: ' + r.freed, 'ok'); if (S.view === 'profile') profileBack(); else await admUsers(); } catch (e) { toast(e.message, 'err'); }\n  };\n}\n\nasync function admShifts() {\n  const o = await api('admin/overview');\n  $('#adm').innerHTML = `<div class=\"group nf\"><label class=\"cell\"><span class=\"grow t\">Блокировать прошлое</span><input type=\"checkbox\" class=\"sw\" id=\"lk\" ${o.lock_past ? 'checked' : ''}></label></div>\n    <div class=\"gf\">Запрещает назначать, переносить и снимать в прошедших днях. Не действует на тех, кому вы дали право «Ставить и снимать смены в прошедших днях» (у руководителей оно есть всегда). Закрывать смены, править и урезать часы можно всегда.</div>\n    <div class=\"gh\">Незакрытые прошедшие (${o.unclosed.length})</div>\n    <div class=\"group\">${o.unclosed.length ? o.unclosed.map((s) => `<div class=\"cell\"><div class=\"grow\"><div class=\"t\">${esc(s.user_name)}</div><div class=\"s\">${fmtDay(s.date)} · ${s.start_time}–${s.end_time}</div></div>\n      <input inputmode=\"decimal\" value=\"${s.planned_hours}\" id=\"h${s.id}\" style=\"width:44px;color:var(--text)\"><span class=\"v\">ч</span><button class=\"btn sm tint\" onclick=\"closeOne(${s.id},this)\">Закрыть</button></div>`).join('') : `<div class=\"empty\" style=\"display:flex;flex-direction:column;align-items:center;gap:6px\"><span style=\"color:var(--green);font-size:34px\">${ic('done')}</span>Все смены закрыты</div>`}</div>\n    ${o.unclosed.length ? `<button class=\"btn green\" id=\"cp\">${ic('done')}Закрыть все по плану (${o.unclosed.length})</button><div style=\"height:22px\"></div>` : ''}\n    <div class=\"gh\">Машинки</div>\n    <div class=\"group nf\"><label class=\"cell\"><span class=\"grow t\">Рабочий день с</span><input type=\"time\" step=\"3600\" id=\"mo\" value=\"${esc(o.m.open)}\"></label>\n    <label class=\"cell\"><span class=\"grow t\">до</span><input type=\"time\" step=\"3600\" id=\"mc\" value=\"${esc(o.m.close)}\"></label>\n    <label class=\"cell\"><span class=\"grow t\">Человек одновременно</span><input inputmode=\"numeric\" id=\"mcap\" value=\"${o.m.cap}\" style=\"width:50px;text-align:right\"></label></div>\n    <div class=\"gf\">Сотрудники Машинок сами выбирают, со скольки и сколько часов работают. В один и тот же час — не больше указанного числа людей. Время — целыми часами.</div>\n    <button class=\"btn\" id=\"msv\">Сохранить</button><div style=\"height:22px\"></div>\n    <div class=\"gh\">Настройки</div>\n    <div class=\"group nf\"><label class=\"cell\"><span class=\"t\" style=\"width:120px\">Название</span><input class=\"wide\" id=\"tt\" value=\"${esc(o.title || '')}\"></label>\n    <label class=\"cell\"><span class=\"t\" style=\"width:120px\">Часовой пояс</span><input class=\"wide\" id=\"tz\" value=\"${esc(o.timezone)}\"></label></div>\n    <div class=\"gf\">Часовой пояс определяет, какой день считается «сегодня». Например Asia/Yekaterinburg.</div>\n    <button class=\"btn\" id=\"sv\">Сохранить настройки</button>`;\n  $('#lk').onchange = (e) => guard(null, async () => { await api('admin/settings', { lock_past: e.target.checked }); toast(e.target.checked ? 'Прошлое заблокировано' : 'Прошлое можно редактировать', 'ok'); });\n  const cp = $('#cp'); if (cp) cp.onclick = () => guard(cp, async () => { const r = await api('admin/close-past', {}); toast('Закрыто смен: ' + r.closed, 'ok'); await admShifts(); });\n  $('#msv').onclick = (e) => guard(e.currentTarget, async () => { await api('admin/settings', { m_open: $('#mo').value, m_close: $('#mc').value, m_cap: $('#mcap').value }); toast('Сохранено', 'ok'); });\n  $('#sv').onclick = (e) => guard(e.currentTarget, async () => { await api('admin/settings', { timezone: $('#tz').value, title: $('#tt').value }); toast('Сохранено', 'ok'); S.title = $('#tt').value || S.title; document.title = S.title; });\n}\nasync function closeOne(id, btn) { await guard(btn, async () => { await api('admin/close', { shift_id: id, actual_hours: $('#h' + id).value }); toast('Закрыто', 'ok'); await admShifts(); }); }\n\nasync function admSlots() {\n  const fresh = await api('month?ym=' + S.ym); if (S.dept !== 'machines') { S.data = fresh; S.idx = {}; fresh.shifts.forEach((s) => (S.idx[s.date + '|' + s.slot_type_id] = s)); }\n  $('#adm').innerHTML = `<div class=\"gh\">Смены в течение дня</div>\n    <div class=\"group nf\">${fresh.slots.map((s) => `<div class=\"cell\"><input type=\"time\" value=\"${s.start_time}\" id=\"ss${s.id}\" style=\"width:78px;text-align:left\"><span class=\"v\">–</span><input type=\"time\" value=\"${s.end_time}\" id=\"se${s.id}\" style=\"width:78px;text-align:left\"><span class=\"grow\"></span>\n      <input type=\"checkbox\" class=\"sw\" id=\"sa${s.id}\" ${s.active ? 'checked' : ''} aria-label=\"Включён\"><button class=\"nbtn\" style=\"min-width:36px;padding:0\" onclick=\"saveSlot(${s.id},this)\" aria-label=\"Сохранить\">${ic('check')}</button><button class=\"nbtn\" style=\"min-width:36px;padding:0;color:var(--red)\" onclick=\"delSlot(${s.id},this)\" aria-label=\"Удалить\">${ic('trash')}</button></div>`).join('')}</div>\n    <div class=\"gf\">Новое время действует для будущих незакрытых смен. Прошлые и закрытые смены не меняются. Слот, по которому уже были смены, можно только выключить.</div>\n    <div class=\"gh\">Добавить</div>\n    <div class=\"group\"><div class=\"cell\"><input type=\"time\" id=\"ns\" value=\"22:00\" style=\"width:78px;text-align:left\"><span class=\"v\">–</span><input type=\"time\" id=\"ne\" value=\"23:00\" style=\"width:78px;text-align:left\"><span class=\"grow\"></span><button class=\"btn sm\" id=\"na\">${ic('plus')}Добавить</button></div></div>`;\n  $('#na').onclick = (e) => guard(e.currentTarget, async () => { await api('admin/slots/create', { start_time: $('#ns').value, end_time: $('#ne').value }); toast('Слот добавлен', 'ok'); await admSlots(); });\n}\nasync function saveSlot(id, btn) { await guard(btn, async () => { await api('admin/slots/update', { id, start_time: $('#ss' + id).value, end_time: $('#se' + id).value, active: $('#sa' + id).checked }); toast('Сохранено', 'ok'); await admSlots(); }); }\nasync function delSlot(id, btn) { if (!(await askConfirm('Удалить слот?', '', 'Удалить', true))) return; await guard(btn, async () => { await api('admin/slots/delete', { id }); toast('Слот удалён', 'ok'); await admSlots(); }); }\n\nasync function admLog() {\n  const [{ items }, { users }] = await Promise.all([api('admin/history' + (S.logUser ? '?user_id=' + S.logUser : '')), api('admin/users')]);\n  $('#adm').innerHTML = `<div class=\"group\"><label class=\"cell\"><span class=\"grow t\">Сотрудник</span><select id=\"lg-u\"><option value=\"\">Все</option>${users.map((u) => `<option value=\"${u.id}\" ${String(u.id) === S.logUser ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label></div>\n    <div class=\"group\">${histHtml(items) || '<div class=\"empty\">Пока пусто</div>'}</div>`;\n  $('#lg-u').onchange = (e) => { S.logUser = e.target.value; admLog(); };\n}\n\nasync function admReports() {\n  S.ar = S.ar || { date: S.today, dept: '' };\n  const r = await api(`admin/reports?date=${S.ar.date}${S.ar.dept ? '&dept=' + S.ar.dept : ''}`);\n  const lastOf = (d) => [...r.reports].reverse().find((x) => x.dept === d);\n  const sum = ['machines', 'vata'].filter((d) => !S.ar.dept || S.ar.dept === d).map((d, k) => {\n    const l = lastOf(d);\n    return `<div class=\"kpi\" style=\"--d:${k * 50}ms\"><div class=\"sq\" style=\"background:${d === 'machines' ? 'var(--blue)' : 'var(--orange)'}\">${ic('coin')}</div><b>${l ? fmtMoney(l.total + (l.data.cartTotal || 0)) : '—'}</b><span>${d === 'machines' ? 'Машинки + тележки' : 'Вата'}${l ? ' · ' + esc(l.report_time) : ''}${l && d === 'machines' ? ' · клиентов ' + l.data.clients : ''}</span></div>`;\n  }).join('');\n  const kv = (rep) => {\n    const x = rep.data;\n    const rows = rep.dept === 'machines'\n      ? [['Нал', fmtMoney(x.cash)], ['Б/н', fmtMoney(x.cashless)], ['Прокатов акции', x.promo], ['В период', x.period + (x.periodManual ? ' (вручную)' : '')], ['Клиентов общее', x.clients], ['Итог', fmtMoney(x.total)],\n         ['Тележки нал', fmtMoney(x.cartCash)], ['Тележки б/н', fmtMoney(x.cartCashless)], ['Тележки в период', x.cartPeriod + (x.cartPeriodManual ? ' (вручную)' : '')], ['Тележки клиентов', x.cartClients], ['Тележки итог', fmtMoney(x.cartTotal)], ['Розыгрыш', x.raffle]]\n      : [['Б/н', fmtMoney(x.cashless)], ['Нал', fmtMoney(x.cash)], ['Стаканов', x.cups], ['Итого', fmtMoney(x.total)]];\n    return rows.map(([a, b]) => `<span>${a}</span><span>${esc(b)}</span>`).join('');\n  };\n  $('#adm').innerHTML = `<div class=\"group\"><label class=\"cell\"><span class=\"grow t\">День</span><input type=\"date\" id=\"ar-d\" value=\"${S.ar.date}\"></label></div>\n    ${seg('ar-seg', [['', 'Все'], ['machines', 'Машинки'], ['vata', 'Вата']], S.ar.dept)}\n    <div class=\"kpis\" style=\"grid-template-columns:repeat(auto-fit,minmax(150px,1fr))\">${sum}</div>\n    <div class=\"gf\" style=\"margin:-16px 0 18px\">Итог дня — по последнему отчёту (цифры в отчётах накопительные).</div>\n    <div class=\"gh\">Открытие отделов</div><div class=\"group\">${r.opens.length ? r.opens.map((o) => `<div class=\"cell\"><span style=\"color:var(--green)\">${ic('store')}</span><div class=\"grow\"><div class=\"t\">${DEPT_NAME[o.dept]} — ${esc(o.time)}</div><div class=\"s\">${esc(o.user_name)}</div></div>${o.tg_ok ? `<span class=\"pill g\">${ic('check')}</span>` : `<span class=\"pill r\">не ушло</span>`}</div>`).join('') : '<div class=\"empty\">Не открывали</div>'}</div>\n    <div class=\"gh\">Отчёты (${r.reports.length})</div>\n    ${r.reports.length ? r.reports.map((rep) => `<div class=\"group\"><div class=\"cell\"><div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${DEPT_NAME[rep.dept]} · ${esc(rep.report_time)}</div><div class=\"s\">${esc(rep.user_name)}${rep.has_photo ? ' · с фото' : ''}</div></div>\n      ${rep.tg_ok ? `<span class=\"pill g\">${ic('check')}Telegram</span>` : `<button class=\"btn sm tint\" onclick=\"resendReport(${rep.id},this).then(()=>admReports())\">${ic('refresh')}Повторить</button>`}\n      <button class=\"nbtn\" style=\"min-width:36px;padding:0;color:var(--red)\" onclick=\"delReport(${rep.id})\" aria-label=\"Удалить\">${ic('trash')}</button></div>\n      <div class=\"kv\">${kv(rep)}</div></div>`).join('') : '<div class=\"group\"><div class=\"empty\">Отчётов нет</div></div>'}`;\n  $('#ar-d').onchange = (e) => { S.ar.date = e.target.value || S.today; admReports(); };\n  onSeg('ar-seg', (v) => { S.ar.dept = v; admReports(); });\n}\nasync function delReport(id) {\n  if (!(await askConfirm('Удалить отчёт?', '«В период» в следующих отчётах будет считаться от предыдущего', 'Удалить', true))) return;\n  try { await api('admin/reports/delete', { id }); toast('Отчёт удалён', 'ok'); await admReports(); } catch (e) { toast(e.message, 'err'); }\n}\n\nasync function admTg() {\n  const [o, bs] = await Promise.all([api('admin/overview'), api('admin/bot/status')]); const t = o.tg;\n  const tokenState = t.token_env ? '<span class=\"pill g\">секрет Cloudflare</span>' : t.token_saved ? '<span class=\"pill g\">сохранён</span>' : '<span class=\"pill r\">не задан</span>';\n  $('#adm').innerHTML = `<div class=\"gh\">Бот и чаты</div>\n    <div class=\"group nf\"><label class=\"cell\"><span class=\"t\" style=\"width:110px\">Токен</span><input class=\"wide\" type=\"password\" id=\"tg-tok\" placeholder=\"${t.token_env ? 'из секрета TELEGRAM_BOT_TOKEN' : t.token_saved ? 'не меняется, если пусто' : '123456789:AA…'}\" autocomplete=\"off\" ${t.token_env ? 'disabled' : ''}>${tokenState}</label>\n    <label class=\"cell\"><span class=\"t\" style=\"width:110px\">Машинки</span><input class=\"wide\" id=\"tg-cm\" value=\"${esc(t.chat_machines)}\" placeholder=\"ID чата\"></label>\n    <label class=\"cell\"><span class=\"t\" style=\"width:110px\">Вата</span><input class=\"wide\" id=\"tg-cv\" value=\"${esc(t.chat_vata)}\" placeholder=\"ID чата\"></label></div>\n    <div class=\"gf\">Токен хранится только на сервере, сотрудники его не видят. Чтобы узнать ID группы, добавьте бота в группу и напишите там <b>/chatid</b>.</div>\n    <div class=\"btns\"><button class=\"btn\" id=\"tg-save\">Сохранить</button><button class=\"btn tint\" id=\"tg-test\">${ic('refresh')}Проверить</button></div>\n    ${t.token_saved && !t.token_env ? '<div style=\"height:10px\"></div><button class=\"btn redt\" id=\"tg-clear\">Удалить сохранённый токен</button>' : ''}\n    <div style=\"height:22px\"></div>\n    <div class=\"gh\">Изменения графика — в группы отделов</div>\n    <div class=\"group nf\"><label class=\"cell\"><span class=\"sq\" style=\"background:var(--orange)\">${ic('send')}</span><span class=\"grow t\">Публиковать изменения</span><input type=\"checkbox\" class=\"sw\" id=\"pc-on\" ${t.pub_changes ? 'checked' : ''}></label>\n    <label class=\"cell\"><span class=\"t\" style=\"width:110px\">Вата</span><input class=\"wide\" id=\"tg-clv\" value=\"${esc(t.chat_log_vata)}\" placeholder=\"как чат отчётов «Вата»\"></label>\n    <label class=\"cell\"><span class=\"t\" style=\"width:110px\">Машинки</span><input class=\"wide\" id=\"tg-clm\" value=\"${esc(t.chat_log_machines)}\" placeholder=\"как чат отчётов «Машинки»\"></label></div>\n    <div class=\"gf\">Всё о Вате уходит в группу Ваты, всё о Машинках — в группу Машинок: назначения, снятия, переносы, смены задним числом, урезанные часы (с причиной), изменения часов. Новый или удалённый человек — в группу его отдела (если работает в обоих — в обе). Поля пустые — сообщения идут в те же группы, что и отчёты. Главным это же приходит системным уведомлением.</div>\n    <button class=\"btn\" id=\"pc-save\">Сохранить</button>\n    <div style=\"height:22px\"></div>\n    <div class=\"gh\">Бот для сотрудников</div>\n    <div class=\"group nf\">\n      <div class=\"cell\"><span class=\"sq\" style=\"background:#2aabee\">${ic('bot')}</span><div class=\"grow\"><div class=\"t\" style=\"font-weight:600\">${bs.username ? '@' + esc(bs.username) : 'Бот не подключён'}</div><div class=\"s\">${bs.username ? 'вебхук: ' + esc(bs.webapp_url) : 'Сначала сохраните токен выше'}</div></div>${bs.username ? `<span class=\"pill g\">${ic('check')}работает</span>` : ''}</div>\n      <button class=\"cell blue\" id=\"bot-setup\">${ic('refresh')}<span class=\"t\">${bs.username ? 'Переподключить бота' : 'Подключить бота'}</span></button>\n      ${bs.username ? `<button class=\"cell blue\" onclick=\"openTgLink('https://t.me/${esc(bs.username)}')\">${ic('send')}<span class=\"t\">Открыть бота в Telegram</span></button>` : ''}\n    </div>\n    <div class=\"gf\">Подключение настроит в боте команды, кнопку «График» (открывает это приложение внутри Telegram) и приём нажатий. Если у этого бота раньше был другой вебхук (например, конструктор ботов) — он будет заменён.</div>\n    ${bs.username ? `<div class=\"gh\">Привязали Telegram — ${bs.linked.length} из ${bs.total}</div>\n    <div class=\"group\">${bs.linked.length ? bs.linked.map((u) => `<div class=\"cell\">${avatar(u.name, u.color, true)}<div class=\"grow\"><div class=\"t\">${esc(u.name)}</div><div class=\"s\">${u.tg_username ? '@' + esc(u.tg_username) : 'без имени пользователя'}${u.tg_notify ? '' : ' · уведомления выключены'}</div></div></div>`).join('') : '<div class=\"empty\">Пока никто. Сотрудник нажимает «Мои часы» → «Подключить Telegram» или просто открывает бота и входит.</div>'}</div>\n    <div class=\"gh\">Уведомления</div>\n    <div class=\"group nf\">\n      <label class=\"cell\"><span class=\"grow t\">Напомнить до смены, мин</span><input inputmode=\"numeric\" id=\"bt-rb\" value=\"${esc(bs.remind_before)}\" style=\"width:60px\"></label>\n      <label class=\"cell\"><span class=\"grow t\">Вечером о завтрашней смене</span><input type=\"time\" id=\"bt-re\" value=\"${esc(bs.remind_evening || '')}\"></label>\n      <label class=\"cell\"><span class=\"grow t\">Рассылать освободившиеся смены</span><input type=\"checkbox\" class=\"sw\" id=\"bt-nf\" ${bs.notify_free ? 'checked' : ''}></label>\n    </div>\n    <div class=\"gf\">0 минут или пустое время — напоминание выключено. Чтобы напоминания приходили сами, добавьте в Cloudflare расписание: Worker → Settings → Triggers → Cron Triggers → <b>*/15 * * * *</b>.</div>\n    <div class=\"btns\"><button class=\"btn\" id=\"bt-save\">Сохранить</button><button class=\"btn tint\" id=\"bt-run\">${ic('bell')}Проверить сейчас</button></div>\n    <div style=\"height:22px\"></div>` : ''}\n    <div class=\"gh\">Системные уведомления</div>\n    <div class=\"group nf\"><label class=\"cell\"><span class=\"sq\" style=\"background:var(--red)\">${ic('bell')}</span><span class=\"grow t\">Обязательно включать уведомления</span><input type=\"checkbox\" class=\"sw\" id=\"pu-req\" ${t.push_required ? 'checked' : ''}></label></div>\n    <div class=\"gf\">Включено — при входе человек видит экран «Включите уведомления» и не пройдёт дальше, пока не разрешит. В Telegram этот экран не показывается: там уведомления присылает бот.</div>\n    <div class=\"gh\">Правила отчётов</div>\n    <div class=\"group nf\"><label class=\"cell\"><span class=\"grow t\">Фото чека — с</span><input type=\"time\" id=\"rp-ph\" value=\"${esc(t.photo_from)}\"></label>\n    <label class=\"cell\"><span class=\"grow t\">Фото обязательно</span><input type=\"checkbox\" class=\"sw\" id=\"rp-req\" ${t.photo_required ? 'checked' : ''}></label>\n    <label class=\"cell\"><span class=\"grow t\">Розыгрыш по умолчанию</span><input inputmode=\"numeric\" id=\"rp-raf\" value=\"${esc(t.raffle_default)}\" style=\"width:60px\"></label>\n    <label class=\"cell\"><input class=\"wide\" id=\"rp-note\" value=\"${esc(t.support_note)}\" placeholder=\"Подсказка на экране входа\"></label></div>\n    <div class=\"gf\">Последняя строка — подсказка на экране входа (к кому обращаться при проблемах).</div>\n    <button class=\"btn\" id=\"rp-save\">Сохранить правила</button>\n    <div style=\"height:22px\"></div>\n    <div class=\"gh\">Сообщение в чат</div>\n    ${seg('msg-seg', [['machines', 'Машинки'], ['vata', 'Вата'], ['both', 'Оба']], 'machines')}\n    <div class=\"group\"><textarea class=\"ta\" id=\"msg-t\" placeholder=\"Текст сообщения…\"></textarea></div>\n    <button class=\"btn\" id=\"msg-go\">${ic('send')}Отправить</button>`;\n  $('#pc-save').onclick = (e) => guard(e.currentTarget, async () => { await api('admin/settings', { pub_changes: $('#pc-on').checked, tg_chat_log_vata: $('#tg-clv').value, tg_chat_log_machines: $('#tg-clm').value }); toast('Сохранено', 'ok'); });\n  $('#pu-req').onchange = (e) => guard(null, async () => { await api('admin/settings', { push_required: e.target.checked }); toast(e.target.checked ? 'Уведомления обязательны' : 'Уведомления по желанию', 'ok'); });\n  $('#bot-setup').onclick = (e) => guard(e.currentTarget, async () => { const r = await api('admin/bot/setup', {}); S.bot = r.username; toast('Бот @' + r.username + ' подключён', 'ok'); await admTg(); });\n  const bsv = $('#bt-save'); if (bsv) bsv.onclick = () => guard(bsv, async () => { await api('admin/settings', { remind_before: $('#bt-rb').value || 0, remind_evening: $('#bt-re').value, notify_free: $('#bt-nf').checked }); toast('Сохранено', 'ok'); });\n  const brn = $('#bt-run'); if (brn) brn.onclick = () => guard(brn, async () => { const r = await api('admin/bot/run-reminders', {}); toast(r.skipped ? 'Не отправлено: ' + r.skipped : `Отправлено напоминаний: ${r.sent} (сейчас ${r.now})`, r.skipped ? 'err' : 'ok'); });\n  $('#tg-save').onclick = (e) => guard(e.currentTarget, async () => {\n    const body = { tg_chat_machines: $('#tg-cm').value, tg_chat_vata: $('#tg-cv').value };\n    if ($('#tg-tok').value.trim()) body.tg_token = $('#tg-tok').value.trim();\n    await api('admin/settings', body); toast('Сохранено', 'ok'); await admTg();\n  });\n  const clr = $('#tg-clear'); if (clr) clr.onclick = async () => { if (!(await askConfirm('Удалить токен?', 'Отчёты перестанут уходить в Telegram', 'Удалить', true))) return; try { await api('admin/settings', { tg_token: '' }); toast('Токен удалён', 'ok'); await admTg(); } catch (e) { toast(e.message, 'err'); } };\n  $('#tg-test').onclick = (e) => guard(e.currentTarget, async () => {\n    const r = await api('admin/tg/test', {});\n    const msg = Object.entries(r.results).map(([d, x]) => `${DEPT_NAME[d]}: ${!x.ok ? x.error : x.rich ? 'работает, пример отчёта отправлен' : 'работает, но Telegram не принял оформленный отчёт (' + x.rich_error + ') — уйдёт обычным сообщением'}`).join(' · ');\n    toast(msg, Object.values(r.results).every((x) => x.ok) ? 'ok' : 'err');\n  });\n  $('#rp-save').onclick = (e) => guard(e.currentTarget, async () => {\n    await api('admin/settings', { photo_from: $('#rp-ph').value, photo_required: $('#rp-req').checked, raffle_default: $('#rp-raf').value, support_note: $('#rp-note').value });\n    toast('Правила сохранены', 'ok');\n  });\n  let msgDept = 'machines';\n  onSeg('msg-seg', (v) => (msgDept = v));\n  $('#msg-go').onclick = (e) => guard(e.currentTarget, async () => { await api('admin/tg/send', { dept: msgDept, text: $('#msg-t').value }); $('#msg-t').value = ''; toast('Отправлено в «' + DEPT_NAME[msgDept] + '»', 'ok'); });\n}\n\n// ================= Excel =================\n// Скачать Excel так, чтобы работало везде:\n// • компьютер — обычное скачивание;\n// • телефон (Safari, приложение на экране «Домой», Android) — системное окно «Поделиться»: «Сохранить в Файлы», отправить в Telegram и т.д.;\n// • внутри Telegram — файл кладётся на сервер по ссылке и скачивается через Telegram; если не вышло — бот присылает его в личку.\nasync function deliverXlsx(wb, name) {\n  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';\n  const blob = new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type });\n  const touch = matchMedia('(pointer: coarse)').matches;\n  if (!inTG() && !touch) { XLSX.writeFile(wb, name); return toast('Файл Excel скачан', 'ok'); }\n  if (!inTG()) {\n    try {\n      const file = new File([blob], name, { type });\n      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }\n    } catch (e) { if (e && e.name === 'AbortError') return; }\n  }\n  const fd = new FormData(); fd.append('file', blob, name); fd.append('name', name);\n  const r = await api('export/upload', fd);\n  if (inTG()) {\n    const wa = TG.wa;\n    if (wa && wa.downloadFile && wa.isVersionAtLeast && wa.isVersionAtLeast('8.0')) {\n      try {\n        wa.downloadFile({ url: r.url, file_name: name }, (ok) => { if (!ok) botSendFile(r.token); });\n        return;\n      } catch {}\n    }\n    return botSendFile(r.token);\n  }\n  location.href = r.url; // телефон без «Поделиться»: обычная ссылка на файл\n  toast('Файл Excel скачивается', 'ok');\n}\nasync function botSendFile(token) {\n  try { await api('export/send', { token }); toast('Файл отправлен вам в чат с ботом', 'ok'); }\n  catch (e) { toast(e.message, 'err'); }\n}\n// Встроенный генератор Excel (.xlsx) — без загрузки библиотек из интернета, поэтому скачивание работает всегда.\n// Умеет то, что нужно графику: несколько листов, текст, числа, даты (дд.мм.гггг), ширину столбцов, жирную первую строку.\nconst XLSX = (() => {\n  const enc = new TextEncoder();\n  const xe = (v) => String(v).replace(/[&<>\"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' }[c])).replace(/[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f]/g, '');\n  const colName = (i) => { let s = ''; i += 1; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };\n  const utils = {\n    book_new: () => ({ sheets: [] }),\n    aoa_to_sheet: (rows) => ({ rows }),\n    book_append_sheet: (wb, ws, name) => wb.sheets.push({ ws, name: String(name).replace(/[\\\\/?*[\\]:]/g, '_').slice(0, 31) }),\n  };\n  function sheetXml(ws) {\n    let x = '<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetViews><sheetView workbookViewId=\"0\"><pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/></sheetView></sheetViews>';\n    if (ws['!cols']) x += '<cols>' + ws['!cols'].map((c, i) => `<col min=\"${i + 1}\" max=\"${i + 1}\" width=\"${(c.wch || 10) + 1}\" customWidth=\"1\"/>`).join('') + '</cols>';\n    x += '<sheetData>';\n    ws.rows.forEach((r, ri) => {\n      x += `<row r=\"${ri + 1}\">`;\n      r.forEach((v, ci) => {\n        const ref = colName(ci) + (ri + 1), head = ri === 0;\n        if (v === null || v === undefined || v === '') return;\n        if (v instanceof Date) x += `<c r=\"${ref}\" s=\"1\"><v>${(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) - Date.UTC(1899, 11, 30)) / 864e5}</v></c>`;\n        else if (typeof v === 'number' && isFinite(v)) x += `<c r=\"${ref}\"${head ? ' s=\"2\"' : ''}><v>${v}</v></c>`;\n        else x += `<c r=\"${ref}\" t=\"inlineStr\"${head ? ' s=\"2\"' : ''}><is><t xml:space=\"preserve\">${xe(v)}</t></is></c>`;\n      });\n      x += '</row>';\n    });\n    return x + '</sheetData></worksheet>';\n  }\n  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();\n  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };\n  function zip(files) { // ZIP без сжатия: просто и надёжно\n    const parts = [], central = []; let off = 0;\n    for (const [name, text] of files) {\n      const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);\n      const h = new DataView(new ArrayBuffer(30));\n      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);\n      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);\n      parts.push(new Uint8Array(h.buffer), nb, data);\n      const c = new DataView(new ArrayBuffer(46));\n      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);\n      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);\n      central.push(new Uint8Array(c.buffer), nb);\n      off += 30 + nb.length + data.length;\n    }\n    const csize = central.reduce((a, b) => a + b.length, 0);\n    const e = new DataView(new ArrayBuffer(22));\n    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);\n    const all = [...parts, ...central, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));\n    let p = 0; for (const a of all) { out.set(a, p); p += a.length; }\n    return out;\n  }\n  function write(wb) {\n    const n = wb.sheets.length, S = 'http://schemas.openxmlformats.org';\n    const files = [\n      ['[Content_Types].xml', `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"${S}/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>${wb.sheets.map((_, i) => `<Override PartName=\"/xl/worksheets/sheet${i + 1}.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>`).join('')}</Types>`],\n      ['_rels/.rels', `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"${S}/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"${S}/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>`],\n      ['xl/workbook.xml', `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><workbook xmlns=\"${S}/spreadsheetml/2006/main\" xmlns:r=\"${S}/officeDocument/2006/relationships\"><sheets>${wb.sheets.map((s, i) => `<sheet name=\"${xe(s.name)}\" sheetId=\"${i + 1}\" r:id=\"rId${i + 1}\"/>`).join('')}</sheets></workbook>`],\n      ['xl/_rels/workbook.xml.rels', `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"${S}/package/2006/relationships\">${wb.sheets.map((_, i) => `<Relationship Id=\"rId${i + 1}\" Type=\"${S}/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet${i + 1}.xml\"/>`).join('')}<Relationship Id=\"rId${n + 1}\" Type=\"${S}/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>`],\n      ['xl/styles.xml', `<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><styleSheet xmlns=\"${S}/spreadsheetml/2006/main\"><numFmts count=\"1\"><numFmt numFmtId=\"164\" formatCode=\"dd.mm.yyyy\"/></numFmts><fonts count=\"2\"><font><sz val=\"11\"/><name val=\"Calibri\"/></font><font><b/><sz val=\"11\"/><name val=\"Calibri\"/></font></fonts><fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills><borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"3\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/><xf numFmtId=\"164\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/><xf numFmtId=\"0\" fontId=\"1\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyFont=\"1\"/></cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>`],\n      ...wb.sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s.ws)]),\n    ];\n    return zip(files);\n  }\n  function writeFile(wb, name) {\n    const url = URL.createObjectURL(new Blob([write(wb)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));\n    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();\n    setTimeout(() => URL.revokeObjectURL(url), 30000);\n  }\n  return { utils, write, writeFile };\n})();\nfunction loadScript() { return Promise.resolve(); } // Excel теперь встроен — ничего не загружается\nasync function exportXlsx(btn) {\n  if (S.dept === 'machines') return exportMXlsx(btn);\n  await guard(btn, async () => {\n    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');\n    const d = S.data; if (!d) return;\n    const slots = d.slots;\n    const rows = [['Дата', 'День недели', ...slots.map((s) => s.start_time + '–' + s.end_time + (s.active ? '' : ' (выкл)')), 'Часов за день']];\n    const n = Number(lastDay(S.ym).slice(8));\n    for (let i = 1; i <= n; i++) {\n      const date = S.ym + '-' + String(i).padStart(2, '0');\n      let sum = 0;\n      const cells = slots.map((sl) => { const sh = S.idx[date + '|' + sl.id]; if (!sh) return 'Свободно'; sum += sh.planned_hours - (sh.cut_hours || 0); return sh.user_name + (sh.status === 'closed' ? ' (закрыта)' : '') + (sh.cut_hours ? ` (−${sh.cut_hours} ч${sh.cut_reason ? ': ' + sh.cut_reason : ''})` : ''); });\n      rows.push([dObj(date), wd(date), ...cells, sum]);\n    }\n    const st = await api(`stats?from=${S.ym}-01&to=${lastDay(S.ym)}`);\n    const rate = st.rate || S.rate || 0;\n    const rows2 = [['Сотрудник', 'Смен', 'Запланировано, ч', 'Отработано, ч', 'Полных дней (12 ч)', 'Смен по 6 ч', 'Урезано, ч', `Зарплата по плану (${rate} ₽/ч)`]];\n    st.rows.forEach((r) => rows2.push([r.name, r.shifts, r.planned_hours, r.actual_hours, r.full_days, r.single_shifts, r.cut_hours, Math.round(r.planned_hours * rate)]));\n    rows2.push(['ИТОГО', st.total.shifts, st.total.planned_hours, st.total.actual_hours, st.total.full_days, st.total.single_shifts, st.total.cut_hours, Math.round(st.total.planned_hours * rate)]);\n    const wb = XLSX.utils.book_new();\n    const ws1 = XLSX.utils.aoa_to_sheet(rows, { cellDates: true, dateNF: 'dd.mm.yyyy' });\n    ws1['!cols'] = [{ wch: 12 }, { wch: 13 }, ...slots.map(() => ({ wch: 18 })), { wch: 12 }];\n    const ws2 = XLSX.utils.aoa_to_sheet(rows2);\n    ws2['!cols'] = [{ wch: 22 }, { wch: 8 }, { wch: 16 }, { wch: 15 }, { wch: 18 }, { wch: 12 }, { wch: 11 }, { wch: 24 }];\n    XLSX.utils.book_append_sheet(wb, ws1, 'График');\n    XLSX.utils.book_append_sheet(wb, ws2, 'Часы');\n    await deliverXlsx(wb, `grafik-${S.ym}.xlsx`);\n  });\n}\n\n// ================= синхронизация =================\n// Каждые 3 секунды спрашиваем у сервера номер версии данных. Если кто-то что-то изменил — экран обновляется.\nlet pollTimer = null, polling = false;\nfunction startPolling() { stopPolling(); pollTimer = setInterval(poll, 3000); }\nfunction stopPolling() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }\nasync function poll() {\n  if (document.hidden || !S.me || polling) return;\n  polling = true;\n  try {\n    const r = await api('version');\n    // пока открыт нижний лист, не перерисовываем — обновим, когда его закроют\n    if (r.v !== S.version && !sheetOpen()) {\n      S.version = r.v;\n      if (S.view === 'cal' || DESK()) await loadMonth();\n      if (S.view === 'cal') {}\n      else if (S.view === 'me') await loadStats();\n      else if (S.view === 'calc') await loadCalcData();\n      else if (S.view === 'rep') await refreshRepInfo();\n      else if (S.view === 'profile') await renderProfile();\n      else if (S.view === 'admin' && ['shifts', 'log', 'reports'].includes(S.adminTab)) await renderAdmin();\n    }\n  } catch {} finally { polling = false; }\n}\ndocument.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });\nwindow.addEventListener('focus', poll);\n\nboot();\n</script>\n</body>\n</html>\n";

const SESSION_DAYS = 30;
const PALETTE = ['#2563eb', '#9333ea', '#db2777', '#ea580c', '#0891b2', '#65a30d', '#ca8a04', '#4f46e5', '#0d9488', '#be123c'];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL,
     login TEXT NOT NULL UNIQUE COLLATE NOCASE,
     pass_hash TEXT NOT NULL,
     salt TEXT NOT NULL,
     role TEXT NOT NULL DEFAULT 'employee',
     active INTEGER NOT NULL DEFAULT 1,
     color TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL,
     expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS slot_types (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     start_time TEXT NOT NULL,
     end_time TEXT NOT NULL,
     sort INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS shifts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     date TEXT NOT NULL,
     slot_type_id INTEGER NOT NULL,
     user_id INTEGER NOT NULL,
     status TEXT NOT NULL DEFAULT 'booked',
     planned_hours REAL NOT NULL,
     actual_hours REAL,
     start_time TEXT NOT NULL,
     end_time TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     updated_at TEXT NOT NULL DEFAULT (datetime('now')),
     UNIQUE(date, slot_type_id))`,
  `CREATE INDEX IF NOT EXISTS idx_shifts_user_date ON shifts(user_id, date)`,
  `CREATE INDEX IF NOT EXISTS idx_shifts_date ON shifts(date)`,
  `CREATE TABLE IF NOT EXISTS history (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     ts TEXT NOT NULL DEFAULT (datetime('now')),
     actor_id INTEGER,
     action TEXT NOT NULL,
     shift_date TEXT,
     slot_label TEXT,
     user_id INTEGER,
     details TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_history_user ON history(user_id, id)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS login_fails (login TEXT PRIMARY KEY, fails INTEGER NOT NULL, until INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS reports (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     client_id TEXT UNIQUE,
     date TEXT NOT NULL,
     dept TEXT NOT NULL,
     user_id INTEGER NOT NULL,
     report_time TEXT NOT NULL,
     data TEXT NOT NULL,
     total REAL NOT NULL DEFAULT 0,
     clients INTEGER,
     cart_clients INTEGER,
     has_photo INTEGER NOT NULL DEFAULT 0,
     tg_ok INTEGER NOT NULL DEFAULT 0,
     tg_error TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_reports_day ON reports(date, dept, id)`,
  `CREATE TABLE IF NOT EXISTS dept_events (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     date TEXT NOT NULL,
     dept TEXT NOT NULL,
     user_id INTEGER NOT NULL,
     time TEXT NOT NULL,
     tg_ok INTEGER NOT NULL DEFAULT 0,
     tg_error TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_dept_events_day ON dept_events(date, dept)`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES
     ('version','1'), ('lock_past','1'), ('timezone','Asia/Yekaterinburg'), ('title','График смен'),
     ('tg_chat_machines','-5081784447'), ('tg_chat_vata','-5096610552'),
     ('photo_from','21:50'), ('photo_required','0'), ('raffle_default','4'),
     ('support_note','Если возникли проблемы с отправкой отчёта — обращайтесь к Сайфулле'),
     ('remind_before','60'), ('remind_evening','20:00'), ('notify_free','1')`,
  `CREATE TABLE IF NOT EXISTS tg_links (code TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS notify_log (key TEXT PRIMARY KEY, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS invites (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_by INTEGER, created_at INTEGER NOT NULL, expires INTEGER NOT NULL, used_at INTEGER, uses INTEGER NOT NULL DEFAULT 0)`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('owner_tg_id', '6254951831')`,
  // временные файлы для скачивания (Excel): в Telegram и в приложении на iPhone скачать можно только по обычной ссылке
  `CREATE TABLE IF NOT EXISTS exports (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL, created INTEGER NOT NULL)`,
  // фото чеков для отчётов: Telegram забирает картинку по ссылке (так требует sendRichMessage)
  `CREATE TABLE IF NOT EXISTS pics (token TEXT PRIMARY KEY, data BLOB NOT NULL, type TEXT NOT NULL, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, user_id INTEGER NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created INTEGER NOT NULL, last_ok INTEGER, fails INTEGER NOT NULL DEFAULT 0, ua TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_push_user ON push_subs(user_id)`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('push_required', '1')`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('rate', '208'), ('tg_chat_log', ''), ('pub_changes', '1')`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('m_open', '10:00'), ('m_close', '22:00'), ('m_cap', '2')`,
  `INSERT OR IGNORE INTO settings (key, value) SELECT 'tg_chat_log_vata', value FROM settings WHERE key = 'tg_chat_log' AND value != ''`,
  `INSERT INTO slot_types (start_time, end_time, sort)
     SELECT * FROM (SELECT '10:00','16:00',1 UNION ALL SELECT '16:00','22:00',2)
     WHERE NOT EXISTS (SELECT 1 FROM slot_types)`,
];

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  // Новые поля для уже существующей базы: если поле есть — SQLite вернёт ошибку, её пропускаем
  for (const m of [
    'ALTER TABLE users ADD COLUMN tg_id INTEGER',
    'ALTER TABLE users ADD COLUMN tg_username TEXT',
    'ALTER TABLE users ADD COLUMN tg_notify INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE users ADD COLUMN perms TEXT',
    'ALTER TABLE users ADD COLUMN last_seen INTEGER',
    'ALTER TABLE users ADD COLUMN notif TEXT',
    'ALTER TABLE shifts ADD COLUMN cut_hours REAL',
    'ALTER TABLE shifts ADD COLUMN cut_reason TEXT',
    'ALTER TABLE shifts ADD COLUMN cut_by INTEGER',
    // отделы: Вата (слоты 10–16 / 16–22) и Машинки (часы выбираются свободно). Всё, что было до этого, — Вата.
    "ALTER TABLE users ADD COLUMN dept TEXT NOT NULL DEFAULT 'vata'",
    "ALTER TABLE shifts ADD COLUMN dept TEXT NOT NULL DEFAULT 'vata'",
    // отчёт: состояние отправки в Telegram (sending | ok | fail) и фото чека для повторной отправки
    'ALTER TABLE reports ADD COLUMN tg_state TEXT',
    'ALTER TABLE reports ADD COLUMN photo_token TEXT',
  ]) { try { await db.prepare(m).run(); } catch {} }
  try { await db.prepare('CREATE INDEX IF NOT EXISTS idx_shifts_dept_date ON shifts(dept, date)').run(); } catch {}
  try { await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_tg ON users(tg_id)').run(); } catch {}
  schemaReady = true;
}

// ---------- helpers ----------
class HttpError extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}
const fail = (status, msg) => { throw new HttpError(status, msg); };

// ---------- права доступа ----------
// Права выдаёт руководитель каждому человеку. Владелец (Telegram ID из настроек) может всё, и ограничить его нельзя.
const PERMS = {
  book: 'Забирать свободные смены',
  cancel: 'Отменять свои смены',
  report_machines: 'Отчёт «Машинки»',
  report_vata: 'Отчёт «Вата»',
  open_dept: 'Сообщать «Отдел открыт»',
  see_hours_all: 'Видеть часы всех сотрудников',
  shifts: 'Назначать, переносить и закрывать смены',
  past: 'Ставить и снимать смены в прошедших днях',
  cut: 'Урезать часы (опоздание и т.п.) с причиной',
  users: 'Приглашать людей и выдавать права',
  reports_view: 'Смотреть и удалять все отчёты',
  settings: 'Настройки, время смен, Telegram',
};
const ALL_PERMS = Object.keys(PERMS);
const DEFAULT_PERMS = ['book', 'cancel', 'report_machines', 'report_vata', 'open_dept'];
async function ownerTgId(ctx) { return String((ctx.env && ctx.env.OWNER_TG_ID) || (await getSettings(ctx)).owner_tg_id || ''); }
const isOwnerRow = (u, oid) => !!(u && u.tg_id && oid && String(u.tg_id) === oid);
function permsFrom(u, oid) {
  if (isOwnerRow(u, oid) || u.role === 'admin') return [...ALL_PERMS];
  try { const p = JSON.parse(u.perms || 'null'); if (Array.isArray(p)) return p.filter((x) => PERMS[x]); } catch {}
  return [...DEFAULT_PERMS];
}
// Отделы человека: руководители (право «смены») видят оба, сотрудник — свой (или оба, если так назначили)
const DEPT_LIST = ['vata', 'machines'];
function deptsOf(u, oid) {
  if (permsFrom(u, oid).includes('shifts')) return [...DEPT_LIST];
  const d = u.dept || 'vata';
  return d === 'both' ? [...DEPT_LIST] : DEPT_LIST.includes(d) ? [d] : ['vata'];
}
const cleanDept = (v) => (['vata', 'machines', 'both'].includes(v) ? v : fail(400, 'Отдел: Вата, Машинки или оба'));
async function withPerms(ctx, u) {
  if (!u) return u;
  const oid = await ownerTgId(ctx);
  u.perms = permsFrom(u, oid);
  u.depts = deptsOf(u, oid);
  u.is_owner = isOwnerRow(u, oid);
  delete u.tg_secret;
  return u;
}
const can = (ctx, p) => !!(ctx.user && ctx.user.perms && ctx.user.perms.includes(p));
const need = (ctx, p, msg) => { if (!can(ctx, p)) fail(403, msg || 'Нет прав: ' + (PERMS[p] || p).toLowerCase()); };

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
async function sha256(s) { return toHex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }

async function hashPassword(pw, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return { hash: toHex(bits), salt: toHex(salt) };
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function getCookie(req, name) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}

function todayIn(tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function validDate(d) {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [y, m, dd] = d.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, dd));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === dd;
}
const checkDate = (d, label = 'Дата') => { if (!validDate(d)) fail(400, label + ' указана неверно'); };
const validTime = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const slotHours = (s) => Math.round(((toMin(s.end_time) - toMin(s.start_time)) / 60) * 100) / 100;
const slotLabel = (s) => `${s.start_time}–${s.end_time}`;
const toInt = (v) => { const n = Number(v); return Number.isInteger(n) ? n : null; };

async function getSettings(ctx) {
  if (ctx._settings) return ctx._settings;
  const { results } = await ctx.db.prepare('SELECT key, value FROM settings').all();
  const s = {};
  for (const r of results) s[r.key] = r.value;
  ctx._settings = s;
  return s;
}
async function today(ctx) { return todayIn((await getSettings(ctx)).timezone || 'Asia/Yekaterinburg'); }

async function getSlot(ctx, id) {
  const sid = toInt(id);
  if (sid === null) return null;
  return ctx.db.prepare('SELECT * FROM slot_types WHERE id = ?').bind(sid).first();
}
async function getShift(ctx, id) {
  const sid = toInt(id);
  if (sid === null) fail(400, 'Не указана смена');
  const s = await ctx.db.prepare(
    'SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.id = ?'
  ).bind(sid).first();
  if (!s) fail(404, 'Смена не найдена — возможно, её уже изменили. Обновите страницу.');
  return s;
}

// Запись в журнал + сигнал «данные изменились» для всех открытых экранов
function historyStmt(ctx, action, date, label, userId, details) {
  return ctx.db.prepare(
    'INSERT INTO history (actor_id, action, shift_date, slot_label, user_id, details) VALUES (?,?,?,?,?,?)'
  ).bind(ctx.user ? ctx.user.id : null, action, date ?? null, label ?? null, userId ?? null, details ?? null);
}
function bumpStmt(ctx) {
  return ctx.db.prepare("UPDATE settings SET value = CAST(value AS INTEGER) + 1 WHERE key = 'version'");
}
async function logAndBump(ctx, entries) {
  const stmts = entries.map((e) => historyStmt(ctx, ...e));
  stmts.push(bumpStmt(ctx));
  await ctx.db.batch(stmts);
}

// Блокировка прошедших дней для руководителя (сотрудник прошлое не трогает никогда)
async function assertAdminCanEdit(ctx, date) {
  const s = await getSettings(ctx);
  if (s.lock_past === '1' && date < (await today(ctx)) && !can(ctx, 'past')) {
    fail(423, 'Прошедшие смены заблокированы. Снимите блокировку в «Управление → Смены», если нужно что-то поправить.');
  }
}

// ---------- auth ----------
async function auth(ctx) {
  let token = null;
  const a = ctx.req.headers.get('authorization');
  if (a && a.startsWith('Bearer ')) token = a.slice(7).trim();
  if (!token) token = getCookie(ctx.req, 'sid');
  if (!token) return null;
  const th = await sha256(token);
  ctx.tokenHash = th;
  return ctx.db.prepare(
    `SELECT u.id, u.name, u.login, u.role, u.color, u.tg_id, u.tg_username, u.tg_notify, u.perms, u.dept FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`
  ).bind(th, Date.now()).first().then((u) => withPerms(ctx, u));
}

async function createSession(ctx, userId) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const exp = Date.now() + SESSION_DAYS * 86400000;
  await ctx.db.batch([
    ctx.db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), userId),
    ctx.db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)').bind(await sha256(token), userId, exp),
    ctx.db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
  ]);
  const secure = ctx.url.protocol === 'https:' ? '; Secure' : '';
  const cookie = `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
  return { token, cookie };
}

// Объявления в группы отделов из очереди (настройка announce_queue — JSON-список {depts, html, text}).
// Очередь забирается одной командой базе, поэтому каждое объявление уходит ровно один раз.
async function flushAnnouncements(ctx) {
  const row = await ctx.db.prepare("SELECT value FROM settings WHERE key = 'announce_queue'").first();
  if (!row || !row.value) return;
  const claimed = await ctx.db.prepare("UPDATE settings SET value = '' WHERE key = 'announce_queue' AND value = ? RETURNING key").bind(row.value).first();
  if (!claimed) return; // уже забрал другой запрос
  let list = [];
  try { list = JSON.parse(row.value); } catch { return; }
  for (const a of Array.isArray(list) ? list : [list]) {
    const depts = (a.depts || ['vata', 'machines']).filter(isDept);
    const errors = [];
    for (const d of depts) {
      const r = await sendReportTg(ctx, d, a.html, a.text || a.html, null);
      if (!r.ok) errors.push(`${DEPTS[d]}: ${r.error}`);
    }
    await ctx.db.prepare('INSERT INTO history (actor_id, action, shift_date, slot_label, user_id, details) VALUES (?,?,?,?,?,?)')
      .bind(null, 'tg_message', null, depts.map((d) => DEPTS[d]).join(' + '), null, errors.length ? errors.join('; ') : 'объявление').run();
  }
}
async function stateInfo(ctx) {
  await defer(ctx, flushAnnouncements(ctx));
  const cnt = await ctx.db.prepare('SELECT COUNT(*) AS c FROM users').first();
  if (!cnt.c) return { setup_needed: true };
  const user = await auth(ctx);
  const s = await getSettings(ctx);
  const out = { setup_needed: false, user: user || null, today: await today(ctx), title: s.title, support_note: s.support_note || '', bot: s.tg_bot_username || '', tz: s.timezone || 'Asia/Yekaterinburg' };
  if (user) {
    const [mine, all] = await ctx.db.batch([
      ctx.db.prepare('SELECT start_time, end_time, planned_hours, cut_hours FROM shifts WHERE user_id = ? AND date = ? ORDER BY start_time').bind(user.id, out.today),
      ctx.db.prepare('SELECT id, tg_id FROM users WHERE active = 1 AND tg_id IS NOT NULL'),
    ]);
    out.my_today = mine.results;
    out.ava = await avaMap(ctx, all.results);
    out.rate = Number(s.rate) || 0;
    out.m = { open: s.m_open || '10:00', close: s.m_close || '22:00', cap: Number(s.m_cap) || 2 };
    // кто сегодня на смене — для экрана приветствия (подряд идущие смены одного человека склеиваются)
    const { results: tod } = await ctx.db.prepare(
      `SELECT s.dept, s.user_id, s.start_time, s.end_time, s.planned_hours, u.name, u.color FROM shifts s JOIN users u ON u.id = s.user_id
       WHERE s.date = ? ORDER BY s.dept, s.start_time, s.user_id`
    ).bind(out.today).all();
    const staff = { vata: [], machines: [] };
    for (const x of tod) {
      const list = staff[x.dept === 'machines' ? 'machines' : 'vata'];
      const prev = list.find((p) => p.user_id === x.user_id && p.end === x.start_time);
      if (prev) { prev.end = x.end_time; prev.hours += x.planned_hours; continue; }
      list.push({ user_id: x.user_id, name: x.name, color: x.color, start: x.start_time, end: x.end_time, hours: x.planned_hours });
    }
    out.today_staff = staff;
  }
  return out;
}

function cleanName(v) {
  const n = String(v ?? '').trim().replace(/\s+/g, ' ');
  if (n.length < 1 || n.length > 40) fail(400, 'Имя должно быть от 1 до 40 символов');
  return n;
}
function cleanLogin(v) {
  const l = String(v ?? '').trim().toLowerCase();
  if (!/^[a-z0-9_.\-а-яё]{3,32}$/i.test(l)) fail(400, 'Логин: 3–32 символа, буквы, цифры, точка, дефис или _');
  return l;
}
function cleanPassword(v) {
  const p = String(v ?? '');
  if (p.length < 4 || p.length > 100) fail(400, 'Пароль должен быть не короче 4 символов');
  return p;
}

async function setup(ctx) {
  const cnt = await ctx.db.prepare('SELECT COUNT(*) AS c FROM users').first();
  if (cnt.c) fail(400, 'Система уже настроена');
  const name = cleanName(ctx.body.name);
  const login = cleanLogin(ctx.body.login);
  const { hash, salt } = await hashPassword(cleanPassword(ctx.body.password));
  // INSERT ... WHERE NOT EXISTS — чтобы два одновременных запроса не создали двух «первых» админов
  const row = await ctx.db.prepare(
    `INSERT INTO users (name, login, pass_hash, salt, role, color)
     SELECT ?,?,?,?, 'admin', ? WHERE NOT EXISTS (SELECT 1 FROM users) RETURNING id`
  ).bind(name, login, hash, salt, PALETTE[0]).first();
  if (!row) fail(400, 'Система уже настроена');
  const { token, cookie } = await createSession(ctx, row.id);
  return json({ ok: true, token }, 200, { 'set-cookie': cookie });
}

async function login(ctx) {
  const lg = String(ctx.body.login ?? '').trim().toLowerCase();
  const pw = String(ctx.body.password ?? '');
  if (!lg || !pw) fail(400, 'Введите логин и пароль');
  const now = Date.now();
  const lf = await ctx.db.prepare('SELECT * FROM login_fails WHERE login = ?').bind(lg).first();
  if (lf && lf.fails >= 5 && lf.until > now) {
    fail(429, `Слишком много попыток. Попробуйте через ${Math.ceil((lf.until - now) / 60000)} мин.`);
  }
  const u = await ctx.db.prepare('SELECT * FROM users WHERE login = ? AND active = 1').bind(lg).first();
  let ok = false;
  if (u) { const { hash } = await hashPassword(pw, u.salt); ok = safeEqual(hash, u.pass_hash); }
  if (!ok) {
    const fails = lf && lf.until > now ? lf.fails + 1 : 1;
    await ctx.db.prepare('INSERT OR REPLACE INTO login_fails (login, fails, until) VALUES (?,?,?)')
      .bind(lg, fails, now + 5 * 60000).run();
    fail(401, 'Неверный логин или пароль');
  }
  await ctx.db.prepare('DELETE FROM login_fails WHERE login = ?').bind(lg).run();
  const { token, cookie } = await createSession(ctx, u.id);
  return json({ ok: true, token }, 200, { 'set-cookie': cookie });
}

async function logout(ctx) {
  if (ctx.tokenHash) await ctx.db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(ctx.tokenHash).run();
  return json({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
}

// ---------- данные календаря ----------
async function monthData(ctx) {
  const ym = ctx.q.ym;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym || '')) fail(400, 'Месяц указан неверно');
  const from = ym + '-01', to = ym + '-31';
  const s = await getSettings(ctx);
  const [slots, shifts, users] = await ctx.db.batch([
    ctx.db.prepare('SELECT id, start_time, end_time, sort, active FROM slot_types ORDER BY sort, start_time'),
    ctx.db.prepare(
      `SELECT s.id, s.date, s.slot_type_id, s.user_id, s.status, s.planned_hours, s.actual_hours,
              s.start_time, s.end_time, s.cut_hours, s.cut_reason, u.name AS user_name,
              (SELECT name FROM users c WHERE c.id = s.cut_by) AS cut_by_name
       FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.dept = 'vata' AND s.date BETWEEN ? AND ?`
    ).bind(from, to),
    ctx.db.prepare(
      `SELECT id, name, color, role, active, tg_id, perms, dept FROM users
       WHERE active = 1 OR id IN (SELECT user_id FROM shifts WHERE dept = 'vata' AND date BETWEEN ? AND ?) ORDER BY name`
    ).bind(from, to),
  ]);
  const oid = await ownerTgId(ctx);
  const inMonth = new Set(shifts.results.map((x) => x.user_id));
  users.results = users.results.filter((u) => inMonth.has(u.id) || (u.active && deptsOf(u, oid).includes('vata')));
  return {
    ym,
    today: await today(ctx),
    version: Number(s.version),
    lock_past: s.lock_past === '1',
    slots: slots.results.map((x) => ({ ...x, hours: slotHours(x) })),
    // за что урезали часы — видит сам сотрудник и те, кто управляет часами; коллегам не показываем
    shifts: shifts.results.map((x) => (x.cut_hours && x.user_id !== ctx.user.id && !can(ctx, 'see_hours_all') && !can(ctx, 'cut') && !can(ctx, 'shifts')
      ? { ...x, cut_reason: null, cut_by_name: null } : x)),
    users: users.results.map(({ tg_id, perms, ...u }) => u),
    ava: await avaMap(ctx, users.results),
    rate: Number(s.rate) || 0,
    dept: 'vata',
  };
}

async function version(ctx) {
  const r = await ctx.db.prepare("SELECT value FROM settings WHERE key = 'version'").first();
  return { v: Number(r.value) };
}

// ---------- сотрудник: занять / отменить ----------
async function book(ctx) {
  need(ctx, 'book', 'Вам не разрешено забирать смены — их назначает руководитель');
  if (!ctx.user.depts.includes('vata')) fail(403, 'Вы работаете на Машинках — смены Ваты вам недоступны');
  const { date } = ctx.body;
  checkDate(date);
  const t = await today(ctx);
  const past = date < t;
  if (past && !can(ctx, 'past')) fail(400, 'Этот день уже прошёл — занять смену нельзя');
  const slot = await getSlot(ctx, ctx.body.slot_type_id);
  if (!slot || !slot.active) fail(400, 'Такого временного слота нет');

  // Ключевой момент: UNIQUE(date, slot_type_id) в базе. Даже если двое нажали одновременно,
  // база примет только одну запись, вторая получит «ничего не вставлено».
  const row = await ctx.db.prepare(
    `INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time)
     VALUES (?,?,?,'booked',?,?,?)
     ON CONFLICT(date, slot_type_id) DO NOTHING RETURNING id`
  ).bind(date, slot.id, ctx.user.id, slotHours(slot), slot.start_time, slot.end_time).first();

  if (!row) {
    const holder = await ctx.db.prepare(
      'SELECT s.user_id, u.name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? AND s.slot_type_id = ?'
    ).bind(date, slot.id).first();
    if (holder && holder.user_id === ctx.user.id) return { ok: true, already: true };
    fail(409, holder ? `Этот слот только что занял(а) ${holder.name}` : 'Слот занят, обновите страницу');
  }
  await logAndBump(ctx, [[past ? 'book_past' : 'book', date, slotLabel(slot), ctx.user.id, past ? 'задним числом' : null]]);
  if (past) {
    await defer(ctx, announce(ctx, `🕘 <b>Смена задним числом</b>\n\n${hE(ctx.user.name)} записал(а) себе смену\n${fDay(date)} · <b>${slotLabel(slot)}</b> · ${hh(slotHours(slot))}`,
      { title: 'Смена задним числом', body: `${ctx.user.name} — ${fDay(date)}, ${slotLabel(slot)}`, tag: `past-${date}-${slot.id}`, url: pushLink(date) }, 'vata'));
    return { ok: true, id: row.id };
  }
  await defer(ctx, pushTo(ctx, 'taken', { title: 'Вата: смену взяли', body: `${ctx.user.name} — ${fDay(date)}, ${slotLabel(slot)}`, tag: `taken-${date}-${ctx.user.id}`, url: pushLink(date) }, { except: ctx.user.id, dept: 'vata' }));
  return { ok: true, id: row.id };
}

async function cancel(ctx) {
  need(ctx, 'cancel', 'Отменить смену может только руководитель — напишите ему');
  const id = toInt(ctx.body.shift_id);
  if (id === null) fail(400, 'Не указана смена');
  const t = await today(ctx);
  const minDate = can(ctx, 'past') ? '0000-00-00' : t;
  const row = await ctx.db.prepare(
    `DELETE FROM shifts WHERE id = ? AND user_id = ? AND status = 'booked' AND date >= ?
     RETURNING date, start_time, end_time, slot_type_id, dept`
  ).bind(id, ctx.user.id, minDate).first();
  if (!row) {
    const s = await ctx.db.prepare('SELECT * FROM shifts WHERE id = ?').bind(id).first();
    if (!s) return { ok: true, already: true };
    if (s.user_id !== ctx.user.id) fail(403, 'Это не ваша смена');
    if (s.status === 'closed') fail(400, 'Смена уже закрыта руководителем — отменить её нельзя');
    fail(400, 'Прошедшую смену отменить нельзя');
  }
  await logAndBump(ctx, [['cancel', row.date, `${row.start_time}–${row.end_time}`, ctx.user.id, null]]);
  const lbl = `${row.start_time}–${row.end_time}`;
  if (row.date < t) {
    await defer(ctx, announce(ctx, `🕘 <b>Смена убрана задним числом</b>\n\n${hE(ctx.user.name)} убрал(а) свою смену\n${fDay(row.date)} · <b>${lbl}</b>`,
      { title: 'Смена убрана задним числом', body: `${ctx.user.name} — ${fDay(row.date)}, ${lbl}`, tag: `past-${row.date}-${row.slot_type_id}`, url: pushLink(row.date, null, row.dept) }, row.dept));
  } else {
    await defer(ctx, (async () => {
      // руководителям — важное: человек отказался от смены
      await pushTo(ctx, 'admin', { title: `${DEPTS[row.dept] || 'Вата'}: отмена смены`, body: `${ctx.user.name} отменил(а) ${fDay(row.date)}, ${lbl}`, tag: `cancel-${row.date}-${row.slot_type_id}`, url: pushLink(row.date, row.slot_type_id > 0 ? row.slot_type_id : null, row.dept) }, { except: ctx.user.id, needPerm: 'shifts' });
      await notifyFreed(ctx, row.date, row.start_time, row.end_time, row.slot_type_id, ctx.user.id, row.dept);
    })());
  }
  return { ok: true };
}

// ---------- статистика ----------
function rangeFromQuery(q) {
  const { from, to } = q;
  checkDate(from, 'Начало периода');
  checkDate(to, 'Конец периода');
  if (from > to) fail(400, 'Начало периода позже конца');
  return { from, to };
}

async function stats(ctx) {
  const { from, to } = rangeFromQuery(ctx.q);
  const isAdmin = can(ctx, 'see_hours_all');
  const onlyUser = isAdmin ? toInt(ctx.q.user_id) : ctx.user.id;
  const userFilter = onlyUser ? ' AND u.id = ' + onlyUser : '';
  const [main, days] = await ctx.db.batch([
    ctx.db.prepare(
      `SELECT u.id, u.name, u.color, u.active,
         COUNT(s.id) AS shifts,
         COALESCE(SUM(s.planned_hours - COALESCE(s.cut_hours, 0)), 0) AS planned_hours,
         COALESCE(SUM(CASE WHEN s.status = 'closed' THEN COALESCE(s.actual_hours, s.planned_hours) - COALESCE(s.cut_hours, 0) END), 0) AS actual_hours,
         COALESCE(SUM(s.cut_hours), 0) AS cut_hours,
         COALESCE(SUM(CASE WHEN s.status = 'closed' THEN 1 ELSE 0 END), 0) AS closed_shifts
       FROM users u LEFT JOIN shifts s ON s.user_id = u.id AND s.date BETWEEN ? AND ?
       WHERE (u.active = 1 OR s.id IS NOT NULL) ${userFilter}
       GROUP BY u.id ORDER BY u.name`
    ).bind(from, to),
    ctx.db.prepare(
      `SELECT user_id,
         SUM(CASE WHEN h >= 12 THEN 1 ELSE 0 END) AS full_days,
         SUM(CASE WHEN h < 12 THEN 1 ELSE 0 END) AS single_shifts
       FROM (SELECT user_id, date, SUM(planned_hours) AS h FROM shifts WHERE date BETWEEN ? AND ? GROUP BY user_id, date)
       GROUP BY user_id`
    ).bind(from, to),
  ]);
  const dm = {};
  for (const d of days.results) dm[d.user_id] = d;
  const rows = main.results.map((r) => ({
    ...r,
    full_days: dm[r.id]?.full_days || 0,
    single_shifts: dm[r.id]?.single_shifts || 0,
  }));
  const total = rows.reduce((a, r) => ({
    shifts: a.shifts + r.shifts, planned_hours: a.planned_hours + r.planned_hours,
    actual_hours: a.actual_hours + r.actual_hours, full_days: a.full_days + r.full_days,
    single_shifts: a.single_shifts + r.single_shifts, cut_hours: a.cut_hours + r.cut_hours,
  }), { shifts: 0, planned_hours: 0, actual_hours: 0, full_days: 0, single_shifts: 0, cut_hours: 0 });
  return { from, to, rows, total, rate: Number((await getSettings(ctx)).rate) || 0 };
}

async function shiftsList(ctx) {
  const { from, to } = rangeFromQuery(ctx.q);
  const isAdmin = can(ctx, 'see_hours_all');
  const uid = isAdmin ? toInt(ctx.q.user_id) : ctx.user.id;
  let sql = `SELECT s.id, s.date, s.slot_type_id, s.user_id, s.status, s.planned_hours, s.actual_hours,
               s.start_time, s.end_time, s.cut_hours, s.cut_reason, s.dept, u.name AS user_name, u.color AS user_color, u.active AS user_active
             FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date BETWEEN ? AND ?`;
  const binds = [from, to];
  if (uid) { sql += ' AND s.user_id = ?'; binds.push(uid); }
  sql += ' ORDER BY s.date, s.start_time LIMIT 2000';
  const { results } = await ctx.db.prepare(sql).bind(...binds).all();
  return { shifts: results, today: await today(ctx), rate: Number((await getSettings(ctx)).rate) || 0 };
}

async function myHistory(ctx) {
  const { results } = await ctx.db.prepare(
    `SELECT h.*, a.name AS actor_name, u.name AS user_name FROM history h
     LEFT JOIN users a ON a.id = h.actor_id LEFT JOIN users u ON u.id = h.user_id
     WHERE h.user_id = ? OR h.actor_id = ? ORDER BY h.id DESC LIMIT 100`
  ).bind(ctx.user.id, ctx.user.id).all();
  return { items: results };
}

// ---------- руководитель: смены ----------
async function adminAssign(ctx) {
  const { date } = ctx.body;
  checkDate(date);
  await assertAdminCanEdit(ctx, date);
  const slot = await getSlot(ctx, ctx.body.slot_type_id);
  if (!slot) fail(400, 'Такого временного слота нет');
  const uid = toInt(ctx.body.user_id);
  const u = uid !== null && await ctx.db.prepare('SELECT id, name, role, perms, tg_id, dept FROM users WHERE id = ? AND active = 1').bind(uid).first();
  if (!u) fail(400, 'Сотрудник не найден');
  if (!deptsOf(u, await ownerTgId(ctx)).includes('vata')) fail(400, `${u.name} работает на Машинках. Поменяйте отдел в «Команде», если нужно.`);
  const prev = await ctx.db.prepare(
    'SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? AND s.slot_type_id = ?'
  ).bind(date, slot.id).first();
  if (prev && prev.user_id === u.id) return { ok: true, already: true };

  const row = await ctx.db.prepare(
    `INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time)
     VALUES (?,?,?,'booked',?,?,?)
     ON CONFLICT(date, slot_type_id) DO UPDATE SET user_id = excluded.user_id, updated_at = datetime('now')
       WHERE shifts.status = 'booked'
     RETURNING id`
  ).bind(date, slot.id, u.id, slotHours(slot), slot.start_time, slot.end_time).first();
  if (!row) fail(400, 'Смена закрыта. Сначала откройте её заново, потом переназначайте.');
  const label = slotLabel(slot);
  const entries = [['admin_assign', date, label, u.id, prev ? `вместо: ${prev.user_name}` : null]];
  if (prev) entries.push(['admin_unassign', date, label, prev.user_id, `назначен(а): ${u.name}`]);
  await logAndBump(ctx, entries);
  await defer(ctx, (async () => {
    await announce(ctx, `🗓 <b>${prev ? 'Смену передали' : 'Назначена смена'}</b>\n\n${fDay(date)} · <b>${label}</b> · ${hh(slotHours(slot))}\n${prev ? `${hE(prev.user_name)} → <b>${hE(u.name)}</b>` : `Работает: <b>${hE(u.name)}</b>`}${date < (await today(ctx)) ? '\n<i>задним числом</i>' : ''}`,
      { title: prev ? 'Смену передали' : 'Назначена смена', body: `${fDay(date)}, ${label}: ${prev ? prev.user_name + ' → ' : ''}${u.name} · ${ctx.user.name}`, tag: `adm-${date}-${slot.id}`, url: pushLink(date) }, 'vata');
    await notifyUser(ctx, u.id, `🗓 <b>Вас назначили на смену</b>\n\n${fDay(date)}\n<b>${label}</b> · ${hh(slotHours(slot))}\n\nНазначил(а): ${hE(ctx.user.name)}`, [[{ text: '📅 Мои смены', callback_data: 'my' }]],
      { title: 'Вас назначили на смену', body: `${fDay(date)}, ${label} · назначил(а) ${ctx.user.name}`, tag: `mine-${date}-${slot.id}`, url: pushLink(date) });
    if (prev) await notifyUser(ctx, prev.user_id, `❌ <b>Вас сняли со смены</b>\n\n${fDay(date)}\n<b>${label}</b>\nСмену передали: ${hE(u.name)}`, [[{ text: '🆓 Свободные смены', callback_data: 'free' }]],
      { title: 'Вас сняли со смены', body: `${fDay(date)}, ${label} · смену передали: ${u.name}`, tag: `mine-${date}-${slot.id}`, url: pushLink(date) });
  })());
  return { ok: true, id: row.id };
}

async function adminMove(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  const { date } = ctx.body;
  checkDate(date);
  if (sh.dept === 'machines') fail(400, 'Смену Машинок меняйте через «Изменить время»');
  if (sh.status !== 'booked') fail(400, 'Закрытую смену переносить нельзя — сначала откройте её');
  await assertAdminCanEdit(ctx, sh.date);
  await assertAdminCanEdit(ctx, date);
  const slot = await getSlot(ctx, ctx.body.slot_type_id);
  if (!slot || !slot.active) fail(400, 'Такого временного слота нет');
  if (sh.date === date && sh.slot_type_id === slot.id) return { ok: true, already: true };
  try {
    const r = await ctx.db.prepare(
      `UPDATE shifts SET date = ?, slot_type_id = ?, planned_hours = ?, start_time = ?, end_time = ?, updated_at = datetime('now')
       WHERE id = ? AND status = 'booked'`
    ).bind(date, slot.id, slotHours(slot), slot.start_time, slot.end_time, sh.id).run();
    if (!r.meta.changes) fail(409, 'Смену уже изменили, обновите страницу');
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if (String(e.message).includes('UNIQUE')) fail(409, 'Целевой слот уже занят — сначала освободите его');
    throw e;
  }
  await logAndBump(ctx, [['admin_move', date, slotLabel(slot), sh.user_id, `было: ${sh.date} ${sh.start_time}–${sh.end_time}`]]);
  await defer(ctx, (async () => {
    await announce(ctx, `🔁 <b>Смену перенесли</b>\n\n<b>${hE(sh.user_name)}</b>\nБыло: ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time}\nСтало: <b>${fDay(date)}, ${slotLabel(slot)}</b>`,
      { title: 'Смену перенесли', body: `${sh.user_name}: ${fShort(sh.date)} ${sh.start_time}–${sh.end_time} → ${fShort(date)} ${slotLabel(slot)} · ${ctx.user.name}`, tag: `adm-mv-${sh.id}`, url: pushLink(date) }, 'vata');
    await notifyUser(ctx, sh.user_id, `🔁 <b>Смену перенесли</b>\n\nБыло: ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time}\nСтало: <b>${fDay(date)}, ${slotLabel(slot)}</b>\n\nПеренёс(ла): ${hE(ctx.user.name)}`, [[{ text: '📅 Мои смены', callback_data: 'my' }]],
      { title: 'Смену перенесли', body: `Теперь: ${fDay(date)}, ${slotLabel(slot)} (было ${fShort(sh.date)}, ${sh.start_time}–${sh.end_time})`, tag: `mine-${sh.id}`, url: pushLink(date) });
    await notifyFreed(ctx, sh.date, sh.start_time, sh.end_time, sh.slot_type_id, sh.user_id, sh.dept);
  })());
  return { ok: true };
}

async function adminRemove(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  if (sh.status === 'closed') fail(400, 'Смена закрыта. Сначала откройте её заново.');
  await assertAdminCanEdit(ctx, sh.date);
  const r = await ctx.db.prepare("DELETE FROM shifts WHERE id = ? AND status = 'booked'").bind(sh.id).run();
  if (!r.meta.changes) fail(409, 'Смену уже изменили, обновите страницу');
  await logAndBump(ctx, [['admin_remove', sh.date, `${sh.start_time}–${sh.end_time}`, sh.user_id, null]]);
  await defer(ctx, (async () => {
    await announce(ctx, `❌ <b>${DEPTS[sh.dept] || 'Вата'}: смену сняли</b>\n\n${fDay(sh.date)} · <b>${sh.start_time}–${sh.end_time}</b>\nСнят(а): <b>${hE(sh.user_name)}</b>`,
      { title: `${DEPTS[sh.dept] || 'Вата'}: смену сняли`, body: `${sh.user_name} — ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time} · ${ctx.user.name}`, tag: `adm-rm-${sh.id}`, url: pushLink(sh.date, null, sh.dept) }, sh.dept);
    await notifyUser(ctx, sh.user_id, `❌ <b>Вас сняли со смены</b>\n\n${fDay(sh.date)}\n<b>${sh.start_time}–${sh.end_time}</b>\n\nСнял(а): ${hE(ctx.user.name)}`, [],
      { title: 'Вас сняли со смены', body: `${fDay(sh.date)}, ${sh.start_time}–${sh.end_time} · снял(а) ${ctx.user.name}`, tag: `mine-${sh.id}`, url: pushLink(sh.date, null, sh.dept) });
    await notifyFreed(ctx, sh.date, sh.start_time, sh.end_time, sh.slot_type_id, sh.user_id, sh.dept);
  })());
  return { ok: true };
}

function cleanHours(v, max) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > Math.max(24, max)) fail(400, 'Часы указаны неверно (от 0 до 24)');
  return Math.round(n * 100) / 100;
}

async function adminClose(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  if (sh.date > (await today(ctx))) fail(400, 'Нельзя закрыть смену, которая ещё не наступила');
  const hours = cleanHours(ctx.body.actual_hours, sh.planned_hours);
  const actual = hours === null ? sh.planned_hours : hours;
  await ctx.db.prepare(
    "UPDATE shifts SET status = 'closed', actual_hours = ?, updated_at = datetime('now') WHERE id = ?"
  ).bind(actual, sh.id).run();
  const what = sh.status === 'closed' ? 'admin_hours' : 'admin_close';
  await logAndBump(ctx, [[what, sh.date, `${sh.start_time}–${sh.end_time}`, sh.user_id, `факт: ${actual} ч`]]);
  const before = sh.status === 'closed' ? (sh.actual_hours ?? sh.planned_hours) : sh.planned_hours;
  if (actual !== before) await defer(ctx, announce(ctx, `⏱ <b>Изменены часы</b>\n\n<b>${hE(sh.user_name)}</b> — ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time}\n${hh(before)} → <b>${hh(actual)}</b>`,
    { title: 'Изменены часы', body: `${sh.user_name} — ${fShort(sh.date)}: ${hh(before)} → ${hh(actual)} · ${ctx.user.name}`, tag: `adm-h-${sh.id}`, url: pushLink(sh.date) }, sh.dept));
  return { ok: true, actual_hours: actual };
}

// ============================================================
//  МАШИНКИ: рабочий день (по умолчанию 10:00–22:00), каждый сам выбирает, со скольки и сколько часов.
//  В один и тот же час — не больше m_cap человек (по умолчанию 2). Шаг — целый час.
//  Смены лежат в той же таблице shifts с dept = 'machines', поэтому часы, профиль, калькулятор и урезание работают так же.
// ============================================================
async function mConf(ctx) { const s = await getSettings(ctx); return { open: s.m_open || '10:00', close: s.m_close || '22:00', cap: Math.max(1, Number(s.m_cap) || 2) }; }
const needM = (ctx) => { if (!ctx.user.depts.includes('machines')) fail(403, 'Вы работаете на Вате — график Машинок вам недоступен'); };
function mTimes(conf, start, end) {
  if (!validTime(start) || !validTime(end) || !start.endsWith(':00') || !end.endsWith(':00')) fail(400, 'Время выбирается целыми часами, например 12:00–17:00');
  if (start < conf.open || end > conf.close) fail(400, `Машинки работают с ${conf.open} до ${conf.close}`);
  if (end <= start) fail(400, 'Конец должен быть позже начала');
  return { start, end, hours: (toMin(end) - toMin(start)) / 60, label: `${start}–${end}` };
}
// Условие «есть место»: человек не пересекается сам с собой, и ни в одну минуту выбранного времени не будет больше cap человек.
// Проверка и запись — одна команда базе, поэтому двое одновременно не «пролезут» третьим.
const M_FREE = `NOT EXISTS (SELECT 1 FROM shifts WHERE dept = 'machines' AND date = ? AND user_id = ? AND start_time < ? AND end_time > ? AND id != ?)
  AND NOT EXISTS (SELECT 1 FROM (SELECT ? AS p UNION SELECT start_time FROM shifts WHERE dept = 'machines' AND date = ? AND start_time > ? AND start_time < ? AND id != ?) pts
    WHERE (SELECT COUNT(*) FROM shifts x WHERE x.dept = 'machines' AND x.date = ? AND x.start_time <= pts.p AND x.end_time > pts.p AND x.id != ?) >= ?)`;
const mFreeBinds = (date, uid, t, cap, ex) => [date, uid, t.end, t.start, ex, t.start, date, t.start, t.end, ex, date, ex, cap];
async function mWhy(ctx, date, uid, t, cap, ex) {
  const { results } = await ctx.db.prepare(
    `SELECT s.user_id, s.start_time, s.end_time, u.name FROM shifts s JOIN users u ON u.id = s.user_id
     WHERE s.dept = 'machines' AND s.date = ? AND s.start_time < ? AND s.end_time > ? AND s.id != ?`
  ).bind(date, t.end, t.start, ex).all();
  const own = results.find((x) => x.user_id === uid);
  if (own) fail(409, `${uid === ctx.user.id ? 'У вас' : 'У этого человека'} уже есть смена ${own.start_time}–${own.end_time} в это время`);
  for (let m = toMin(t.start); m < toMin(t.end); m += 60) {
    const hm = String(m / 60).padStart(2, '0') + ':00';
    const at = results.filter((x) => x.start_time <= hm && x.end_time > hm);
    if (at.length >= cap) fail(409, `В ${hm} уже ${at.length === 1 ? 'работает' : 'работают'} ${at.map((x) => x.name).join(' и ')} — свободных мест нет. Обновите график.`);
  }
  fail(409, 'Это время только что заняли. Обновите график.');
}
async function mInsert(ctx, date, uid, t) {
  const conf = await mConf(ctx);
  const row = await ctx.db.prepare(
    `INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time, dept)
     SELECT ?, -(SELECT COALESCE(MAX(id), 0) + 1 FROM shifts), ?, 'booked', ?, ?, ?, 'machines' WHERE ${M_FREE} RETURNING id`
  ).bind(date, uid, t.hours, t.start, t.end, ...mFreeBinds(date, uid, t, conf.cap, 0)).first();
  if (!row) await mWhy(ctx, date, uid, t, conf.cap, 0);
  return row.id;
}
async function mUserOk(ctx, uid) {
  const u = uid !== null && await ctx.db.prepare('SELECT id, name, role, perms, tg_id, dept FROM users WHERE id = ? AND active = 1').bind(uid).first();
  if (!u) fail(400, 'Сотрудник не найден');
  if (!deptsOf(u, await ownerTgId(ctx)).includes('machines')) fail(400, `${u.name} работает на Вате. Поменяйте отдел в «Команде», если нужно.`);
  return u;
}

async function mMonth(ctx) {
  needM(ctx);
  const ym = ctx.q.ym;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym || '')) fail(400, 'Месяц указан неверно');
  const from = ym + '-01', to = ym + '-31';
  const s = await getSettings(ctx);
  const [shifts, users] = await ctx.db.batch([
    ctx.db.prepare(
      `SELECT s.id, s.date, s.user_id, s.status, s.planned_hours, s.actual_hours, s.start_time, s.end_time, s.cut_hours, s.cut_reason,
              u.name AS user_name, (SELECT name FROM users c WHERE c.id = s.cut_by) AS cut_by_name
       FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.dept = 'machines' AND s.date BETWEEN ? AND ? ORDER BY s.date, s.start_time, s.id`
    ).bind(from, to),
    ctx.db.prepare(
      `SELECT id, name, color, role, active, tg_id, perms, dept FROM users
       WHERE active = 1 OR id IN (SELECT user_id FROM shifts WHERE dept = 'machines' AND date BETWEEN ? AND ?) ORDER BY name`
    ).bind(from, to),
  ]);
  const oid = await ownerTgId(ctx);
  const inMonth = new Set(shifts.results.map((x) => x.user_id));
  const people = users.results.filter((u) => inMonth.has(u.id) || (u.active && deptsOf(u, oid).includes('machines')));
  const see = can(ctx, 'see_hours_all') || can(ctx, 'cut') || can(ctx, 'shifts');
  return {
    ym, dept: 'machines', today: await today(ctx), version: Number(s.version), lock_past: s.lock_past === '1',
    conf: await mConf(ctx), rate: Number(s.rate) || 0,
    shifts: shifts.results.map((x) => (x.cut_hours && x.user_id !== ctx.user.id && !see ? { ...x, cut_reason: null, cut_by_name: null } : x)),
    users: people.map(({ tg_id, perms, ...u }) => u),
    ava: await avaMap(ctx, people),
  };
}

async function mBook(ctx) {
  need(ctx, 'book', 'Вам не разрешено выбирать время самому — его назначает руководитель');
  needM(ctx);
  const { date } = ctx.body;
  checkDate(date);
  const past = date < (await today(ctx));
  if (past && !can(ctx, 'past')) fail(400, 'Этот день уже прошёл');
  const t = mTimes(await mConf(ctx), ctx.body.start, ctx.body.end);
  const id = await mInsert(ctx, date, ctx.user.id, t);
  await logAndBump(ctx, [[past ? 'book_past' : 'book', date, t.label, ctx.user.id, past ? 'Машинки, задним числом' : 'Машинки']]);
  if (past) {
    await defer(ctx, announce(ctx, `🕘 <b>Машинки: смена задним числом</b>\n\n${hE(ctx.user.name)} записал(а) себе\n${fDay(date)} · <b>${t.label}</b> · ${hh(t.hours)}`,
      { title: 'Машинки: смена задним числом', body: `${ctx.user.name} — ${fDay(date)}, ${t.label}`, tag: `past-m-${id}`, url: pushLink(date, null, 'machines') }, 'machines'));
  } else {
    await defer(ctx, pushTo(ctx, 'taken', { title: 'Машинки: время заняли', body: `${ctx.user.name} — ${fDay(date)}, ${t.label} · ${hh(t.hours)}`, tag: `taken-m-${date}-${ctx.user.id}`, url: pushLink(date, null, 'machines') }, { except: ctx.user.id, dept: 'machines' }));
  }
  return { ok: true, id, hours: t.hours };
}

async function mAssign(ctx) {
  const { date } = ctx.body;
  checkDate(date);
  await assertAdminCanEdit(ctx, date);
  const u = await mUserOk(ctx, toInt(ctx.body.user_id));
  const t = mTimes(await mConf(ctx), ctx.body.start, ctx.body.end);
  const id = await mInsert(ctx, date, u.id, t);
  await logAndBump(ctx, [['admin_assign', date, t.label, u.id, 'Машинки']]);
  await defer(ctx, (async () => {
    await announce(ctx, `🗓 <b>Машинки: назначена смена</b>\n\n${fDay(date)} · <b>${t.label}</b> · ${hh(t.hours)}\nРаботает: <b>${hE(u.name)}</b>${date < (await today(ctx)) ? '\n<i>задним числом</i>' : ''}`,
      { title: 'Машинки: назначена смена', body: `${fDay(date)}, ${t.label}: ${u.name} · ${ctx.user.name}`, tag: `adm-m-${id}`, url: pushLink(date, null, 'machines') }, 'machines');
    if (u.id !== ctx.user.id) await notifyUser(ctx, u.id, `🗓 <b>Вас назначили на Машинки</b>\n\n${fDay(date)}\n<b>${t.label}</b> · ${hh(t.hours)}\n\nНазначил(а): ${hE(ctx.user.name)}`, [[{ text: '📅 Мои смены', callback_data: 'my' }]],
      { title: 'Вас назначили на Машинки', body: `${fDay(date)}, ${t.label} · назначил(а) ${ctx.user.name}`, tag: `mine-m-${id}`, url: pushLink(date, null, 'machines') });
  })());
  return { ok: true, id };
}

// Изменить время и/или человека у смены Машинок
async function mUpdate(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  if (sh.dept !== 'machines') fail(400, 'Это смена Ваты');
  if (sh.status !== 'booked') fail(400, 'Смена закрыта. Сначала откройте её заново.');
  await assertAdminCanEdit(ctx, sh.date);
  const t = mTimes(await mConf(ctx), ctx.body.start ?? sh.start_time, ctx.body.end ?? sh.end_time);
  const u = ctx.body.user_id === undefined ? { id: sh.user_id, name: sh.user_name } : await mUserOk(ctx, toInt(ctx.body.user_id));
  if (u.id === sh.user_id && t.start === sh.start_time && t.end === sh.end_time) return { ok: true, already: true };
  const conf = await mConf(ctx);
  const r = await ctx.db.prepare(
    `UPDATE shifts SET start_time = ?, end_time = ?, planned_hours = ?, user_id = ?, updated_at = datetime('now') WHERE id = ? AND status = 'booked' AND ${M_FREE}`
  ).bind(t.start, t.end, t.hours, u.id, sh.id, ...mFreeBinds(sh.date, u.id, t, conf.cap, sh.id)).run();
  if (!r.meta.changes) await mWhy(ctx, sh.date, u.id, t, conf.cap, sh.id);
  const was = `${sh.start_time}–${sh.end_time}`;
  const entries = [['admin_move', sh.date, t.label, u.id, `Машинки, было: ${sh.user_name} ${was}`]];
  await logAndBump(ctx, entries);
  await defer(ctx, (async () => {
    const who = u.id !== sh.user_id ? `${hE(sh.user_name)} → <b>${hE(u.name)}</b>` : `<b>${hE(u.name)}</b>`;
    await announce(ctx, `🔁 <b>Машинки: смена изменена</b>\n\n${fDay(sh.date)}\n${who}\nБыло: ${was}\nСтало: <b>${t.label}</b> · ${hh(t.hours)}`,
      { title: 'Машинки: смена изменена', body: `${fShort(sh.date)}: ${sh.user_name} ${was} → ${u.name} ${t.label} · ${ctx.user.name}`, tag: `adm-m-${sh.id}`, url: pushLink(sh.date, null, 'machines') }, 'machines');
    if (u.id !== ctx.user.id) await notifyUser(ctx, u.id, `🔁 <b>Смена на Машинках изменена</b>\n\n${fDay(sh.date)}\nТеперь: <b>${t.label}</b> · ${hh(t.hours)}`, [],
      { title: 'Смена на Машинках изменена', body: `${fDay(sh.date)}: теперь ${t.label}`, tag: `mine-m-${sh.id}`, url: pushLink(sh.date, null, 'machines') });
    if (u.id !== sh.user_id && sh.user_id !== ctx.user.id) await notifyUser(ctx, sh.user_id, `❌ <b>Вас сняли со смены на Машинках</b>\n\n${fDay(sh.date)}\n<b>${was}</b>\nСмену передали: ${hE(u.name)}`, [],
      { title: 'Вас сняли со смены', body: `Машинки, ${fDay(sh.date)}, ${was} · смену передали: ${u.name}`, tag: `mine-m-${sh.id}-old`, url: pushLink(sh.date, null, 'machines') });
  })());
  return { ok: true };
}

// ----- скачивание файлов -----
// Приложение собирает Excel само и кладёт сюда на 15 минут. Получается обычная ссылка, которую можно
// открыть в Telegram (downloadFile), на iPhone (окно «Поделиться» → «Сохранить в Файлы») и в браузере.
async function exportUpload(ctx) {
  const f = ctx.files && ctx.files.file;
  if (!f) fail(400, 'Нет файла');
  if (f.size > 3 * 1024 * 1024) fail(400, 'Файл больше 3 МБ');
  const name = String(ctx.body.name || 'grafik.xlsx').replace(/[^\w.\-а-яА-ЯёЁ]/g, '_').slice(0, 80);
  if (!/\.xlsx$/i.test(name)) fail(400, 'Можно только Excel');
  const token = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const now = Date.now();
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM exports WHERE created < ?').bind(now - 15 * 60 * 1000),
    ctx.db.prepare('INSERT INTO exports (token, user_id, name, type, data, created) VALUES (?,?,?,?,?,?)')
      .bind(token, ctx.user.id, name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Uint8Array(await f.arrayBuffer()), now),
  ]);
  return { ok: true, token, url: `${ctx.url.origin}/x/${token}/${encodeURIComponent(name)}`, name };
}
// В Telegram, если скачать не получилось: бот присылает файл человеку в личные сообщения
async function exportSend(ctx) {
  const token = String(ctx.body.token || '');
  if (!/^[0-9a-f]{32}$/.test(token)) fail(400, 'Нет файла');
  const row = await ctx.db.prepare('SELECT * FROM exports WHERE token = ? AND user_id = ?').bind(token, ctx.user.id).first();
  if (!row) fail(404, 'Файл устарел — нажмите «Скачать» ещё раз');
  if (!ctx.user.tg_id) fail(400, 'Привяжите Telegram в «Мои часы», чтобы бот присылал файлы');
  if (!(await tgToken(ctx))) fail(400, 'Бот не настроен');
  const fd = new FormData();
  fd.append('chat_id', String(ctx.user.tg_id));
  fd.append('document', new Blob([row.data], { type: row.type }), row.name);
  fd.append('caption', '📊 ' + row.name);
  const r = await tgCall(ctx, 'sendDocument', fd);
  if (!r.ok) fail(502, 'Telegram: ' + r.error + '. Откройте бота и нажмите «Старт».');
  return { ok: true };
}
async function exportGet(env, token) {
  const row = await env.DB.prepare('SELECT name, type, data, created FROM exports WHERE token = ?').bind(token).first();
  if (!row || row.created < Date.now() - 15 * 60 * 1000) return new Response('Ссылка устарела — скачайте файл ещё раз', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(row.data, { headers: {
    'content-type': row.type, 'cache-control': 'private, no-store',
    'content-disposition': `attachment; filename="grafik.xlsx"; filename*=UTF-8''${encodeURIComponent(row.name)}`,
  } });
}

// ----- урезать часы (опоздание, ушёл раньше…) с причиной -----
// Для склеенной смены 10–22 часы снимаются с начала дня: сначала с первой половины, потом со второй.
async function shiftCut(ctx) {
  const raw = Array.isArray(ctx.body.shift_ids) ? ctx.body.shift_ids : [ctx.body.shift_id];
  const ids = [...new Set(raw.map(toInt).filter((x) => x !== null))];
  if (!ids.length || ids.length > 6) fail(400, 'Не указана смена');
  const { results } = await ctx.db.prepare(
    `SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.id IN (${ids.map(() => '?').join(',')}) ORDER BY s.start_time`
  ).bind(...ids).all();
  if (results.length !== ids.length) fail(404, 'Смена не найдена — возможно, её уже изменили. Обновите страницу.');
  const sh0 = results[0];
  if (results.some((x) => x.user_id !== sh0.user_id || x.date !== sh0.date)) fail(400, 'Урезать можно смены одного человека за один день');
  if (sh0.date > (await today(ctx))) fail(400, 'Смена ещё не наступила — урезать часы можно в день смены или позже');
  const base = (x) => (x.status === 'closed' ? (x.actual_hours ?? x.planned_hours) : x.planned_hours);
  const total = results.reduce((a, x) => a + base(x), 0);
  const hours = cleanHours(ctx.body.hours, total) ?? 0;
  if (hours > total) fail(400, `Урезать можно не больше ${hh(total)}`);
  const reason = String(ctx.body.reason ?? '').trim().replace(/\s+/g, ' ').slice(0, 140);
  if (hours > 0 && reason.length < 2) fail(400, 'Напишите причину — её увидит сотрудник');
  const before = Math.round(results.reduce((a, x) => a + (x.cut_hours || 0), 0) * 100) / 100;
  const oldReason = (results.find((x) => x.cut_reason) || {}).cut_reason || '';
  if (!hours && !before) return { ok: true, already: true };
  if (hours === before && reason === oldReason) return { ok: true, already: true };
  let rest = hours;
  const stmts = results.map((x) => {
    const c = Math.min(rest, base(x)); rest = Math.round((rest - c) * 100) / 100;
    return ctx.db.prepare("UPDATE shifts SET cut_hours = ?, cut_reason = ?, cut_by = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(c > 0 ? c : null, c > 0 ? reason : null, c > 0 ? ctx.user.id : null, x.id);
  });
  const label = `${results[0].start_time}–${results[results.length - 1].end_time}`;
  stmts.push(historyStmt(ctx, hours ? 'cut' : 'cut_remove', sh0.date, label, sh0.user_id, hours ? `−${fmtN(hours)} ч: ${reason}` : `было −${fmtN(before)} ч`));
  stmts.push(bumpStmt(ctx));
  await ctx.db.batch(stmts);
  const left = Math.round((total - hours) * 100) / 100;
  await defer(ctx, (async () => {
    if (hours) {
      await announce(ctx, `✂️ <b>Урезаны часы</b>\n\n<b>${hE(sh0.user_name)}</b> — ${fDay(sh0.date)}, ${label}\n${hh(total)} → <b>${hh(left)}</b> (−${hh(hours)})\nПричина: ${hE(reason)}`,
        { title: 'Урезаны часы', body: `${sh0.user_name} — ${fShort(sh0.date)}: −${hh(hours)} · ${reason}`, tag: `cut-${sh0.date}-${sh0.user_id}`, url: pushLink(sh0.date) }, sh0.dept);
      if (sh0.user_id !== ctx.user.id) await notifyUser(ctx, sh0.user_id, `✂️ <b>Часы урезаны</b>\n\n${fDay(sh0.date)}, ${label}\nЗасчитано: <b>${hh(left)}</b> из ${hh(total)}\nПричина: ${hE(reason)}`, [],
        { title: 'Часы урезаны', body: `${fDay(sh0.date)}: засчитано ${hh(left)} из ${hh(total)} · ${reason}`, tag: `cut-${sh0.date}`, url: pushLink(sh0.date) });
    } else {
      await announce(ctx, `↩️ <b>Урезание отменено</b>\n\n<b>${hE(sh0.user_name)}</b> — ${fDay(sh0.date)}, ${label}\nСнова засчитано: <b>${hh(total)}</b>`, null, sh0.dept);
      if (sh0.user_id !== ctx.user.id) await notifyUser(ctx, sh0.user_id, `↩️ <b>Урезание часов отменено</b>\n\n${fDay(sh0.date)}, ${label}\nЗасчитано: <b>${hh(total)}</b>`, [],
        { title: 'Урезание отменено', body: `${fDay(sh0.date)}: засчитано ${hh(total)}`, tag: `cut-${sh0.date}`, url: pushLink(sh0.date) });
    }
  })());
  return { ok: true, cut: hours, hours: left };
}

// ----- аватарки из Telegram -----
// Ссылка подписана: /ava/<id>/<подпись>. Чужую аватарку по номеру не подобрать.
async function avaKey(ctx) {
  let s = await getSettings(ctx);
  if (!s.ava_key) {
    await ctx.db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('ava_key', ?)").bind(toHex(crypto.getRandomValues(new Uint8Array(16)))).run();
    ctx._settings = null; s = await getSettings(ctx);
  }
  return s.ava_key;
}
async function avaMap(ctx, rows) {
  const m = {}; const k = await avaKey(ctx);
  for (const r of rows) if (r.tg_id) m[r.id] = (await sha256(k + ':' + r.id + ':' + r.tg_id)).slice(0, 20);
  return m;
}
async function avatarPhoto(request, env, ectx, url, uid, sig) {
  const ctx = { db: env.DB, env, url, ectx };
  const miss = (sec) => new Response('', { status: 404, headers: { 'cache-control': `public, max-age=${sec}` } });
  const u = await ctx.db.prepare('SELECT id, tg_id FROM users WHERE id = ? AND active = 1').bind(Number(uid)).first();
  if (!u || !u.tg_id) return miss(3600);
  if ((await avaMap(ctx, [u]))[u.id] !== sig) return miss(3600);
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const key = new Request(url.origin + url.pathname);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const ph = await tgCall(ctx, 'getUserProfilePhotos', { user_id: u.tg_id, limit: 1 });
  const sizes = ph.ok && ph.result.photos && ph.result.photos[0];
  if (!sizes || !sizes.length) return miss(6 * 3600); // фото скрыто настройками приватности или его нет
  const best = sizes.find((x) => x.width >= 160) || sizes[sizes.length - 1];
  const f = await tgCall(ctx, 'getFile', { file_id: best.file_id });
  if (!f.ok || !f.result.file_path) return miss(600);
  const img = await fetch(`https://api.telegram.org/file/bot${await tgToken(ctx)}/${f.result.file_path}`);
  if (!img.ok) return miss(600);
  const res = new Response(await img.arrayBuffer(), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
  if (cache && ectx && ectx.waitUntil) ectx.waitUntil(cache.put(key, res.clone()));
  return res;
}

async function adminReopen(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  if (sh.status !== 'closed') return { ok: true, already: true };
  await ctx.db.prepare(
    "UPDATE shifts SET status = 'booked', actual_hours = NULL, updated_at = datetime('now') WHERE id = ?"
  ).bind(sh.id).run();
  await logAndBump(ctx, [['admin_reopen', sh.date, `${sh.start_time}–${sh.end_time}`, sh.user_id, null]]);
  await defer(ctx, announce(ctx, `🔓 <b>Смену открыли заново</b>\n\n<b>${hE(sh.user_name)}</b> — ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time}`, null, sh.dept));
  return { ok: true };
}

async function adminClosePast(ctx) {
  const t = await today(ctx);
  const { results } = await ctx.db.prepare(
    `UPDATE shifts SET status = 'closed', actual_hours = planned_hours, updated_at = datetime('now')
     WHERE status = 'booked' AND date < ? RETURNING id, dept`
  ).bind(t).all();
  if (results.length) {
    await logAndBump(ctx, [['admin_close_past', null, null, null, `закрыто смен: ${results.length}`]]);
    await defer(ctx, (async () => {
      for (const d of DEPT_LIST) {
        const n = results.filter((x) => (x.dept || 'vata') === d).length;
        if (n) await announce(ctx, `🔒 <b>Закрыты прошедшие смены</b>\n\nВсего: ${n}, часы — по плану`, null, d);
      }
    })());
  }
  return { ok: true, closed: results.length };
}

async function adminOverview(ctx) {
  const t = await today(ctx);
  const s = await getSettings(ctx);
  const { results } = await ctx.db.prepare(
    `SELECT s.id, s.date, s.start_time, s.end_time, s.planned_hours, s.user_id, u.name AS user_name
     FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.status = 'booked' AND s.date < ?
     ORDER BY s.date, s.start_time LIMIT 500`
  ).bind(t).all();
  return {
    today: t, unclosed: results, lock_past: s.lock_past === '1', timezone: s.timezone, title: s.title,
    tg: {
      chat_machines: s.tg_chat_machines || '', chat_vata: s.tg_chat_vata || '',
      token_env: !!(ctx.env && ctx.env.TELEGRAM_BOT_TOKEN), token_saved: !!s.tg_token,
      photo_from: s.photo_from, photo_required: s.photo_required === '1',
      raffle_default: s.raffle_default, support_note: s.support_note || '', push_required: s.push_required === '1',
      chat_log_vata: s.tg_chat_log_vata || '', chat_log_machines: s.tg_chat_log_machines || '', pub_changes: s.pub_changes !== '0',
    },
    rate: Number(s.rate) || 0,
    m: { open: s.m_open || '10:00', close: s.m_close || '22:00', cap: Number(s.m_cap) || 2 },
  };
}

async function adminSettings(ctx) {
  const stmts = [];
  if (ctx.body.lock_past !== undefined) {
    stmts.push(ctx.db.prepare("UPDATE settings SET value = ? WHERE key = 'lock_past'").bind(ctx.body.lock_past ? '1' : '0'));
  }
  if (ctx.body.timezone !== undefined) {
    const tz = String(ctx.body.timezone).trim();
    try { todayIn(tz); } catch { fail(400, 'Неизвестный часовой пояс. Пример: Asia/Yekaterinburg'); }
    stmts.push(ctx.db.prepare("UPDATE settings SET value = ? WHERE key = 'timezone'").bind(tz));
  }
  if (ctx.body.title !== undefined) {
    const t = String(ctx.body.title).trim().slice(0, 40) || 'График смен';
    stmts.push(ctx.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('title', ?)").bind(t));
  }
  const put = (key, val) => stmts.push(ctx.db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(key, val));
  const b = ctx.body;
  for (const d of Object.keys(DEPTS)) {
    const k = 'tg_chat_' + d;
    if (b[k] !== undefined) {
      const v = String(b[k]).trim();
      if (v && !/^(-?\d{5,20}|@[A-Za-z0-9_]{5,32})$/.test(v)) fail(400, `ID чата «${DEPTS[d]}»: число вида -1001234567890 или @имя_канала`);
      put(k, v);
    }
  }
  if (b.tg_token !== undefined) {
    const v = String(b.tg_token).trim();
    if (v && !/^\d{6,12}:[\w-]{30,60}$/.test(v)) fail(400, 'Токен бота выглядит неверно. Его выдаёт @BotFather, вид: 123456789:AA…');
    put('tg_token', v);
  }
  if (b.photo_from !== undefined) { if (!validTime(b.photo_from)) fail(400, 'Время фото в формате ЧЧ:ММ'); put('photo_from', b.photo_from); }
  if (b.photo_required !== undefined) put('photo_required', b.photo_required ? '1' : '0');
  if (b.raffle_default !== undefined) put('raffle_default', String(num(b.raffle_default, 'Розыгрыш по умолчанию', true)));
  if (b.support_note !== undefined) put('support_note', String(b.support_note).trim().slice(0, 200));
  if (b.remind_before !== undefined) { const v = num(b.remind_before, 'Напоминание за, мин', true); if (v > 720) fail(400, 'Напоминание — не больше чем за 12 часов'); put('remind_before', String(v)); }
  if (b.remind_evening !== undefined) { const v = String(b.remind_evening || ''); if (v && !validTime(v)) fail(400, 'Время вечернего напоминания — ЧЧ:ММ'); put('remind_evening', v); }
  if (b.notify_free !== undefined) put('notify_free', b.notify_free ? '1' : '0');
  if (b.push_required !== undefined) put('push_required', b.push_required ? '1' : '0');
  if (b.pub_changes !== undefined) put('pub_changes', b.pub_changes ? '1' : '0');
  for (const d of Object.keys(DEPTS)) {
    const k = 'tg_chat_log_' + d;
    if (b[k] !== undefined) {
      const v = String(b[k]).trim();
      if (v && !/^(-?\d{5,20}|@[A-Za-z0-9_]{5,32})$/.test(v)) fail(400, `Группа изменений «${DEPTS[d]}»: число вида -1001234567890 или @имя_канала`);
      put(k, v);
    }
  }
  if (b.m_open !== undefined || b.m_close !== undefined) {
    const cur = await getSettings(ctx);
    const o = b.m_open ?? cur.m_open, c = b.m_close ?? cur.m_close;
    if (!validTime(o) || !validTime(c) || !o.endsWith(':00') || !c.endsWith(':00') || toMin(c) <= toMin(o)) fail(400, 'Машинки: рабочий день — целые часы, конец позже начала (например 10:00–22:00)');
    put('m_open', o); put('m_close', c);
  }
  if (b.m_cap !== undefined) { const v = num(b.m_cap, 'Сколько человек одновременно', true); if (v < 1 || v > 10) fail(400, 'Одновременно — от 1 до 10 человек'); put('m_cap', String(v)); }
  if (b.rate !== undefined) { const v = num(b.rate, 'Ставка за час'); if (v <= 0 || v > 100000) fail(400, 'Ставка за час — от 1 до 100 000 ₽'); put('rate', String(v)); }
  if (!stmts.length) return { ok: true };
  const logged = { ...ctx.body };
  if (logged.tg_token !== undefined) logged.tg_token = logged.tg_token ? '(изменён)' : '(удалён)';
  stmts.push(historyStmt(ctx, 'admin_settings', null, null, null, JSON.stringify(logged)));
  stmts.push(bumpStmt(ctx));
  await ctx.db.batch(stmts);
  return { ok: true };
}

async function adminHistory(ctx) {
  const uid = toInt(ctx.q.user_id);
  let sql = `SELECT h.*, a.name AS actor_name, u.name AS user_name FROM history h
             LEFT JOIN users a ON a.id = h.actor_id LEFT JOIN users u ON u.id = h.user_id`;
  const binds = [];
  if (uid) { sql += ' WHERE h.user_id = ? OR h.actor_id = ?'; binds.push(uid, uid); }
  sql += ' ORDER BY h.id DESC LIMIT 300';
  const { results } = await ctx.db.prepare(sql).bind(...binds).all();
  return { items: results };
}

// ---------- руководитель: сотрудники, права, приглашения ----------
// Кем может управлять человек с правом «users»: не владельцем и не тем, у кого прав больше
async function assertCanManage(ctx, target) {
  const oid = await ownerTgId(ctx);
  if (isOwnerRow(target, oid) && !ctx.user.is_owner) fail(403, 'Это владелец — его может менять только он сам');
  const tp = permsFrom(target, oid);
  if (!ctx.user.is_owner && tp.some((x) => !ctx.user.perms.includes(x))) fail(403, 'У этого человека прав больше, чем у вас');
}
function cleanPerms(ctx, list) {
  const p = Array.isArray(list) ? [...new Set(list.filter((x) => PERMS[x]))] : DEFAULT_PERMS;
  const extra = p.filter((x) => !ctx.user.perms.includes(x));
  if (extra.length) fail(403, 'Нельзя выдать права, которых нет у вас: ' + extra.map((x) => PERMS[x].toLowerCase()).join(', '));
  return p;
}
async function freeLogin(ctx, base) {
  const b0 = (String(base || 'user').toLowerCase().replace(/[^a-z0-9]/g, '') || 'user').slice(0, 16);
  for (let i = 0; i < 20; i++) {
    const l = i ? b0 + Math.floor(1000 + Math.random() * 9000) : b0;
    if (l.length >= 3 && !(await ctx.db.prepare('SELECT 1 FROM users WHERE login = ?').bind(l).first())) return l;
  }
  return 'user' + toHex(crypto.getRandomValues(new Uint8Array(4)));
}
const TRANSLIT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya' };
const translit = (s) => String(s).toLowerCase().split('').map((c) => TRANSLIT[c] ?? c).join('');

async function adminUsers(ctx) {
  const oid = await ownerTgId(ctx);
  const { results } = await ctx.db.prepare(
    `SELECT u.id, u.name, u.login, u.role, u.active, u.color, u.created_at, u.tg_id, u.tg_username, u.perms, u.last_seen, u.dept,
       (SELECT MAX(expires) FROM invites i WHERE i.user_id = u.id AND i.expires > ?) AS invite_expires,
       (SELECT MAX(used_at) FROM invites i WHERE i.user_id = u.id) AS invite_used
     FROM users u WHERE u.active = 1 ORDER BY u.role, u.name`
  ).bind(Date.now()).all();
  return {
    perms_catalog: PERMS, default_perms: DEFAULT_PERMS,
    users: results.map((u) => ({ ...u, tg_id: u.tg_id ? 1 : 0, perms: permsFrom(u, oid), depts: deptsOf(u, oid), is_owner: isOwnerRow(u, oid) })),
  };
}

async function adminUserCreate(ctx) {
  const name = cleanName(ctx.body.name);
  const isAdminRole = ctx.body.role === 'admin';
  if (isAdminRole && ALL_PERMS.some((x) => !ctx.user.perms.includes(x))) fail(403, 'Назначить руководителя может только тот, у кого есть все права');
  const perms = isAdminRole ? ALL_PERMS : cleanPerms(ctx, ctx.body.perms);
  const login = ctx.body.login ? cleanLogin(ctx.body.login) : await freeLogin(ctx, translit(name));
  const dept = ctx.body.dept === undefined ? 'vata' : cleanDept(ctx.body.dept);
  const pw = ctx.body.password ? cleanPassword(ctx.body.password) : toHex(crypto.getRandomValues(new Uint8Array(12)));
  const { hash, salt } = await hashPassword(pw);
  const cnt = await ctx.db.prepare('SELECT COUNT(*) AS c FROM users').first();
  try {
    const r = await ctx.db.prepare(
      'INSERT INTO users (name, login, pass_hash, salt, role, color, perms, dept) VALUES (?,?,?,?,?,?,?,?) RETURNING id'
    ).bind(name, login, hash, salt, isAdminRole ? 'admin' : 'employee', PALETTE[cnt.c % PALETTE.length], JSON.stringify(perms), dept).first();
    await logAndBump(ctx, [['user_create', null, null, r.id, `${name} (${login})`]]);
    await defer(ctx, announce(ctx, `👋 <b>В команде новый человек</b>\n\n<b>${hE(name)}</b> · ${dept === 'both' ? 'Вата и Машинки' : DEPTS[dept]}`, null, dept));
    const inv = ctx.body.invite === false ? null : await makeInvite(ctx, r.id, ctx.body.days);
    return { ok: true, id: r.id, login, invite: inv };
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) fail(409, 'Такой логин уже занят');
    throw e;
  }
}

async function countAdmins(ctx) {
  return (await ctx.db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND active = 1").first()).c;
}

async function adminUserUpdate(ctx) {
  const id = toInt(ctx.body.id);
  const u = id !== null && await ctx.db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').bind(id).first();
  if (!u) fail(404, 'Сотрудник не найден');
  if (id !== ctx.user.id) await assertCanManage(ctx, u);
  const sets = [], binds = [], changes = [];
  if (ctx.body.name !== undefined) { const n = cleanName(ctx.body.name); sets.push('name = ?'); binds.push(n); if (n !== u.name) changes.push(`имя: ${u.name} → ${n}`); }
  if (ctx.body.dept !== undefined && ctx.body.dept !== u.dept) { sets.push('dept = ?'); binds.push(cleanDept(ctx.body.dept)); changes.push(`отдел: ${ctx.body.dept === 'both' ? 'оба' : DEPTS[ctx.body.dept]}`); }
  if (ctx.body.login !== undefined && ctx.body.login !== u.login) { sets.push('login = ?'); binds.push(cleanLogin(ctx.body.login)); changes.push('логин'); }
  if (ctx.body.password) {
    const { hash, salt } = await hashPassword(cleanPassword(ctx.body.password));
    sets.push('pass_hash = ?', 'salt = ?'); binds.push(hash, salt); changes.push('пароль');
  }
  if (ctx.body.role !== undefined || ctx.body.perms !== undefined) {
    if (id === ctx.user.id && !ctx.user.is_owner) fail(400, 'Свои права может менять только другой руководитель или владелец');
    const role = ctx.body.role === 'admin' ? 'admin' : 'employee';
    if (role === 'admin' && ALL_PERMS.some((x) => !ctx.user.perms.includes(x))) fail(403, 'Назначить руководителя может только тот, у кого есть все права');
    if (u.role === 'admin' && role !== 'admin' && (await countAdmins(ctx)) <= 1) fail(400, 'Нельзя убрать последнего руководителя');
    const perms = role === 'admin' ? ALL_PERMS : cleanPerms(ctx, ctx.body.perms ?? permsFrom(u, ''));
    sets.push('role = ?', 'perms = ?'); binds.push(role, JSON.stringify(perms)); changes.push('права');
  }
  if (!sets.length) return { ok: true };
  const stmts = [ctx.db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...binds, id)];
  if (ctx.body.password && id !== ctx.user.id) stmts.push(ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id));
  stmts.push(historyStmt(ctx, 'user_update', null, null, id, changes.join(', ')));
  stmts.push(bumpStmt(ctx));
  try { await ctx.db.batch(stmts); } catch (e) {
    if (String(e.message).includes('UNIQUE')) fail(409, 'Такой логин уже занят');
    throw e;
  }
  return { ok: true };
}

async function adminUserDelete(ctx) {
  const id = toInt(ctx.body.id);
  if (id === ctx.user.id) fail(400, 'Нельзя удалить самого себя');
  const u = id !== null && await ctx.db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').bind(id).first();
  if (!u) fail(404, 'Сотрудник не найден');
  await assertCanManage(ctx, u);
  if (u.role === 'admin' && (await countAdmins(ctx)) <= 1) fail(400, 'Нельзя удалить последнего руководителя');
  const t = await today(ctx);
  // Мягкое удаление: прошлые смены и часы остаются в статистике, будущие брони освобождаются.
  const res = await ctx.db.batch([
    ctx.db.prepare("DELETE FROM shifts WHERE user_id = ? AND status = 'booked' AND date >= ?").bind(id, t),
    ctx.db.prepare("UPDATE users SET active = 0, tg_id = NULL, login = login || '#удалён' || id WHERE id = ?").bind(id),
    ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
    ctx.db.prepare('DELETE FROM invites WHERE user_id = ?').bind(id),
    historyStmt(ctx, 'user_delete', null, null, id, u.name),
    bumpStmt(ctx),
  ]);
  await defer(ctx, announce(ctx, `🚪 <b>${hE(u.name)}</b> больше не в команде${res[0].meta.changes ? `\nОсвободилось смен: ${res[0].meta.changes}` : ''}`,
    { title: 'Изменения в команде', body: `${u.name} удалён(а) · освободилось смен: ${res[0].meta.changes}`, tag: `adm-u-${id}`, url: '/?v=cal' }, u.dept));
  return { ok: true, freed: res[0].meta.changes };
}

// ----- приглашения: ссылка, по которой человек сразу входит без логина и пароля -----
async function makeInvite(ctx, userId, days) {
  const d = Math.min(30, Math.max(1, toInt(days) || 7));
  const token = toHex(crypto.getRandomValues(new Uint8Array(20))); // 40 символов — влезает в ссылку Telegram startapp
  const exp = Date.now() + d * 86400000;
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM invites WHERE user_id = ?').bind(userId),
    ctx.db.prepare('INSERT INTO invites (token_hash, user_id, created_by, created_at, expires) VALUES (?,?,?,?,?)').bind(await sha256(token), userId, ctx.user.id, Date.now(), exp),
  ]);
  const s = await getSettings(ctx);
  const base = ctx.url ? ctx.url.origin : (s.tg_webapp_url || '');
  return { url: `${base}/i/${token}`, tg_url: s.tg_bot_username ? `https://t.me/${s.tg_bot_username}?startapp=inv_${token}` : null, expires: exp, days: d };
}
async function adminInviteCreate(ctx) {
  const id = toInt(ctx.body.user_id);
  const u = id !== null && await ctx.db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').bind(id).first();
  if (!u) fail(404, 'Сотрудник не найден');
  if (id !== ctx.user.id) await assertCanManage(ctx, u);
  const inv = await makeInvite(ctx, id, ctx.body.days);
  await logAndBump(ctx, [['invite_create', null, null, id, `на ${inv.days} дн.`]]);
  return { ok: true, invite: inv, name: u.name };
}
async function adminInviteRevoke(ctx) {
  const id = toInt(ctx.body.user_id);
  const u = id !== null && await ctx.db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  if (!u) fail(404, 'Сотрудник не найден');
  await assertCanManage(ctx, u);
  await ctx.db.batch([ctx.db.prepare('DELETE FROM invites WHERE user_id = ?').bind(id), historyStmt(ctx, 'invite_revoke', null, null, id, null), bumpStmt(ctx)]);
  return { ok: true };
}
async function findInvite(ctx, token) {
  if (!/^[0-9a-f]{40}$/.test(String(token || ''))) fail(404, 'Ссылка-приглашение неверная');
  const r = await ctx.db.prepare(
    `SELECT i.*, u.name, u.color, u.role, u.perms, u.tg_id, u.active, c.name AS inviter
     FROM invites i JOIN users u ON u.id = i.user_id LEFT JOIN users c ON c.id = i.created_by WHERE i.token_hash = ?`
  ).bind(await sha256(token)).first();
  if (!r || !r.active) fail(404, 'Ссылка-приглашение не найдена. Попросите руководителя прислать новую.');
  if (r.expires < Date.now()) fail(410, 'Срок действия ссылки истёк. Попросите руководителя прислать новую.');
  return r;
}
async function inviteInfo(ctx) {
  const r = await findInvite(ctx, ctx.q.token);
  const s = await getSettings(ctx);
  const perms = permsFrom(r, await ownerTgId(ctx));
  return {
    name: r.name, color: r.color, inviter: r.inviter || '', title: s.title || 'График смен', bot: s.tg_bot_username || '',
    can: perms.map((k) => PERMS[k]), cannot: ALL_PERMS.filter((k) => !perms.includes(k)).map((k) => PERMS[k]),
    perms, expires: r.expires,
  };
}
async function inviteAccept(ctx) {
  const r = await findInvite(ctx, ctx.body.token);
  const stmts = [ctx.db.prepare('UPDATE invites SET uses = uses + 1, used_at = ? WHERE token_hash = ?').bind(Date.now(), r.token_hash)];
  let linked = false;
  if (ctx.body.initData) {
    const tu = await verifyInitData(ctx, ctx.body.initData);
    if (tu) {
      stmts.push(ctx.db.prepare('UPDATE users SET tg_id = NULL, tg_username = NULL WHERE tg_id = ? AND id != ?').bind(tu.id, r.user_id));
      stmts.push(ctx.db.prepare('UPDATE users SET tg_id = ?, tg_username = ? WHERE id = ?').bind(tu.id, tu.username || null, r.user_id));
      linked = true;
    }
  }
  ctx.user = { id: r.user_id };
  stmts.push(historyStmt(ctx, 'invite_accept', null, null, r.user_id, linked ? 'вход по приглашению + Telegram' : 'вход по приглашению'));
  stmts.push(bumpStmt(ctx));
  await ctx.db.batch(stmts);
  const { token, cookie } = await createSession(ctx, r.user_id);
  return json({ ok: true, token, linked }, 200, { 'set-cookie': cookie });
}

// ---------- руководитель: временные слоты ----------
async function checkOverlap(ctx, start, end, exceptId) {
  const { results } = await ctx.db.prepare('SELECT * FROM slot_types WHERE active = 1 AND id != ?').bind(exceptId || 0).all();
  for (const s of results) {
    if (toMin(start) < toMin(s.end_time) && toMin(s.start_time) < toMin(end)) {
      fail(400, `Пересекается со слотом ${slotLabel(s)}`);
    }
  }
}
function cleanSlotTimes(b) {
  if (!validTime(b.start_time) || !validTime(b.end_time)) fail(400, 'Время в формате ЧЧ:ММ, например 10:00');
  if (toMin(b.end_time) <= toMin(b.start_time)) fail(400, 'Конец слота должен быть позже начала');
  return { start: b.start_time, end: b.end_time };
}

async function adminSlotCreate(ctx) {
  const { start, end } = cleanSlotTimes(ctx.body);
  await checkOverlap(ctx, start, end, 0);
  const r = await ctx.db.prepare(
    'INSERT INTO slot_types (start_time, end_time, sort) VALUES (?,?,?) RETURNING id'
  ).bind(start, end, toMin(start)).first();
  await logAndBump(ctx, [['slot_create', null, `${start}–${end}`, null, null]]);
  return { ok: true, id: r.id };
}

async function adminSlotUpdate(ctx) {
  const slot = await getSlot(ctx, ctx.body.id);
  if (!slot) fail(404, 'Слот не найден');
  const active = ctx.body.active === undefined ? slot.active : (ctx.body.active ? 1 : 0);
  const start = ctx.body.start_time ?? slot.start_time;
  const end = ctx.body.end_time ?? slot.end_time;
  cleanSlotTimes({ start_time: start, end_time: end });
  if (active) await checkOverlap(ctx, start, end, slot.id);
  const t = await today(ctx);
  const hours = slotHours({ start_time: start, end_time: end });
  await ctx.db.batch([
    ctx.db.prepare('UPDATE slot_types SET start_time = ?, end_time = ?, active = ?, sort = ? WHERE id = ?')
      .bind(start, end, active, toMin(start), slot.id),
    // Новое время применяется к будущим незакрытым сменам; прошлые и закрытые не меняются.
    ctx.db.prepare(
      "UPDATE shifts SET start_time = ?, end_time = ?, planned_hours = ? WHERE slot_type_id = ? AND status = 'booked' AND date >= ?"
    ).bind(start, end, hours, slot.id, t),
    historyStmt(ctx, 'slot_update', null, `${start}–${end}`, null, active ? 'активен' : 'выключен'),
    bumpStmt(ctx),
  ]);
  return { ok: true };
}

async function adminSlotDelete(ctx) {
  const slot = await getSlot(ctx, ctx.body.id);
  if (!slot) fail(404, 'Слот не найден');
  const used = await ctx.db.prepare('SELECT COUNT(*) AS c FROM shifts WHERE slot_type_id = ?').bind(slot.id).first();
  if (used.c) fail(400, 'По этому слоту уже есть смены. Его можно только выключить, чтобы сохранить историю часов.');
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM slot_types WHERE id = ?').bind(slot.id),
    historyStmt(ctx, 'slot_delete', null, slotLabel(slot), null, null),
    bumpStmt(ctx),
  ]);
  return { ok: true };
}

// ============================================================
//  ОТЧЁТЫ И TELEGRAM
//  Токен бота хранится только на сервере (секрет TELEGRAM_BOT_TOKEN
//  или поле в настройках). В браузер он не попадает никогда.
// ============================================================
const DEPTS = { machines: 'Машинки', vata: 'Вата' };

function nowHM(tz) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
}
async function nowTime(ctx) { return nowHM((await getSettings(ctx)).timezone || 'Asia/Yekaterinburg'); }

function num(v, label, int) {
  const s = String(v ?? '').replace(',', '.').replace(/\s/g, '');
  const n = s === '' ? 0 : Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 1e9) fail(400, `«${label}» указано неверно`);
  if (int && !Number.isInteger(n)) fail(400, `«${label}» — только целое число`);
  return Math.round(n * 100) / 100;
}
const fmtN = (n) => String(Math.round((n || 0) * 100) / 100);
const isDept = (d) => Object.prototype.hasOwnProperty.call(DEPTS, d);

async function tgToken(ctx) {
  return (ctx.env && ctx.env.TELEGRAM_BOT_TOKEN) || (await getSettings(ctx)).tg_token || '';
}
async function chatFor(ctx, dept) { return (await getSettings(ctx))['tg_chat_' + dept] || ''; }

// Один вызов Telegram. Никогда не бросает исключение — возвращает {ok, error}.
async function tgCall(ctx, method, payload, ms = 20000) {
  const token = await tgToken(ctx);
  if (!token) return { ok: false, error: 'Не настроен токен бота (Управление → Telegram)' };
  try {
    const isForm = payload instanceof FormData;
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: isForm ? undefined : { 'content-type': 'application/json' },
      body: isForm ? payload : JSON.stringify(payload),
      signal: AbortSignal.timeout(ms), // Telegram не должен «подвешивать» отправку отчёта
    });
    let j = null;
    try { j = await res.json(); } catch {}
    if (!j || !j.ok) return { ok: false, error: (j && j.description) || 'Telegram ответил ' + res.status };
    return { ok: true, result: j.result };
  } catch (e) {
    return { ok: false, error: e && (e.name === 'TimeoutError' || e.name === 'AbortError') ? `Telegram не ответил за ${Math.round(ms / 1000)} с` : 'Нет связи с Telegram' };
  }
}
async function tgText(ctx, dept, text, html = false) {
  const chat = await chatFor(ctx, dept);
  if (!chat) return { ok: false, error: `Не указан чат для «${DEPTS[dept]}»` };
  return tgCall(ctx, 'sendMessage', html ? { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } } : { chat_id: chat, text });
}
// Rich Message (Bot API 10.1+): настоящие таблицы, заголовки, подвал, фото внутри сообщения
async function tgRich(ctx, dept, html) {
  const chat = await chatFor(ctx, dept);
  if (!chat) return { ok: false, error: `Не указан чат для «${DEPTS[dept]}»` };
  return tgCall(ctx, 'sendRichMessage', { chat_id: chat, rich_message: { html } });
}
// Отправить отчёт оформленным Rich Message.
// makeHtml(photoSrc) строит сообщение; фото чека загружается ВМЕСТЕ с сообщением как файл (attach://check),
// а не ссылкой — раньше Telegram долго скачивал фото по ссылке, и отправка «висела» до полутора минут.
// Если Telegram что-то не принял — запасные варианты, чтобы отчёт и фото дошли в любом случае:
//   1) таблица + фото в одном сообщении;  2) таблица, а фото — ответом на неё;  3) обычное сообщение/фото с подписью.
async function sendReportTg(ctx, dept, makeHtmlArg, fallbackText, photo) {
  const makeHtml = typeof makeHtmlArg === 'function' ? makeHtmlArg : () => makeHtmlArg;
  const chat = await chatFor(ctx, dept);
  if (!chat) return { ok: false, error: `Не указан чат для «${DEPTS[dept]}»` };
  if (photo) {
    const fd = new FormData();
    fd.append('chat_id', chat);
    fd.append('rich_message', JSON.stringify({ html: makeHtml('tg://photo?id=check'), media: [{ id: 'check', media: { type: 'photo', media: 'attach://check' } }] }));
    fd.append('check', photo, 'check.jpg');
    const r1 = await tgCall(ctx, 'sendRichMessage', fd, 15000);
    if (r1.ok) return r1;
    const r2 = await tgCall(ctx, 'sendRichMessage', { chat_id: chat, rich_message: { html: makeHtml(null) } }, 10000);
    if (r2.ok) {
      const pf = new FormData();
      pf.append('chat_id', chat); pf.append('photo', photo, 'check.jpg'); pf.append('caption', '🧾 Чек к отчёту');
      if (r2.result && r2.result.message_id) pf.append('reply_parameters', JSON.stringify({ message_id: r2.result.message_id, allow_sending_without_reply: true }));
      const p = await tgCall(ctx, 'sendPhoto', pf, 15000);
      return p.ok ? { ...r2, rich_error: r1.error } : { ok: false, error: 'Таблица ушла, фото — нет: ' + p.error, partial: true };
    }
    const fb = await tgPhoto(ctx, dept, photo, fallbackText, true);
    return fb.ok ? { ...fb, rich_error: r1.error } : fb;
  }
  const r = await tgCall(ctx, 'sendRichMessage', { chat_id: chat, rich_message: { html: makeHtml(null) } }, 12000);
  if (r.ok) return r;
  const fb = await tgText(ctx, dept, fallbackText, true);
  return fb.ok ? { ...fb, rich_error: r.error } : fb;
}
// фото чека храним 7 дней — чтобы «Повторить» отправил отчёт вместе с фото
async function savePic(ctx, file) {
  if (file.size > 1900 * 1024) return null; // в базе не больше ~2 МБ на запись; приложение и так сжимает фото
  const token = toHex(crypto.getRandomValues(new Uint8Array(16))), now = Date.now();
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM pics WHERE created < ?').bind(now - 7 * 86400000),
    ctx.db.prepare('INSERT INTO pics (token, data, type, created) VALUES (?,?,?,?)').bind(token, new Uint8Array(await file.arrayBuffer()), 'image/jpeg', now),
  ]);
  return token;
}
async function loadPic(ctx, token) {
  if (!token) return null;
  const row = await ctx.db.prepare('SELECT data, type FROM pics WHERE token = ?').bind(token).first();
  return row ? new Blob([row.data], { type: row.type }) : null;
}
async function picGet(env, token) {
  const row = await env.DB.prepare('SELECT data, type FROM pics WHERE token = ?').bind(token).first();
  if (!row) return new Response('', { status: 404 });
  return new Response(row.data, { headers: { 'content-type': row.type, 'cache-control': 'public, max-age=86400' } });
}
async function tgPhoto(ctx, dept, photo, caption, html = false) {
  const chat = await chatFor(ctx, dept);
  if (!chat) return { ok: false, error: `Не указан чат для «${DEPTS[dept]}»` };
  const fd = new FormData();
  fd.append('chat_id', chat);
  fd.append('photo', photo, 'check.jpg');
  fd.append('caption', caption);
  if (html) fd.append('parse_mode', 'HTML');
  return tgCall(ctx, 'sendPhoto', fd);
}

// Последний отчёт отдела за сегодня — от него считается «откатались в период».
// Берётся из базы, поэтому работает, даже если следующий отчёт шлёт другой сотрудник с другого телефона.
async function lastReport(ctx, date, dept) {
  const r = await ctx.db.prepare(
    `SELECT r.*, u.name AS user_name FROM reports r JOIN users u ON u.id = r.user_id
     WHERE r.date = ? AND r.dept = ? ORDER BY r.id DESC LIMIT 1`
  ).bind(date, dept).first();
  if (r) r.data = JSON.parse(r.data);
  return r;
}

function buildMachines(input, prev) {
  const v = {
    cash: num(input.cash, 'Нал'), cashless: num(input.cashless, 'Б/н'),
    promo: num(input.promo, 'Прокатов акции', true), clients: num(input.clients, 'Клиентов общее', true),
    cartCash: num(input.cartCash, 'Тележки: нал'), cartCashless: num(input.cartCashless, 'Тележки: б/н'),
    cartClients: num(input.cartClients, 'Тележки: клиентов общее', true),
    raffle: num(input.raffle, 'Розыгрыш', true),
  };
  const prevClients = prev ? prev.data.clients : 0;
  const prevCart = prev ? prev.data.cartClients : 0;
  v.periodManual = !!input.periodManual;
  v.cartPeriodManual = !!input.cartPeriodManual;
  if (v.periodManual) v.period = num(input.period, 'Откатались в период', true);
  else {
    if (v.clients < prevClients) fail(400, `Клиентов общее (${v.clients}) меньше, чем в прошлом отчёте (${prevClients} в ${prev.report_time}). Проверьте число или введите «в период» вручную.`);
    v.period = v.clients - prevClients;
  }
  if (v.cartPeriodManual) v.cartPeriod = num(input.cartPeriod, 'Тележки: откатались в период', true);
  else {
    if (v.cartClients < prevCart) fail(400, `Тележки: клиентов общее (${v.cartClients}) меньше, чем в прошлом отчёте (${prevCart}). Проверьте число или введите «в период» вручную.`);
    v.cartPeriod = v.cartClients - prevCart;
  }
  v.total = Math.round((v.cash + v.cashless) * 100) / 100;
  v.cartTotal = Math.round((v.cartCash + v.cartCashless) * 100) / 100;
  return v;
}
function buildVata(input) {
  const v = { cash: num(input.cash, 'Нал'), cashless: num(input.cashless, 'Б/н'), cups: num(input.cups, 'Стаканов', true) };
  v.total = Math.round((v.cash + v.cashless) * 100) / 100;
  return v;
}
// ----- отчёт в группу: оформленное сообщение со столбцами (таблица моноширинным шрифтом) -----
const money = (n) => {
  const r = Math.round((n || 0) * 100) / 100;
  const [i, f] = String(Math.abs(r)).split('.');
  return (r < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (f ? ',' + f : '');
};
const padL = (v, n) => { v = String(v); return v.length >= n ? v : ' '.repeat(n - v.length) + v; };
const padR = (v, n) => { v = String(v); return v.length >= n ? v : v + ' '.repeat(n - v.length); };
function reportRich(dept, v, time, name, date) {
  const day = date ? `\n<i>${fDay(date)}</i>` : '';
  if (dept === 'machines') {
    const L = 14, C = 8, line = '─'.repeat(L + C * 2);
    const row = (l, a, b) => padR(l, L) + padL(a, C) + padL(b, C);
    const table = [
      row('', 'Машинки', 'Тележки'), line,
      row('Нал', money(v.cash), money(v.cartCash)),
      row('Б/н', money(v.cashless), money(v.cartCashless)),
      row('В период', v.period, v.cartPeriod),
      row('Клиентов всего', v.clients, v.cartClients),
      line,
      row('Итог', money(v.total), money(v.cartTotal)),
    ].join('\n');
    const sum = Math.round((v.total + v.cartTotal) * 100) / 100;
    return `🏎 <b>Машинки · отчёт на ${time}</b>${day}\n\n<pre>${hE(table)}</pre>\n🎁 Прокатов акции: <b>${v.promo}</b>\n🎲 Розыгрыш: <b>${v.raffle}</b>\n💰 Всего: <b>${money(sum)} ₽</b>${v.periodManual || v.cartPeriodManual ? '\n<i>«в период» введено вручную</i>' : ''}\n\n👤 ${hE(name)}`;
  }
  const L = 12, C = 10, line = '─'.repeat(L + C);
  const row = (l, a) => padR(l, L) + padL(a, C);
  const table = [row('Нал', money(v.cash)), row('Б/н', money(v.cashless)), row('Стаканов', v.cups), line, row('Итого', money(v.total))].join('\n');
  return `🍭 <b>Вата · отчёт на ${time}</b>${day}\n\n<pre>${hE(table)}</pre>\n💰 Итого: <b>${money(v.total)} ₽</b>\n\n👤 ${hE(name)}`;
}
// Отчёт как Rich Message: заголовок, дата и кто отправил, таблица со столбцами, итог, фото чека, подвал
function reportRichHtml(dept, v, time, name, date, photoUrl, note) {
  const td = (x, b) => `<td align="right">${b ? '<b>' + x + '</b>' : x}</td>`;
  const head = `<h3>${dept === 'machines' ? '🏎' : '🍭'} ${DEPTS[dept]} — отчёт на ${time}</h3><p>${date ? `<i>${fDay(date)}</i> · ` : ''}👤 <b>${hE(name)}</b></p>`;
  const pic = photoUrl ? `<figure><img src="${hE(photoUrl)}"/><figcaption>🧾 Чек</figcaption></figure>` : '';
  const foot = `<footer>График смен${note ? ' · ' + hE(note) : ''}</footer>`;
  if (dept === 'machines') {
    const sum = Math.round((v.total + v.cartTotal) * 100) / 100;
    const mark = (manual) => (manual ? ' ✍️' : '');
    return head
      + `<table bordered striped><caption>Касса и прокаты</caption>`
      + `<tr><th align="left"></th><th align="right">🏎 Машинки</th><th align="right">🛒 Тележки</th></tr>`
      + `<tr><td>💵 Нал</td>${td(money(v.cash))}${td(money(v.cartCash))}</tr>`
      + `<tr><td>💳 Б/н</td>${td(money(v.cashless))}${td(money(v.cartCashless))}</tr>`
      + `<tr><td>⏱ В период</td>${td(v.period + mark(v.periodManual))}${td(v.cartPeriod + mark(v.cartPeriodManual))}</tr>`
      + `<tr><td>👥 Клиентов всего</td>${td(v.clients)}${td(v.cartClients)}</tr>`
      + `<tr><th align="left">Итог</th><th align="right">${money(v.total)} ₽</th><th align="right">${money(v.cartTotal)} ₽</th></tr>`
      + `</table>`
      + `<table bordered compact><tr><td>🎁 Прокатов акции</td>${td(v.promo, true)}</tr><tr><td>🎲 Розыгрыш</td>${td(v.raffle, true)}</tr></table>`
      + `<blockquote><b>💰 Всего: ${money(sum)} ₽</b></blockquote>`
      + (v.periodManual || v.cartPeriodManual ? '<p><i>✍️ — «в период» введено вручную</i></p>' : '')
      + pic + foot;
  }
  return head
    + `<table bordered striped><caption>Касса</caption>`
    + `<tr><th align="left">Показатель</th><th align="right">Сумма</th></tr>`
    + `<tr><td>💵 Нал</td>${td(money(v.cash) + ' ₽')}</tr>`
    + `<tr><td>💳 Б/н</td>${td(money(v.cashless) + ' ₽')}</tr>`
    + `<tr><td>🥤 Стаканов</td>${td(v.cups)}</tr>`
    + `<tr><th align="left">Итого</th><th align="right">${money(v.total)} ₽</th></tr>`
    + `</table>`
    + `<blockquote><b>💰 Итого: ${money(v.total)} ₽</b></blockquote>`
    + pic + foot;
}
function reportText(dept, v, time, name) {
  if (dept === 'machines') {
    return [
      'Основной отчёт', `На время: ${time}`, `Нал: ${fmtN(v.cash)}`, `Б/н: ${fmtN(v.cashless)}`,
      `Прокатов акции: ${v.promo}`, `Откатались в период: ${v.period}`, `Клиентов общее: ${v.clients}`, `Итог: ${fmtN(v.total)}`,
      '', 'Тележки', `Нал: ${fmtN(v.cartCash)}`, `Б/н: ${fmtN(v.cartCashless)}`, `Откатались в период: ${v.cartPeriod}`,
      `Клиентов общее: ${v.cartClients}`, `Итог: ${fmtN(v.cartTotal)}`, '', `Розыгрыш: ${v.raffle}`, '', `Отправил(а): ${name}`,
    ].join('\n');
  }
  return [`время ${time}`, `б/н:${fmtN(v.cashless)}`, `нал:${fmtN(v.cash)}`, `стаканов:${v.cups}`, `итого:${fmtN(v.total)}`, '', `отправил(а): ${name}`].join('\n');
}

async function reportContext(ctx) {
  const s = await getSettings(ctx);
  const t = await today(ctx), now = await nowTime(ctx);
  const [m, v, opens, myShifts, todays] = await Promise.all([
    lastReport(ctx, t, 'machines'),
    lastReport(ctx, t, 'vata'),
    ctx.db.prepare(
      `SELECT e.dept, e.time, e.tg_ok, u.name AS user_name FROM dept_events e JOIN users u ON u.id = e.user_id
       WHERE e.date = ? ORDER BY e.id`
    ).bind(t).all(),
    ctx.db.prepare('SELECT start_time, end_time FROM shifts WHERE date = ? AND user_id = ? ORDER BY start_time').bind(t, ctx.user.id).all(),
    ctx.db.prepare(
      `SELECT r.id, r.dept, r.report_time, r.total, r.clients, r.has_photo, r.tg_ok, r.tg_error, r.tg_state, r.user_id, u.name AS user_name
       FROM reports r JOIN users u ON u.id = r.user_id WHERE r.date = ? ORDER BY r.id DESC`
    ).bind(t).all(),
  ]);
  const slim = (r) => r && ({ time: r.report_time, user_name: r.user_name, clients: r.data.clients ?? null, cartClients: r.data.cartClients ?? null });
  return {
    today: t, now,
    photo_from: s.photo_from, photo_time: now >= (s.photo_from || '21:50'), photo_required: s.photo_required === '1',
    raffle_default: Number(s.raffle_default || 0),
    tg_ready: !!(await tgToken(ctx)),
    last: { machines: slim(m), vata: slim(v) },
    opens: opens.results,
    my_shifts: myShifts.results,
    reports: todays.results,
  };
}

async function reportSend(ctx) {
  const dept = ctx.body.dept;
  if (!isDept(dept)) fail(400, 'Не выбран отдел');
  need(ctx, 'report_' + dept, `Вам не разрешено отправлять отчёт «${DEPTS[dept]}»`);
  const clientId = String(ctx.body.client_id || '').slice(0, 64);
  if (!/^[\w-]{8,64}$/.test(clientId)) fail(400, 'Обновите страницу и попробуйте ещё раз');
  // Защита от двойного нажатия: один и тот же отчёт с одним client_id сохраняется один раз
  const dup = await ctx.db.prepare('SELECT * FROM reports WHERE client_id = ?').bind(clientId).first();
  if (dup) return { ok: true, already: true, ...reportState(dup) };

  let input = ctx.body.data;
  if (typeof input === 'string') { try { input = JSON.parse(input); } catch { fail(400, 'Данные отчёта повреждены'); } }
  if (!input || typeof input !== 'object') fail(400, 'Нет данных отчёта');

  const s = await getSettings(ctx);
  const t = await today(ctx), time = await nowTime(ctx);
  const photo = ctx.files && ctx.files.photo;
  if (photo) {
    if (!String(photo.type || '').startsWith('image/')) fail(400, 'Можно прикрепить только фото');
    if (photo.size > 10 * 1024 * 1024) fail(400, 'Фото больше 10 МБ');
  }
  const photoTime = time >= (s.photo_from || '21:50');
  if (photoTime && s.photo_required === '1' && !photo) fail(400, 'После ' + s.photo_from + ' нужно прикрепить фото чека закрытия');

  const prev = dept === 'machines' ? await lastReport(ctx, t, 'machines') : null;
  const v = dept === 'machines' ? buildMachines(input, prev) : buildVata(input);
  let photoToken = null;
  if (photo) { try { photoToken = await savePic(ctx, photo); } catch {} }
  const row = await ctx.db.prepare(
    `INSERT INTO reports (client_id, date, dept, user_id, report_time, data, total, clients, cart_clients, has_photo, tg_state, photo_token)
     VALUES (?,?,?,?,?,?,?,?,?,?,'sending',?) ON CONFLICT(client_id) DO NOTHING RETURNING id`
  ).bind(clientId, t, dept, ctx.user.id, time, JSON.stringify(v), v.total, v.clients ?? null, v.cartClients ?? null, photo ? 1 : 0, photoToken).first();
  if (!row) return { ok: true, already: true };
  await bumpStmt(ctx).run();

  // Отчёт уже сохранён. Отправка в Telegram идёт отдельно: телефон не ждёт Telegram дольше 8 секунд,
  // дальше приложение само спрашивает статус (reports/status), а сервер доотправляет в фоне.
  const job = deliverReport(ctx, row.id, dept, v, time, ctx.user.name, t, photo, false);
  if (ctx.ectx && ctx.ectx.waitUntil) {
    ctx.ectx.waitUntil(job.catch((e) => console.error('report', e)));
    const tg = await Promise.race([job, new Promise((res) => setTimeout(() => res(null), 8000))]);
    if (!tg) return { ok: true, id: row.id, pending: true, values: v, time };
    return { ok: true, id: row.id, tg_ok: tg.ok, tg_error: tg.error || null, values: v, time };
  }
  const tg = await job;
  return { ok: true, id: row.id, tg_ok: tg.ok, tg_error: tg.error || null, values: v, time };
}
async function deliverReport(ctx, id, dept, v, time, name, date, photo, again) {
  let tg;
  try {
    const note = again ? 'отправлено повторно' + (photo ? '' : ', без фото') : '';
    tg = await sendReportTg(ctx, dept, (src) => reportRichHtml(dept, v, time, name, date, src, note),
      reportRich(dept, v, time, name, date) + (again ? '\n<i>(повторно)</i>' : ''), photo);
  } catch (e) { tg = { ok: false, error: 'Ошибка отправки: ' + (e && e.message) }; }
  await ctx.db.batch([
    ctx.db.prepare('UPDATE reports SET tg_ok = ?, tg_error = ?, tg_state = ? WHERE id = ?').bind(tg.ok ? 1 : 0, tg.ok ? null : tg.error, tg.ok ? 'ok' : 'fail', id),
    historyStmt(ctx, again ? 'report_resend' : 'report_send', date, `${DEPTS[dept]} ${time}`, ctx.user.id, tg.ok ? (tg.rich_error ? 'запасной вид: ' + tg.rich_error : null) : 'Telegram: ' + tg.error),
    bumpStmt(ctx),
  ]);
  return tg;
}
// sending дольше 3 минут — значит фоновая отправка оборвалась
function reportState(r) {
  const stale = r.tg_state === 'sending' && Date.parse(String(r.created_at).replace(' ', 'T') + 'Z') < Date.now() - 180000;
  const pending = r.tg_state === 'sending' && !stale;
  return { id: r.id, pending, tg_ok: !!r.tg_ok, tg_error: stale ? 'Не дождались ответа Telegram — нажмите «Повторить»' : r.tg_error, has_photo: !!r.has_photo };
}
async function reportStatus(ctx) {
  const id = toInt(ctx.q.id), cid = String(ctx.q.cid || '');
  const r = id !== null ? await ctx.db.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first()
    : /^[\w-]{8,64}$/.test(cid) ? await ctx.db.prepare('SELECT * FROM reports WHERE client_id = ?').bind(cid).first() : null;
  if (!r) return { found: false };
  if (r.user_id !== ctx.user.id && !can(ctx, 'reports_view')) fail(403, 'Это не ваш отчёт');
  return { found: true, ...reportState(r) };
}

async function reportResend(ctx) {
  const id = toInt(ctx.body.id);
  const r = id !== null && await ctx.db.prepare(
    'SELECT r.*, u.name AS user_name FROM reports r JOIN users u ON u.id = r.user_id WHERE r.id = ?'
  ).bind(id).first();
  if (!r) fail(404, 'Отчёт не найден');
  if (r.user_id !== ctx.user.id && !can(ctx, 'reports_view')) fail(403, 'Это не ваш отчёт');
  if (reportState(r).pending) fail(409, 'Отчёт ещё отправляется — подождите несколько секунд');
  const photo = await loadPic(ctx, r.photo_token); // повтор — вместе с фото чека
  await ctx.db.prepare("UPDATE reports SET tg_state = 'sending' WHERE id = ?").bind(r.id).run();
  const tg = await deliverReport(ctx, r.id, r.dept, JSON.parse(r.data), r.report_time, r.user_name, r.date, photo, true);
  if (!tg.ok) fail(502, 'Не ушло в Telegram: ' + tg.error);
  return { ok: true, with_photo: !!photo };
}

async function deptOpen(ctx) {
  const choice = ctx.body.dept;
  const list = choice === 'both' ? ['machines', 'vata'] : isDept(choice) ? [choice] : null;
  if (!list) fail(400, 'Не выбран отдел');
  need(ctx, 'open_dept', 'Вам не разрешено сообщать об открытии отдела');
  const t = await today(ctx), time = await nowTime(ctx);
  if (!ctx.body.force) {
    const { results } = await ctx.db.prepare(
      `SELECT e.dept, e.time, u.name AS user_name FROM dept_events e JOIN users u ON u.id = e.user_id
       WHERE e.date = ? AND e.dept IN (${list.map(() => '?').join(',')})`
    ).bind(t, ...list).all();
    if (results.length) return { ok: false, need_confirm: true, existing: results };
  }
  const out = [];
  for (const dept of list) {
    const tg = await sendReportTg(ctx, dept,
      `<h3>✅ ${DEPTS[dept]} — отдел открыт</h3><table bordered compact><tr><td>🕘 Время</td><td align="right"><b>${time}</b></td></tr><tr><td>👤 Открыл(а)</td><td align="right"><b>${hE(ctx.user.name)}</b></td></tr></table><footer>${fDay(t)}</footer>`,
      `✅ <b>${DEPTS[dept]}: отдел открыт</b>\n\n🕘 ${time}\n👤 ${hE(ctx.user.name)}`, null);
    await ctx.db.prepare('INSERT INTO dept_events (date, dept, user_id, time, tg_ok, tg_error) VALUES (?,?,?,?,?,?)')
      .bind(t, dept, ctx.user.id, time, tg.ok ? 1 : 0, tg.ok ? null : tg.error).run();
    out.push({ dept, tg_ok: tg.ok, tg_error: tg.error || null });
  }
  await logAndBump(ctx, [['dept_open', t, list.map((d) => DEPTS[d]).join(' + ') + ' ' + time, ctx.user.id, null]]);
  await defer(ctx, pushTo(ctx, 'open', { title: 'Отдел открыт', body: `${list.map((d) => DEPTS[d]).join(' и ')} — ${ctx.user.name}, ${time}`, tag: `open-${t}-${list.join('')}`, url: '/?v=rep' }, { except: ctx.user.id }));
  return { ok: true, time, results: out };
}

async function adminReports(ctx) {
  const date = ctx.q.date || (await today(ctx));
  checkDate(date);
  const dept = isDept(ctx.q.dept) ? ctx.q.dept : null;
  let sql = `SELECT r.*, u.name AS user_name FROM reports r JOIN users u ON u.id = r.user_id WHERE r.date = ?`;
  const b = [date];
  if (dept) { sql += ' AND r.dept = ?'; b.push(dept); }
  sql += ' ORDER BY r.id';
  const [rep, opens] = await ctx.db.batch([
    ctx.db.prepare(sql).bind(...b),
    ctx.db.prepare(
      `SELECT e.*, u.name AS user_name FROM dept_events e JOIN users u ON u.id = e.user_id WHERE e.date = ? ORDER BY e.id`
    ).bind(date),
  ]);
  return { date, reports: rep.results.map((r) => ({ ...r, data: JSON.parse(r.data) })), opens: opens.results };
}

async function adminReportDelete(ctx) {
  const id = toInt(ctx.body.id);
  const r = id !== null && await ctx.db.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first();
  if (!r) fail(404, 'Отчёт не найден');
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM reports WHERE id = ?').bind(id),
    historyStmt(ctx, 'report_delete', r.date, `${DEPTS[r.dept]} ${r.report_time}`, r.user_id, null),
    bumpStmt(ctx),
  ]);
  return { ok: true };
}

async function adminTgSend(ctx) {
  const list = ctx.body.dept === 'both' ? ['machines', 'vata'] : isDept(ctx.body.dept) ? [ctx.body.dept] : null;
  if (!list) fail(400, 'Не выбран чат');
  const text = String(ctx.body.text || '').trim();
  if (!text) fail(400, 'Введите текст сообщения');
  if (text.length > 4000) fail(400, 'Сообщение длиннее 4000 символов');
  const errors = [];
  for (const d of list) { const r = await tgText(ctx, d, text); if (!r.ok) errors.push(`${DEPTS[d]}: ${r.error}`); }
  await logAndBump(ctx, [['tg_message', null, list.map((d) => DEPTS[d]).join(' + '), null, errors.length ? errors.join('; ') : null]]);
  if (errors.length) fail(502, 'Не отправлено — ' + errors.join('; '));
  return { ok: true };
}

async function adminTgTest(ctx) {
  const out = {};
  // присылает пример отчёта в каждый чат — сразу видно, как выглядят оформленные отчёты (Rich Message)
  const t = await today(ctx), time = await nowTime(ctx);
  const sample = {
    machines: { cash: 12500, cashless: 8400, promo: 5, period: 35, clients: 140, cartCash: 3000, cartCashless: 1200, cartPeriod: 12, cartClients: 48, raffle: 2, total: 20900, cartTotal: 4200 },
    vata: { cash: 8400, cashless: 12500, cups: 58, total: 20900 },
  };
  for (const d of Object.keys(DEPTS)) {
    const r = await sendReportTg(ctx, d,
      `<p>🔧 <b>Проверка связи</b>: бот подключён к чату «${DEPTS[d]}». Ниже — пример того, как будут выглядеть отчёты (цифры ненастоящие).</p><hr/>` + reportRichHtml(d, sample[d], time, ctx.user.name, t, null, 'пример'),
      `🔧 Проверка связи: бот подключён к чату «${DEPTS[d]}»`, null);
    out[d] = { ok: r.ok, error: r.error, rich: !r.rich_error, rich_error: r.rich_error || null };
  }
  return { ok: true, results: out };
}

// ============================================================
//  ПРОФИЛЬ СОТРУДНИКА: его календарь, серия дней, с кем делил смены
//  График и так виден всей команде, поэтому профиль коллеги открыт всем.
//  Фактические часы и логин видят только сам сотрудник и руководитель.
// ============================================================
async function team(ctx) {
  const t = await today(ctx);
  const from = addDaysIso(t, -30);
  const { results } = await ctx.db.prepare(
    `SELECT u.id, u.name, u.color, u.role,
       (SELECT COUNT(DISTINCT date) FROM shifts s WHERE s.user_id = u.id AND s.date BETWEEN ? AND ?) AS days30,
       (SELECT MIN(date) FROM shifts s WHERE s.user_id = u.id AND s.date >= ?) AS next_date
     FROM users u WHERE u.active = 1 ORDER BY u.name`
  ).bind(from, t, t).all();
  return { users: results, today: t };
}

function addDaysIso(s, n) {
  const d = new Date(s + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function profile(ctx) {
  const uid = toInt(ctx.q.user_id) ?? ctx.user.id;
  const ym = ctx.q.ym;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym || '')) fail(400, 'Месяц указан неверно');
  const full = can(ctx, 'see_hours_all') || can(ctx, 'users') || uid === ctx.user.id;
  const u = await ctx.db.prepare('SELECT id, name, color, role, active, login, created_at FROM users WHERE id = ?').bind(uid).first();
  if (!u || (!u.active && !full)) fail(404, 'Сотрудник не найден');
  const t = await today(ctx);
  const from = ym + '-01', to = ym + '-31';
  const back = addDaysIso(t, -400);
  const [month, days] = await ctx.db.batch([
    // все смены (и коллег тоже) в те дни месяца, когда работал этот сотрудник
    ctx.db.prepare(
      `SELECT s.id, s.date, s.slot_type_id, s.user_id, s.status, s.planned_hours, s.actual_hours, s.start_time, s.end_time,
              s.cut_hours, s.cut_reason, s.dept, u.name AS user_name, u.color AS user_color
       FROM shifts s JOIN users u ON u.id = s.user_id
       WHERE s.date BETWEEN ? AND ? AND s.date IN (SELECT date FROM shifts WHERE user_id = ? AND date BETWEEN ? AND ?)
       ORDER BY s.date, s.start_time`
    ).bind(from, to, uid, from, to),
    ctx.db.prepare('SELECT DISTINCT date FROM shifts WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date DESC').bind(uid, back, t),
  ]);
  // серия «дней подряд»: считаем назад от сегодня (если сегодня ещё не работал — от вчера)
  const worked = new Set(days.results.map((r) => r.date));
  let d = worked.has(t) ? t : addDaysIso(t, -1), streak = 0;
  while (worked.has(d)) { streak++; d = addDaysIso(d, -1); }
  const week = [];
  for (let i = 6; i >= 0; i--) { const x = addDaysIso(t, -i); week.push({ date: x, worked: worked.has(x) }); }
  const shifts = month.results.map((s) => (full || s.user_id === ctx.user.id ? s : { ...s, actual_hours: null, cut_reason: null }));
  const own = shifts.filter((s) => s.user_id === uid);
  const ownDays = {};
  for (const s of own) ownDays[s.date] = (ownDays[s.date] || 0) + 1;
  return {
    user: { id: u.id, name: u.name, color: u.color, role: u.role, active: !!u.active, login: full ? u.login : undefined },
    full, today: t, ym, shifts, streak, week,
    week_count: week.filter((w) => w.worked).length,
    totals: {
      days: Object.keys(ownDays).length,
      shifts: own.length,
      full_days: Object.values(own.reduce((a, s) => ((a[s.date] = (a[s.date] || 0) + s.planned_hours), a), {})).filter((h) => h >= 12).length,
      planned_hours: own.reduce((a, s) => a + s.planned_hours - (s.cut_hours || 0), 0),
      actual_hours: full ? own.filter((s) => s.status === 'closed').reduce((a, s) => a + (s.actual_hours ?? s.planned_hours) - (s.cut_hours || 0), 0) : null,
      cut_hours: own.reduce((a, s) => a + (s.cut_hours || 0), 0),
    },
  };
}

// ============================================================
//  TELEGRAM-БОТ ДЛЯ СОТРУДНИКОВ
//  Бот — «пульт» и уведомления, основное приложение — PWA.
//  Кнопка «Открыть график» открывает PWA прямо внутри Telegram (Mini App).
// ============================================================
const RU_MG = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const RU_WD = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const RU_WDF = ['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const hE = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const dParts = (d) => { const [y, m, dd] = d.split('-').map(Number); return { y, m, dd, wd: new Date(Date.UTC(y, m - 1, dd)).getUTCDay() }; };
const fDay = (d) => { const p = dParts(d); return `${RU_WDF[p.wd]}, ${p.dd} ${RU_MG[p.m - 1]}`; };
const fShort = (d) => { const p = dParts(d); return `${RU_WD[p.wd]} ${p.dd}`; };
const hh = (n) => String(Math.round(n * 100) / 100).replace('.', ',') + ' ч';
const cut = (t) => t.replace(':00', '');

function defer(ctx, p) {
  const safe = Promise.resolve(p).catch((e) => console.error('bot', e));
  if (ctx.ectx && ctx.ectx.waitUntil) ctx.ectx.waitUntil(safe);
  else return safe;
}
function appUrl(ctx, hash = '') {
  const base = (ctx._settings && ctx._settings.tg_webapp_url) || (ctx.url ? ctx.url.origin : '');
  return base + '/' + hash;
}
const openBtn = (ctx, text = '📲 Открыть график', hash = '') => ({ text, web_app: { url: appUrl(ctx, hash) } });
function kbMain(ctx) {
  return { inline_keyboard: [
    [openBtn(ctx)],
    [{ text: '📅 Мои смены', callback_data: 'my' }, { text: '🆓 Свободные', callback_data: 'free' }],
    [{ text: '👥 Кто сегодня', callback_data: 'today' }, openBtn(ctx, '🧾 Отчёт', '?v=rep')],
  ] };
}
async function tgSend(ctx, chat, text, kb) {
  return tgCall(ctx, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: kb });
}
async function tgEdit(ctx, chat, mid, text, kb) {
  const r = await tgCall(ctx, 'editMessageText', { chat_id: chat, message_id: mid, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: kb });
  if (!r.ok && !/not modified/i.test(r.error || '')) return tgSend(ctx, chat, text, kb);
  return r;
}
const tgAnswer = (ctx, id, text, alert) => tgCall(ctx, 'answerCallbackQuery', { callback_query_id: id, text: text || '', show_alert: !!alert });

async function linkedUser(ctx, tgId) {
  return withPerms(ctx, await ctx.db.prepare('SELECT id, name, login, role, color, tg_id, tg_notify, perms, dept FROM users WHERE tg_id = ? AND active = 1').bind(tgId).first());
}
// Владелец: при первом обращении из Telegram получает доступ сам — без логина и пароля
async function ensureOwner(ctx, tu) {
  const oid = await ownerTgId(ctx);
  if (!tu || !oid || String(tu.id) !== oid) return null;
  const linked = await ctx.db.prepare('SELECT id, active, role FROM users WHERE tg_id = ?').bind(tu.id).first();
  if (linked) {
    if (!linked.active || linked.role !== 'admin') await ctx.db.prepare("UPDATE users SET active = 1, role = 'admin' WHERE id = ?").bind(linked.id).run();
    if ((await getSettings(ctx)).owner_user_id !== String(linked.id)) { await ctx.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('owner_user_id', ?)").bind(String(linked.id)).run(); ctx._settings = null; }
    return linkedUser(ctx, tu.id);
  }
  // 1) аккаунт, который уже был за владельцем; 2) самый первый аккаунт системы (созданный при первом запуске),
  // если он ещё не привязан к Telegram; 3) иначе — отдельный новый аккаунт владельца. Чужой аккаунт не захватываем.
  const s = await getSettings(ctx);
  let target = s.owner_user_id ? await ctx.db.prepare('SELECT id FROM users WHERE id = ?').bind(toInt(s.owner_user_id)).first() : null;
  if (!target) {
    const first = await ctx.db.prepare('SELECT id, tg_id FROM users ORDER BY id LIMIT 1').first();
    if (first && !first.tg_id) target = first;
  }
  if (target) {
    await ctx.db.batch([
      ctx.db.prepare('UPDATE users SET tg_id = NULL WHERE tg_id = ?').bind(tu.id),
      ctx.db.prepare("UPDATE users SET tg_id = ?, tg_username = ?, active = 1, role = 'admin' WHERE id = ?").bind(tu.id, tu.username || null, target.id),
    ]);
  } else {
    const { hash, salt } = await hashPassword(toHex(crypto.getRandomValues(new Uint8Array(16))));
    target = await ctx.db.prepare("INSERT INTO users (name, login, pass_hash, salt, role, color, tg_id, tg_username) VALUES (?,?,?,?, 'admin', ?, ?, ?) RETURNING id")
      .bind(cleanName(tu.first_name || 'Владелец'), await freeLogin(ctx, 'owner'), hash, salt, PALETTE[0], tu.id, tu.username || null).first();
  }
  await ctx.db.batch([
    ctx.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('owner_user_id', ?)").bind(String(target.id)),
    ctx.db.prepare("UPDATE settings SET value = CAST(value AS INTEGER) + 1 WHERE key = 'version'"),
  ]);
  ctx._settings = null;
  return linkedUser(ctx, tu.id);
}
// Склейка подряд идущих смен одного человека за день (6 + 6 = 12 ч)
function runsOf(list) {
  const runs = [];
  for (const s of [...list].sort((a, b) => a.start_time.localeCompare(b.start_time))) {
    const r = runs[runs.length - 1];
    if (r && r.user_id === s.user_id && r.end === s.start_time) { r.end = s.end_time; r.hours += s.planned_hours; r.items.push(s); continue; }
    runs.push({ user_id: s.user_id, name: s.user_name, start: s.start_time, end: s.end_time, hours: s.planned_hours, items: [s] });
  }
  return runs;
}

async function viewMy(ctx, note) {
  const t = await today(ctx), to = addDaysIso(t, 13);
  const { results } = await ctx.db.prepare(
    `SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id
     WHERE s.date BETWEEN ? AND ? AND s.date IN (SELECT date FROM shifts WHERE user_id = ? AND date BETWEEN ? AND ?)
     ORDER BY s.date, s.start_time`
  ).bind(t, to, ctx.user.id, t, to).all();
  const byDate = {};
  for (const s of results) (byDate[s.date] = byDate[s.date] || []).push(s);
  let text = (note ? note + '\n\n' : '') + '<b>📅 Ваши смены на 2 недели</b>\n';
  let total = 0, count = 0;
  const buttons = [];
  for (const [date, list] of Object.entries(byDate)) {
    const mine = runsOf(list.filter((s) => s.user_id === ctx.user.id));
    const others = runsOf(list.filter((s) => s.user_id !== ctx.user.id));
    text += `\n<b>${date === t ? 'Сегодня' : fDay(date)}</b>\n`;
    for (const r of mine) {
      total += r.hours; count += r.items.length;
      const big = r.hours >= 12 ? ' 💪' : '';
      text += `▪️ <b>${r.start}–${r.end}</b> · ${hh(r.hours)}${big}${r.items[0].dept === 'machines' ? ' · Машинки' : ''}\n`;
      for (const s of r.items) if (s.status === 'booked') buttons.push({ text: `✖ ${fShort(date)} · ${cut(s.start_time)}–${cut(s.end_time)}`, callback_data: 'x|' + s.id });
    }
    if (others.length) text += `   <i>вместе с: ${others.map((o) => `${hE(o.name)} (${o.start}–${o.end})`).join(', ')}</i>\n`;
  }
  if (!count) text += '\nСмен пока нет. Загляните в свободные 👇\n';
  else text += `\nИтого: <b>${count}</b> ${count === 1 ? 'смена' : count < 5 ? 'смены' : 'смен'} · <b>${hh(total)}</b>`;
  const kb = [];
  for (let i = 0; i < buttons.length && i < 10; i += 2) kb.push(buttons.slice(i, i + 2));
  kb.push([{ text: '🆓 Свободные', callback_data: 'free' }, { text: '🏠 Меню', callback_data: 'menu' }]);
  kb.push([openBtn(ctx)]);
  return { text, kb: { inline_keyboard: kb } };
}

async function viewFree(ctx, note) {
  const t = await today(ctx), to = addDaysIso(t, 6);
  const [slots, taken] = await ctx.db.batch([
    ctx.db.prepare('SELECT * FROM slot_types WHERE active = 1 ORDER BY start_time'),
    ctx.db.prepare('SELECT date, slot_type_id FROM shifts WHERE date BETWEEN ? AND ?').bind(t, to),
  ]);
  const busy = new Set(taken.results.map((x) => x.date + '|' + x.slot_type_id));
  let text = (note ? note + '\n\n' : '') + '<b>🆓 Свободные смены на неделю</b>\n<i>Нажмите на время — смена сразу станет вашей</i>\n';
  const kb = [];
  let any = false;
  for (let i = 0; i < 7; i++) {
    const date = addDaysIso(t, i);
    const free = slots.results.filter((s) => !busy.has(date + '|' + s.id));
    if (!free.length) continue;
    any = true;
    text += `\n<b>${i === 0 ? 'Сегодня' : fDay(date)}</b>: ${free.map((s) => `${s.start_time}–${s.end_time}`).join(', ')}`;
    const row = free.map((s) => ({ text: `${fShort(date)} · ${cut(s.start_time)}–${cut(s.end_time)}`, callback_data: `b|${date}|${s.id}` }));
    if (free.length > 1) {
      const h = free.reduce((a, s) => a + slotHours(s), 0);
      kb.push(row.slice(0, 2));
      if (row.length > 2) kb.push(row.slice(2, 4));
      kb.push([{ text: `💪 Весь день ${fShort(date)} · ${hh(h)}`, callback_data: 'bd|' + date }]);
    } else kb.push(row);
    if (kb.length > 18) break;
  }
  if (!any) text += '\nВсе смены разобраны 🎉';
  kb.push([{ text: '📅 Мои смены', callback_data: 'my' }, { text: '🏠 Меню', callback_data: 'menu' }]);
  return { text, kb: { inline_keyboard: kb } };
}

async function viewToday(ctx) {
  const t = await today(ctx);
  const { results } = await ctx.db.prepare(
    'SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? ORDER BY s.start_time'
  ).bind(t).all();
  const runs = runsOf(results);
  let text = `<b>👥 Сегодня, ${fDay(t).split(', ')[1]}</b>\n\n`;
  text += runs.length ? runs.map((r) => `${r.user_id === ctx.user.id ? '🟢' : '🔵'} <b>${r.start}–${r.end}</b> — ${hE(r.name)}${r.user_id === ctx.user.id ? ' (вы)' : ''}${r.items[0].dept === 'machines' ? ' · Машинки' : ''}`).join('\n') : 'Сегодня никто не записан.';
  return { text, kb: { inline_keyboard: [[{ text: '🆓 Свободные', callback_data: 'free' }, { text: '🏠 Меню', callback_data: 'menu' }], [openBtn(ctx)]] } };
}

function viewMenu(ctx, first) {
  const u = ctx.user;
  const text = `${first ? '✅ <b>Аккаунт привязан!</b>\n\n' : ''}Привет, <b>${hE(u.name)}</b> 👋\n\n` +
    'Здесь можно быстро посмотреть и забрать смены, а всё остальное — в приложении.\n\n' +
    '🔔 Я напомню о смене заранее и сообщу, если вас назначат, снимут или освободится смена.';
  return { text, kb: kbMain(ctx) };
}

async function handleUpdate(ctx, upd) {
  await getSettings(ctx);
  if (upd.message) {
    const m = upd.message, chat = m.chat, text = String(m.text || '').trim();
    if (chat.type !== 'private') {
      if (/^\/chatid\b/.test(text)) await tgSend(ctx, chat.id, `ID этого чата: <code>${chat.id}</code>\nВставьте его в приложении: Управление → Telegram.`);
      return;
    }
    const [cmd, arg] = text.split(/\s+/);
    let user = (await linkedUser(ctx, m.from.id)) || (await ensureOwner(ctx, m.from));
    if (cmd === '/start' && arg && arg.startsWith('link_')) {
      const row = await ctx.db.prepare('SELECT * FROM tg_links WHERE code = ? AND expires > ?').bind(arg.slice(5), Date.now()).first();
      if (!row) return tgSend(ctx, chat.id, '⌛ Ссылка устарела. Откройте приложение → «Мои часы» → «Подключить Telegram» ещё раз.');
      await ctx.db.batch([
        ctx.db.prepare('UPDATE users SET tg_id = NULL, tg_username = NULL WHERE tg_id = ? AND id != ?').bind(m.from.id, row.user_id),
        ctx.db.prepare('UPDATE users SET tg_id = ?, tg_username = ?, tg_notify = 1 WHERE id = ?').bind(m.from.id, m.from.username || null, row.user_id),
        ctx.db.prepare('DELETE FROM tg_links WHERE code = ?').bind(row.code),
        bumpStmt(ctx),
      ]);
      ctx.user = await linkedUser(ctx, m.from.id);
      const v = viewMenu(ctx, true);
      return tgSend(ctx, chat.id, v.text, v.kb);
    }
    if (!user) {
      return tgSend(ctx, chat.id,
        '👋 Это бот графика смен.\n\nЧтобы я узнал вас, откройте приложение и войдите своим логином — аккаунт привяжется сам.',
        { inline_keyboard: [[openBtn(ctx, '📲 Открыть приложение')]] });
    }
    ctx.user = user;
    let v;
    if (cmd === '/my') v = await viewMy(ctx);
    else if (cmd === '/free') v = await viewFree(ctx);
    else if (cmd === '/today') v = await viewToday(ctx);
    else if (cmd === '/app') v = { text: '📲 Нажмите кнопку, чтобы открыть приложение:', kb: { inline_keyboard: [[openBtn(ctx)]] } };
    else v = viewMenu(ctx);
    return tgSend(ctx, chat.id, v.text, v.kb);
  }
  if (upd.callback_query) {
    const q = upd.callback_query;
    const user = (await linkedUser(ctx, q.from.id)) || (await ensureOwner(ctx, q.from));
    if (!user) return tgAnswer(ctx, q.id, 'Сначала откройте приложение и войдите — аккаунт привяжется', true);
    ctx.user = user;
    const chat = q.message && q.message.chat.id, mid = q.message && q.message.message_id;
    const [a, b, c] = String(q.data || '').split('|');
    const show = async (v, toastText) => { await tgAnswer(ctx, q.id, toastText); return tgEdit(ctx, chat, mid, v.text, v.kb); };
    try {
      if (a === 'menu') return show(viewMenu(ctx));
      if (a === 'my') return show(await viewMy(ctx));
      if (a === 'free') return show(await viewFree(ctx));
      if (a === 'today') return show(await viewToday(ctx));
      if (a === 'b' || a === 'bd') {
        const ids = [];
        if (a === 'b') ids.push(Number(c));
        else {
          const [slots, taken] = await ctx.db.batch([
            ctx.db.prepare('SELECT id FROM slot_types WHERE active = 1 ORDER BY start_time'),
            ctx.db.prepare('SELECT slot_type_id FROM shifts WHERE date = ?').bind(b),
          ]);
          const busy = new Set(taken.results.map((x) => x.slot_type_id));
          ids.push(...slots.results.filter((s) => !busy.has(s.id)).map((s) => s.id));
        }
        const done = [];
        for (const id of ids) {
          ctx.body = { date: b, slot_type_id: id }; ctx._settings = null;
          const r = await book(ctx);
          const sl = await getSlot(ctx, id);
          if (!r.already) done.push(`${sl.start_time}–${sl.end_time}`);
        }
        const note = done.length ? `✅ <b>Смена ваша:</b> ${fDay(b)}, ${done.join(' и ')}` : 'Эта смена уже ваша';
        return show(await viewFree(ctx, note), done.length ? '✅ Готово!' : 'Уже ваша');
      }
      if (a === 'x') {
        const s = await getShift(ctx, b);
        if (s.user_id !== user.id) return tgAnswer(ctx, q.id, 'Это не ваша смена', true);
        return show({ text: `❓ <b>Отменить смену?</b>\n\n${fDay(s.date)}\n${s.start_time}–${s.end_time} · ${hh(s.planned_hours)}\n\nОна станет свободной, и её сможет забрать другой сотрудник.`,
          kb: { inline_keyboard: [[{ text: '✖ Да, отменить', callback_data: 'xx|' + s.id }, { text: '← Назад', callback_data: 'my' }]] } });
      }
      if (a === 'xx') {
        const s = await getShift(ctx, b);
        ctx.body = { shift_id: s.id };
        await cancel(ctx);
        return show(await viewMy(ctx, `🗑 Смена ${fShort(s.date)} ${s.start_time}–${s.end_time} отменена`), 'Отменено');
      }
      return tgAnswer(ctx, q.id, '');
    } catch (e) {
      if (e instanceof HttpError) return tgAnswer(ctx, q.id, e.message, true);
      throw e;
    }
  }
}

async function tgWebhook(req, env, ectx, url) {
  const ctx = { db: env.DB, env, url, ectx, body: {}, q: {} };
  const s = await getSettings(ctx);
  if (!s.tg_secret || req.headers.get('x-telegram-bot-api-secret-token') !== s.tg_secret) return new Response('forbidden', { status: 403 });
  let upd; try { upd = await req.json(); } catch { return new Response('ok'); }
  // отвечаем Telegram сразу, обработка — в фоне
  const p = handleUpdate(ctx, upd).catch((e) => console.error('webhook', e));
  if (ectx && ectx.waitUntil) ectx.waitUntil(p); else await p;
  return new Response('ok');
}

// ----- личные уведомления -----
async function notifyUser(ctx, userId, text, extraRows = [], push = null) {
  // системное уведомление PWA — независимо от Telegram
  if (push) await pushTo(ctx, 'mine', push, { userIds: [userId] });
  const u = await ctx.db.prepare('SELECT tg_id, tg_notify FROM users WHERE id = ? AND active = 1').bind(userId).first();
  if (!u || !u.tg_id || !u.tg_notify || !(await tgToken(ctx))) return;
  await getSettings(ctx);
  await tgSend(ctx, u.tg_id, text, { inline_keyboard: [...extraRows, [openBtn(ctx)]] });
}
// Изменения руководителей и тех, кому владелец дал права: пост в группу + важное уведомление PWA всем «главным»
// dept: 'vata' | 'machines' | 'both' — всё о Вате уходит в группу Ваты, всё о Машинках — в группу Машинок
async function announce(ctx, html, push, dept = 'vata') {
  const s = await getSettings(ctx);
  const actor = ctx.user ? ctx.user.id : null;
  const list = dept === 'both' ? [...DEPT_LIST] : [DEPT_LIST.includes(dept) ? dept : 'vata'];
  if (push) await pushTo(ctx, 'admin', push, { except: actor, needPerm: 'shifts' });
  if (s.pub_changes === '0' || !(await tgToken(ctx))) return;
  const sign = ctx.user ? `\n\n<i>${hE(ctx.user.name)}${ctx.user.is_owner ? ' · владелец' : ''}</i>` : '';
  const sent = new Set();
  for (const d of list) {
    // своя группа для изменений, если задана; иначе — группа отчётов этого отдела
    const chat = s['tg_chat_log_' + d] || s['tg_chat_' + d];
    if (!chat || sent.has(chat)) continue;
    sent.add(chat);
    const kb = s.tg_bot_username ? { inline_keyboard: [[{ text: '📲 Открыть график', url: `https://t.me/${s.tg_bot_username}?startapp=${d === 'machines' ? 'm' : 'cal'}` }]] } : undefined;
    await tgSend(ctx, chat, html + sign, kb);
  }
}
async function notifyFreed(ctx, date, start, end, slotId, exceptId, dept = 'vata') {
  const s = await getSettings(ctx);
  const t = await today(ctx);
  if (date < t || date > addDaysIso(t, 14)) return;
  const m = dept === 'machines';
  await pushTo(ctx, 'free', {
    title: m ? 'Машинки: освободилось время' : 'Освободилась смена', body: `${fDay(date)}, ${start}–${end} — успейте забрать`, tag: `free-${dept}-${date}-${slotId}`,
    url: m ? pushLink(date, null, 'machines') : pushLink(date, slotId), actions: m ? undefined : [{ action: 'take', title: 'Забрать' }],
  }, { except: exceptId, needPerm: 'book', dept });
  if (s.notify_free !== '1' || date > addDaysIso(t, 7) || !(await tgToken(ctx))) return;
  const { results } = await ctx.db.prepare(
    'SELECT id, tg_id, role, perms, dept FROM users WHERE active = 1 AND tg_id IS NOT NULL AND tg_notify = 1 AND id != ?'
  ).bind(exceptId || 0).all();
  const oid = await ownerTgId(ctx);
  const text = m
    ? `🆓 <b>Машинки: освободилось время</b>\n\n${fDay(date)}\n<b>${start}–${end}</b> · ${hh(slotHours({ start_time: start, end_time: end }))}\n\n<i>Откройте график и выберите свои часы.</i>`
    : `🆓 <b>Освободилась смена</b>\n\n${fDay(date)}\n<b>${start}–${end}</b> · ${hh(slotHours({ start_time: start, end_time: end }))}\n\n<i>Кто первый нажмёт — того и смена.</i>`;
  for (const u of results.filter((x) => deptsOf(x, oid).includes(dept))) {
    await tgSend(ctx, u.tg_id, text, { inline_keyboard: m ? [[openBtn(ctx, '📲 Выбрать часы', '?v=cal&dept=machines&d=' + date)]] : [[{ text: '✋ Забрать смену', callback_data: `b|${date}|${slotId}` }], [openBtn(ctx)]] });
  }
}

// ----- напоминания по расписанию (Cron Trigger) -----
async function claim(ctx, key) {
  const r = await ctx.db.prepare('INSERT INTO notify_log (key, created) VALUES (?, ?) ON CONFLICT(key) DO NOTHING RETURNING key').bind(key, Date.now()).first();
  return !!r;
}
async function runReminders(ctx) {
  const s = await getSettings(ctx);
  const hasTg = !!(await tgToken(ctx));
  const t = await today(ctx), now = await nowTime(ctx), nowM = toMin(now);
  let sent = 0;
  const lead = Number(s.remind_before || 0);
  const tgOk = (r) => hasTg && r.tg_id && r.tg_notify;
  if (lead > 0) {
    const all = (await ctx.db.prepare(
      `SELECT s.*, u.name AS user_name, u.tg_id, u.tg_notify FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? AND u.active = 1 ORDER BY s.start_time`
    ).bind(t).all()).results;
    for (const r of all) {
      const diff = toMin(r.start_time) - nowM;
      if (diff <= 0 || diff > lead) continue;
      // вторая половина 12-часовой смены — человек уже на работе, не напоминаем
      if (all.some((x) => x.user_id === r.user_id && x.end_time === r.start_time)) continue;
      if (!(await claim(ctx, 'rem:' + r.id))) continue;
      const run = runsOf(all.filter((x) => x.user_id === r.user_id)).find((x) => x.start === r.start_time);
      const mates = runsOf(all.filter((x) => x.user_id !== r.user_id));
      const p = await pushTo(ctx, 'remind', { title: `Скоро смена — через ${diff} мин`, body: `Сегодня ${run.start}–${run.end}${mates.length ? ' · вместе с ' + mates.map((x) => x.name).join(', ') : ''}`, tag: 'remind-' + r.id, url: '/?v=rep' }, { userIds: [r.user_id] });
      sent += p.sent;
      if (tgOk(r)) {
        await tgSend(ctx, r.tg_id,
          `⏰ <b>Скоро смена</b> — через ${diff} мин\n\nСегодня <b>${run.start}–${run.end}</b> · ${hh(run.hours)}` +
          (mates.length ? `\n👥 Вместе с: ${mates.map((x) => `${hE(x.name)} (${x.start}–${x.end})`).join(', ')}` : '') +
          '\n\nНе забудьте открыть отдел и отправить отчёт 🧾',
          { inline_keyboard: [[openBtn(ctx, '🧾 Отчёт', '?v=rep'), openBtn(ctx)]] });
        sent++;
      }
    }
  }
  if (s.remind_evening && now >= s.remind_evening) {
    const tm = addDaysIso(t, 1);
    const { results } = await ctx.db.prepare(
      `SELECT s.*, u.tg_id, u.tg_notify, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? AND u.active = 1`
    ).bind(tm).all();
    const byUser = {};
    for (const r of results) (byUser[r.user_id] = byUser[r.user_id] || []).push(r);
    for (const [uid, list] of Object.entries(byUser)) {
      if (!(await claim(ctx, `eve:${uid}:${tm}`))) continue;
      const runs = runsOf(list);
      const p = await pushTo(ctx, 'remind', { title: 'Завтра у вас смена', body: `${fDay(tm)}: ${runs.map((r) => `${r.start}–${r.end}`).join(', ')}`, tag: 'eve-' + tm, url: pushLink(tm) }, { userIds: [Number(uid)] });
      sent += p.sent;
      if (tgOk(list[0])) {
        await tgSend(ctx, list[0].tg_id, `🌙 <b>Завтра у вас смена</b>\n\n${fDay(tm)}\n${runs.map((r) => `▪️ <b>${r.start}–${r.end}</b> · ${hh(r.hours)}`).join('\n')}`,
          { inline_keyboard: [[{ text: '📅 Мои смены', callback_data: 'my' }, openBtn(ctx)]] });
        sent++;
      }
    }
  }
  await ctx.db.prepare('DELETE FROM notify_log WHERE created < ?').bind(Date.now() - 4 * 86400000).run();
  return { sent, now };
}

// ----- привязка аккаунта и вход в Mini App -----
async function hmac(keyBytes, msg) {
  const k = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, typeof msg === 'string' ? enc.encode(msg) : msg));
}
// Проверка подписи данных, которые Telegram передаёт в Mini App (защита от подделки входа)
async function verifyInitData(ctx, initData) {
  const token = await tgToken(ctx);
  if (!token || typeof initData !== 'string' || initData.length > 4096) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get('hash'); if (!hash) return null;
  p.delete('hash');
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = await hmac(enc.encode('WebAppData'), token);
  if (!safeEqual(toHex(await hmac(secret, dcs)), hash)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400) return null;
  try { return JSON.parse(p.get('user')); } catch { return null; }
}
async function tgWebappAuth(ctx) {
  const tu = await verifyInitData(ctx, ctx.body.initData);
  if (!tu) fail(401, 'Не удалось проверить вход через Telegram');
  await ensureOwner(ctx, tu);
  const u = await ctx.db.prepare('SELECT id FROM users WHERE tg_id = ? AND active = 1').bind(tu.id).first();
  if (!u) return json({ ok: false, linked: false, first_name: tu.first_name || '' });
  const { token, cookie } = await createSession(ctx, u.id);
  return json({ ok: true, token }, 200, { 'set-cookie': cookie });
}
async function tgWebappLink(ctx) {
  const tu = await verifyInitData(ctx, ctx.body.initData);
  if (!tu) fail(401, 'Не удалось проверить Telegram');
  await ctx.db.batch([
    ctx.db.prepare('UPDATE users SET tg_id = NULL, tg_username = NULL WHERE tg_id = ? AND id != ?').bind(tu.id, ctx.user.id),
    ctx.db.prepare('UPDATE users SET tg_id = ?, tg_username = ? WHERE id = ?').bind(tu.id, tu.username || null, ctx.user.id),
    bumpStmt(ctx),
  ]);
  return { ok: true };
}
async function tgLinkCode(ctx) {
  const s = await getSettings(ctx);
  if (!s.tg_bot_username) fail(400, 'Руководитель ещё не подключил бота');
  const code = toHex(crypto.getRandomValues(new Uint8Array(12)));
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM tg_links WHERE expires < ? OR user_id = ?').bind(Date.now(), ctx.user.id),
    ctx.db.prepare('INSERT INTO tg_links (code, user_id, expires) VALUES (?,?,?)').bind(code, ctx.user.id, Date.now() + 15 * 60000),
  ]);
  return { url: `https://t.me/${s.tg_bot_username}?start=link_${code}` };
}
async function tgUnlink(ctx) {
  await ctx.db.batch([ctx.db.prepare('UPDATE users SET tg_id = NULL, tg_username = NULL WHERE id = ?').bind(ctx.user.id), bumpStmt(ctx)]);
  return { ok: true };
}
async function tgNotifyToggle(ctx) {
  await ctx.db.prepare('UPDATE users SET tg_notify = ? WHERE id = ?').bind(ctx.body.on ? 1 : 0, ctx.user.id).run();
  return { ok: true };
}

async function adminBotSetup(ctx) {
  if (!(await tgToken(ctx))) fail(400, 'Сначала сохраните токен бота');
  const me = await tgCall(ctx, 'getMe', {});
  if (!me.ok) fail(502, 'Telegram не принял токен: ' + me.error);
  const s = await getSettings(ctx);
  const secret = s.tg_secret || toHex(crypto.getRandomValues(new Uint8Array(24)));
  const base = ctx.url.origin;
  const wh = await tgCall(ctx, 'setWebhook', { url: base + '/tg/webhook', secret_token: secret, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  if (!wh.ok) fail(502, 'Не удалось подключить вебхук: ' + wh.error);
  await tgCall(ctx, 'setMyCommands', { commands: [
    { command: 'my', description: '📅 Мои смены' }, { command: 'free', description: '🆓 Свободные смены' },
    { command: 'today', description: '👥 Кто сегодня работает' }, { command: 'app', description: '📲 Открыть приложение' },
  ] });
  await tgCall(ctx, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'График', web_app: { url: base + '/' } } });
  await tgCall(ctx, 'setMyDescription', { description: 'График смен и отчёты. Забирайте смены, получайте напоминания и открывайте приложение прямо в Telegram.' });
  await tgCall(ctx, 'setMyShortDescription', { short_description: 'График смен: забрать смену, напоминания, отчёты' });
  const put = (k, v) => ctx.db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, v);
  await ctx.db.batch([
    put('tg_bot_username', me.result.username), put('tg_secret', secret), put('tg_webapp_url', base),
    historyStmt(ctx, 'admin_settings', null, null, null, 'бот подключён: @' + me.result.username), bumpStmt(ctx),
  ]);
  return { ok: true, username: me.result.username, url: base };
}
async function adminCronRun(ctx) { return runReminders(ctx); }
async function adminBotStatus(ctx) {
  const s = await getSettings(ctx);
  const { results } = await ctx.db.prepare('SELECT id, name, color, tg_username, tg_notify FROM users WHERE active = 1 AND tg_id IS NOT NULL ORDER BY name').all();
  const total = await ctx.db.prepare('SELECT COUNT(*) AS c FROM users WHERE active = 1').first();
  return { username: s.tg_bot_username || '', webapp_url: s.tg_webapp_url || '', linked: results, total: total.c,
    remind_before: s.remind_before, remind_evening: s.remind_evening, notify_free: s.notify_free === '1' };
}

// ============================================================
//  СИСТЕМНЫЕ УВЕДОМЛЕНИЯ PWA (Web Push)
//  Стандарт: VAPID (RFC 8292) + шифрование aes128gcm (RFC 8291). Всё на WebCrypto, без внешних сервисов.
// ============================================================
const PUSH_TYPES = {
  taken: 'Кто-то взял смену',
  free: 'Освободилась смена',
  open: 'Отдел открыт',
  mine: 'Меня назначили, сняли или перенесли',
  remind: 'Напоминание перед сменой',
  admin: 'Изменения графика (для главных)',
};
const PUSH_DEFAULT = { taken: 1, free: 1, open: 1, mine: 1, remind: 1, admin: 1 };
const b64u = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const ub64u = (str) => { const s = String(str).replace(/-/g, '+').replace(/_/g, '/'); const p = s + '='.repeat((4 - (s.length % 4)) % 4); return Uint8Array.from(atob(p), (c) => c.charCodeAt(0)); };
const concat = (...parts) => { const n = parts.reduce((a, p) => a + p.length, 0); const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
const prefsOf = (u) => { try { return { ...PUSH_DEFAULT, ...(JSON.parse(u.notif || '{}') || {}) }; } catch { return { ...PUSH_DEFAULT }; } };

let vapidCache = null;
async function vapid(ctx) {
  if (vapidCache) return vapidCache;
  let s = await getSettings(ctx);
  if (!s.vapid_pub || !s.vapid_priv) {
    // ключи создаются один раз при первом использовании и хранятся в базе
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
    const priv = JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey));
    await ctx.db.batch([
      ctx.db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid_pub', ?)").bind(pub),
      ctx.db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid_priv', ?)").bind(priv),
    ]);
    ctx._settings = null; s = await getSettings(ctx);
  }
  const key = await crypto.subtle.importKey('jwk', JSON.parse(s.vapid_priv), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  vapidCache = { pub: s.vapid_pub, key };
  return vapidCache;
}
async function vapidHeader(ctx, endpoint) {
  const v = await vapid(ctx);
  const aud = new URL(endpoint).origin;
  const host = ctx.url ? ctx.url.hostname : 'example.com';
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:noreply@' + host })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${v.pub}`;
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
// Шифрование содержимого уведомления ключом конкретного устройства (RFC 8291)
async function encryptPush(sub, text) {
  const uaPub = ub64u(sub.p256dh), auth = ub64u(sub.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const peer = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, concat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // размер записи 4096
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
async function sendPush(ctx, sub, payload) {
  try {
    const body = await encryptPush(sub, JSON.stringify(payload));
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await vapidHeader(ctx, sub.endpoint), Topic: (payload.tag || 'shift').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'shift' },
      body,
    });
    if (res.status === 404 || res.status === 410) { await ctx.db.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(sub.endpoint).run(); return { ok: false, gone: true }; }
    if (!res.ok) { await ctx.db.prepare('UPDATE push_subs SET fails = fails + 1 WHERE endpoint = ?').bind(sub.endpoint).run(); return { ok: false, status: res.status }; }
    await ctx.db.prepare('UPDATE push_subs SET last_ok = ?, fails = 0 WHERE endpoint = ?').bind(Date.now(), sub.endpoint).run();
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
// Разослать уведомление типа type людям из списка (или всем, кроме except), учитывая их настройки
async function pushTo(ctx, type, payload, { userIds = null, except = null, needPerm = null, dept = null } = {}) {
  let sql = `SELECT p.*, u.notif, u.role, u.perms, u.tg_id, u.dept FROM push_subs p JOIN users u ON u.id = p.user_id WHERE u.active = 1`;
  const b = [];
  if (userIds) { if (!userIds.length) return { sent: 0 }; sql += ` AND u.id IN (${userIds.map(() => '?').join(',')})`; b.push(...userIds); }
  if (except) { sql += ' AND u.id != ?'; b.push(except); }
  const { results } = await ctx.db.prepare(sql).bind(...b).all();
  const oid = needPerm || dept ? await ownerTgId(ctx) : '';
  const list = results.filter((r) => prefsOf(r)[type] && (!needPerm || permsFrom(r, oid).includes(needPerm)) && (!dept || deptsOf(r, oid).includes(dept)));
  const out = await Promise.all(list.map((r) => sendPush(ctx, r, { ...payload, type })));
  return { sent: out.filter((x) => x.ok).length, failed: out.filter((x) => !x.ok).length };
}
const pushLink = (date, slot, dept) => `/?v=cal&d=${date}${slot ? '&s=' + slot : ''}${dept === 'machines' ? '&dept=machines' : ''}`;

async function pushInfo(ctx) {
  const v = await vapid(ctx);
  const s = await getSettings(ctx);
  const u = await ctx.db.prepare('SELECT notif FROM users WHERE id = ?').bind(ctx.user.id).first();
  const dev = await ctx.db.prepare('SELECT COUNT(*) AS c FROM push_subs WHERE user_id = ?').bind(ctx.user.id).first();
  const types = { ...PUSH_TYPES };
  if (!can(ctx, 'shifts')) delete types.admin;
  return { key: v.pub, required: s.push_required === '1', prefs: prefsOf(u || {}), types, devices: dev.c };
}
async function pushSubscribe(ctx) {
  const ep = String(ctx.body.endpoint || ''), k = ctx.body.keys || {};
  if (!/^https:\/\/[^\s]{10,900}$/.test(ep)) fail(400, 'Неверный адрес подписки');
  let okKeys = false;
  try { okKeys = ub64u(k.p256dh).length === 65 && ub64u(k.auth).length === 16; } catch {}
  if (!okKeys) fail(400, 'Неверные ключи подписки');
  await ctx.db.prepare(
    `INSERT INTO push_subs (endpoint, user_id, p256dh, auth, created, ua) VALUES (?,?,?,?,?,?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, fails = 0`
  ).bind(ep, ctx.user.id, k.p256dh, k.auth, Date.now(), String(ctx.req.headers.get('user-agent') || '').slice(0, 200)).run();
  return { ok: true };
}
async function pushUnsubscribe(ctx) {
  await ctx.db.prepare('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?').bind(String(ctx.body.endpoint || ''), ctx.user.id).run();
  return { ok: true };
}
async function pushPrefs(ctx) {
  const p = {};
  for (const k of Object.keys(PUSH_TYPES)) p[k] = ctx.body[k] === undefined ? 1 : ctx.body[k] ? 1 : 0;
  await ctx.db.prepare('UPDATE users SET notif = ? WHERE id = ?').bind(JSON.stringify(p), ctx.user.id).run();
  return { ok: true, prefs: p };
}
async function pushTest(ctx) {
  const { results } = await ctx.db.prepare('SELECT * FROM push_subs WHERE user_id = ?').bind(ctx.user.id).all();
  const out = await Promise.all(results.map((r) => sendPush(ctx, r, { title: 'Уведомления работают', body: `${ctx.user.name}, так будут выглядеть уведомления о сменах`, tag: 'test', url: '/?v=me' })));
  return { sent: out.filter((x) => x.ok).length, failed: out.filter((x) => !x.ok).length, devices: results.length };
}

// ---------- маршруты ----------
const ROUTES = {
  'GET me': { fn: async (c) => ({ user: c.user, today: await today(c), perms_catalog: PERMS }) },
  'GET month': { fn: monthData },
  'GET version': { fn: version },
  'POST book': { fn: book },
  'POST cancel': { fn: cancel },
  'GET stats': { fn: stats },
  'GET shifts': { fn: shiftsList },
  'GET history': { fn: myHistory },
  'GET profile': { fn: profile },
  'GET team': { fn: team },
  'POST admin/assign': { fn: adminAssign, perm: 'shifts' },
  'POST admin/move': { fn: adminMove, perm: 'shifts' },
  'POST admin/remove': { fn: adminRemove, perm: 'shifts' },
  'POST admin/close': { fn: adminClose, perm: 'shifts' },
  'POST admin/reopen': { fn: adminReopen, perm: 'shifts' },
  'POST shifts/cut': { fn: shiftCut, perm: 'cut' },
  'POST export/upload': { fn: exportUpload },
  'POST export/send': { fn: exportSend },
  'GET mmonth': { fn: mMonth },
  'POST mbook': { fn: mBook },
  'POST admin/massign': { fn: mAssign, perm: 'shifts' },
  'POST admin/mupdate': { fn: mUpdate, perm: 'shifts' },
  'POST admin/close-past': { fn: adminClosePast, perm: 'shifts' },
  'GET admin/overview': { fn: adminOverview, perm: ['shifts', 'settings'] },
  'POST admin/settings': { fn: adminSettings, perm: 'settings' },
  'GET admin/history': { fn: adminHistory, perm: ['users', 'shifts'] },
  'GET admin/users': { fn: adminUsers, perm: ['users', 'shifts', 'see_hours_all'] },
  'POST admin/users/create': { fn: adminUserCreate, perm: 'users' },
  'POST admin/users/update': { fn: adminUserUpdate, perm: 'users' },
  'POST admin/users/delete': { fn: adminUserDelete, perm: 'users' },
  'POST admin/invites/create': { fn: adminInviteCreate, perm: 'users' },
  'POST admin/invites/revoke': { fn: adminInviteRevoke, perm: 'users' },
  'POST admin/slots/create': { fn: adminSlotCreate, perm: 'settings' },
  'POST admin/slots/update': { fn: adminSlotUpdate, perm: 'settings' },
  'POST admin/slots/delete': { fn: adminSlotDelete, perm: 'settings' },
  'GET reports/context': { fn: reportContext },
  'POST reports/send': { fn: reportSend },
  'GET reports/status': { fn: reportStatus },
  'POST reports/resend': { fn: reportResend },
  'POST dept/open': { fn: deptOpen },
  'GET admin/reports': { fn: adminReports, perm: 'reports_view' },
  'POST admin/reports/delete': { fn: adminReportDelete, perm: 'reports_view' },
  'POST admin/tg/send': { fn: adminTgSend, perm: 'settings' },
  'POST admin/tg/test': { fn: adminTgTest, perm: 'settings' },
  'POST admin/bot/setup': { fn: adminBotSetup, perm: 'settings' },
  'GET admin/bot/status': { fn: adminBotStatus, perm: 'settings' },
  'POST admin/bot/run-reminders': { fn: adminCronRun, perm: 'settings' },
  'POST tg/link-code': { fn: tgLinkCode },
  'POST tg/unlink': { fn: tgUnlink },
  'POST tg/notify': { fn: tgNotifyToggle },
  'POST tg/webapp-link': { fn: tgWebappLink },
  'GET push/info': { fn: pushInfo },
  'POST push/subscribe': { fn: pushSubscribe },
  'POST push/unsubscribe': { fn: pushUnsubscribe },
  'POST push/prefs': { fn: pushPrefs },
  'POST push/test': { fn: pushTest },
};

async function handleApi(req, env, url, ectx) {
  const ctx = { db: env.DB, env, req, url, ectx, body: {}, files: {}, q: Object.fromEntries(url.searchParams) };
  const path = url.pathname.slice(5).replace(/\/+$/, '');
  const method = req.method;
  try {
    if (method !== 'GET') {
      const ct = req.headers.get('content-type') || '';
      if (ct.includes('multipart/form-data') && (path === 'reports/send' || path === 'export/upload')) {
        // Отчёт с фото. Защита от подделки: запрос должен прийти с этого же сайта.
        if (req.headers.get('origin') !== url.origin) fail(403, 'Запрос с чужого сайта');
        const fd = await req.formData();
        for (const [k, v] of fd.entries()) {
          if (typeof v === 'string') ctx.body[k] = v;
          else ctx.files[k] = v;
        }
      } else {
        // Защита от подделки запросов с чужих сайтов: только JSON
        if (!ct.includes('application/json')) fail(415, 'Нужен JSON');
        try { ctx.body = (await req.json()) || {}; } catch { ctx.body = {}; }
      }
    }
    if (method === 'GET' && path === 'state') return json(await stateInfo(ctx));
    if (method === 'POST' && path === 'setup') return await setup(ctx);
    if (method === 'POST' && path === 'login') return await login(ctx);
    if (method === 'POST' && path === 'tg/webapp-auth') return await tgWebappAuth(ctx);
    if (method === 'GET' && path === 'invite') return json(await inviteInfo(ctx));
    if (method === 'POST' && path === 'invite/accept') return await inviteAccept(ctx);
    const user = await auth(ctx);
    if (!user) fail(401, 'Нужно войти');
    ctx.user = user;
    if (method === 'POST' && path === 'logout') return await logout(ctx);
    const r = ROUTES[method + ' ' + path];
    if (!r) fail(404, 'Неизвестный запрос');
    if (r.perm) { const ps = [].concat(r.perm); if (!ps.some((x) => user.perms.includes(x))) fail(403, 'Недостаточно прав'); }
    return json(await r.fn(ctx));
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Ошибка сервера: ' + (e.message || e) }, 500);
  }
}

// ============================================================
//  PWA: манифест, иконки, service worker
// ============================================================
const ICONS = {"apple-touch-icon":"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","icon-192":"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","icon-512":"iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAYAAAD0eNT6AAAABmJLR0QA/wD/AP+gvaeTAAAgAElEQVR4nOzdeYAcVbk+/qequ2fNnkBCErKxr2HLZb+yJCyCKEskAUFl0Z+KegERRa9fRFCuCoLodQVJIAQCAoICVxaRfd/3QHYgQPaZnq276/z+mOnJzNSpqvdUL1XV8zz/MKlz3vPWDDP9OVPd02WBiV0On6dGOyo3BbCn2MqaCDijAWu0A4y2gC0AawyghgCwAQzvKasD0AwAauCCrgP6BE7zWFi4vKs0TJ3552ZwjppJoT43AMqoUGk+MjuByn9+fc4x5BdFWyZYS9xuwIlV5/9dQL+A/6Ehv03Cf26iYveEAUeyALp6BjYCcAC0ANZaC84njmWttRTWWspaW7CxKqXU0oLKL3v9vOHrQp42U6FYUZ/AYM0h/1Lp1FJsj1RhNyhrOpS1Myw1DcAUKDW0pB9w3wPCOuHCxF9TR/xlvYh/qAYR4y8+Ec3wJgDLACyBhTcA6xWowitjNg5Z/PDFVj7ozJjyhxuAakQpa+YN2FE5hQMsWAcqYDqAXQDUa+aW9gPue0BYJ1yY+GvqiL+sF/EP1SDB+PtN7ATwOhRegoUnYDlPvPZfQ96CZYX9dBlhuAGoQC6+WNmPTMU+tuMcpizrQEDtD2B0YCHxNzmFwAriT/xDLiOvEx0k/pKJA/65FsATUOpxpKyHXt/Q9Dwuthzp0ows3ACUKYfcpMZkOguHKsuaqYDPANjKaAHib3IKgRXEn/iHXEZeJzpI/CUTg+vUGsuy/qWAB/Jd+PvbFzZ/IG3FeIcbgBJy2J/VZDvtzLagZitY+wCww+FI/A1OIbCC+BP/kMvI60QHib9kogD/gQccBTwL4FYrlbr19W83rpC2ZvqHGwDDHHKjmpgpOCcqpWYD1gF9v4bEX78W8Xd3If6hpvRMJP6iJWoT/81HNg+9AahbU3Zm/qvnNiyRngrDDYAosxepug0dhc8qZZ8OpY4GkBo4h/jr1yL+7i7EP9SUnonEX7TE4MG/bxwoPKQs3NBiNd+66jyrXXpqgzXcAPjk8HlqewvOGQC+DGBLr+9Y4q9fi/i7uxD/UFN6JhJ/0RKDE/+BWQ9L3aoKuObNC4a+JqoYhOEGYGCUsg6bXzjKhn0eoA7v/RoRf3mIv7YL8Q81pWci8RctQfwH1ikoPKiAX751fvM/+aeF/cMNQE9mL1J169sKc2BZFwDYtd8g8ZeH+Gu7EP9QU3omEn/REsTffyULi+Hgty128x/59EB3Bv0G4JBFaki6wzkHCt8GMM41gfjLQ/y1XYh/qCk9E4m/aAniL++l8CEUfpVB8/++coGVNVu5tjJoNwCzF6m6jW3OlxwLP9bCD+JvFOKv7UL8Q03pmUj8RUsQf3mv/oNroPDLllTzrwfrFYFBtwEowq8s/EgBEzwnEn95iL+2C/EPNaVnIvEXLUH85b28H9M/thSubM82X73sYqvDrGOyM6g2AEfMz39GwboKCtNCfqOYh/ibnEJgBfEn/iGXkdeJDhJ/ycS4499vyMIKC/jvN88fMt+sc3IzKDYAM+ernSylfgWoIxF+l2ge4m9yCoEVxJ/4h1xGXic6SPwlExOFf//8y7Fw7jvnD3nZ7CySl5reABx9ndoil3YutRTOLL55D/F3HyD+mjriL+tF/EM1IP6xxb+YggX1J9WlfvjWRcPWmp1RclKzG4BZ8/OzoazfAtiieIz4uw8Qf00d8Zf1Iv6hGhD/2OPfd8Y6AN9/6ztD/2h2ZslIzW0AZl2rxquU+q1lqc/1PU783QeIv6aO+Mt6Ef9QDYh/ovDv/dCCuhdW5mtvfqdxucEpxj41swG4+GJlPzHFOUdZuAzAkL5jxN99gPhr6oi/rBfxD9WA+CcT/z4ftljARW99Z8hva+UdBWtiA3D4TWqsnVN/AdTRA8eIv/sA8dfUEX9ZL+IfqgHxTzz+ffOQSqVOf+e8pvcDl4x57KhPoNTMnJ8/wc45rxN/2cLEX1NH/GW9iH+oBsS/pvAHgMOsQuG17X/RMidw2ZgnsVcA9l+kGod0OJdD4Vu6ceLvPkD8NXXEX9aL+IdqQPxrDv+BtTekmzq+/vo3tmwVTY9ZErkB6P67fud2ADvqxom/+wDx19QRf1kv4h+qAfGvdfy7YwFvKEed8PaFw942KItFEvcUwKzr88dZcJ4k/vKFib+mjvjLehH/UA2I/+DAv2f+zrCtZ3f4ZctJhqWRJzFXAGYvUqkN7c5lAL7rdd7E332A+GvqiL+sF/EP1YD4Dx78B9Qpy8E1W7UPOf/hi618yKWqmkRsAI5ZoEZ25dWtgDrcaw7xdx8g/po64i/rRfxDNSD+gxb/3g8s4J+dmfzJy84duSHkklVL7DcAR8xXU5Vy/gFgJ685xN99gPhr6oi/rBfxD9WA+BP/PnnDLuSPeev7I5eFXLoqifVrAI6cp/5DOc6TxN9sYeKvqSP+sl7EP1QD4k/8B2RnJ5V+cvtfZmeEXL4qie0GYNa8/PEOnH/BwlivOcTffYD4a+qIv6wX8Q/VgPgTf4+Mg6P+tcMvNn02ZJuKJ5YbgFnzCl8FrNsANHnNIf7uA8RfU0f8Zb2If6gGxJ/4B8xuVsr66/Y/33RWyHYVTew2ALPmF74B4Hd+50b83QeIv6aO+Mt6Ef9QDYg/8RcmpWD9cduft54bsm3FEqsNwKx5hQuh8Bu/FycSf/cB4q+pI/6yXsQ/VAPiT/wN6ywL6srtf9F6ecj2FUlsNgCzri/8GIDvF4f4uw8Qf00d8Zf1Iv6hGhB/4m9cV/y3UhfGaRMQiz8DnDW/8FMofN9vDvF3HyD+mjriL+tF/EM1IP7E37hOE8tRv3rne8POC3lKZUvkVwBmzSv8N/E3X5j4a+qIv6wX8Q/VgPgTf+M67aCCsnDu9j/fdFHI0ypbIr0CcMT1hW8pC1f7zSH+7gPEX1NH/GW9iH+oBsSf+BvXaQddX/gLFn9v2C8NT61siWwDMPP6/Jcty7qWL/gzW5j4a+qIv6wX8Q/VgPgTf+M67aD+u9axrP/vve8O/aNZp/Ikkg3AEfPyxypYdwJIec0h/u4DxF9TR/xlvYh/qAbEn/gb12kH9aM9Rx0FnPjehcPuNOtYeqq+AZg1X+0D5TwMoNlrDvF3HyD+mjriL+tF/EM1IP7E37hOO+iLfzHtgDrs3QuHP2XWubRUdQNwxHw1VTnOk3x7X7OFib+mjvjLehH/UA2IP/E3rtMOivAvZnUhVdhv6XdGLjc7g/Cp2l8BzPyDGq6UcxfxN1uY+GvqiL+sF/EP1YD4E3/jOu2gEf4AMC5VSN076WcbRpqdRfhUZQMwe5FKWQ3qrwB29ZpD/N0HiL+mjvjLehH/UA2IP/E3rtMOGuNfzE51VupmLFKer48rZ6qyAVjf7vwMUId7jRN/9wHir6kj/rJexD9UA+JP/I3rtIOh8e+OpY7YdknLJWZnFC4Vfw3AETfkP6cc63avXsTffYD4a+qIv6wX8Q/VgPgTf+M67WCJ+G8uUJayZi/+/tC/mpaapKIbgKNuUDsUHOcZAMN048TffYD4a+qIv6wX8Q/VgPgTf+M67WDZ8C/+p8W2rH0XXzj0TdMlpKnYUwCHLFJDCo5zJ/GXL0z8NXXEX9aL+IdqQPyJv3GddrDs+APAUEepW8df/EGT6TLSVGwDkG53rgawo26M+LsPEH9NHfGX9SL+oRoQf+JvXKcdrAj+xezS2Nh8helS0lTkKYBZ8/LHA9btujHi7z5A/DV1xF/Wi/iHakD8ib9xnXawovj3xgI+9+73hv3NdNmglH0DcNg8NSEF52UAoweOEX/3AeKvqSP+sl7EP1QD4k/8jeu0g9XBvydr8oXU7st/0Pyh6fJ+KetTABdfrOwU1DziL1uY+GvqiL+sF/EP1YD4E3/jOu1gVfEHgDGZlDMPSpX1l/aybgCemOKco/t7f+LvPkD8NXXEX9aL+IdqQPyJv3GddrDq+PfMU7O2/Xnr10zb+KVsu4mZ89UkSzmvAxjS9zjxdx8g/po64i/rRfxDNSD+xN+4TjsYDf59sgn59K7v/bBppXmpO2W7AmA56jfEP3hh4q+pI/6yXsQ/VAPiT/yN67SDkeMPAMNUJv/7cKXulGUDMGt+/jRY6jN9jxF/9wHir6kj/rJexD9UA+JP/I3rtIOxwL/4ffnpqZe3fD7kEv1S8lMAR1+ntsinnDcAjCkeI/7uA8RfU0f8Zb2If6gGxJ/4G9dpB2OE/+Z/fNRVr3Zedd7wdSGXA8pxBaCQci4j/v4LE39NHfGX9SL+oRoQf+JvXKcdjCX+ADC2rgMl3zCopCsAR96gpjuO8zyAFEJ+oxB//VrE392F+Iea0jOR+IuWIP7yXsTfqEkZ8S/+owArteeS7w15NeTSpV0BcJS6ivgTf5MQf2Ev4h+qAfEn/sZ12sHY4w8AKSjnqpBLA6VsAGZenz8RSh3iOq+BIf7yEH9tF+IfakrPROIvWoL4y3sRf6MmFcK/+PFhUy/f1O8F+CYJ9RTA0b9W9fkRzhtQmEb83QeIv6aO+Mt6Ef9QDYg/8Teu0w4mCf/eLB45atguz3/Vypn2CXUFIDfcOZv46w8Qf00d8Zf1Iv6hGhB/4m9cpx1MJP4AsN2GdRu/HKaX8RWAQ/6iGjK2864CJnhOIv7yEH9tF+IfakrPROIvWoL4y3sRf6MmVcS/OPpBrn7YtqvOs9pN+hlfAciknG8Qf/cB4q+pI/6yXsQ/VAPiT/yN67SDiccfAMZnujadZdrT6ArAEfNVs6OcJQC29DsT4WH/EH+TUwisIP7EP+Qy8jrRQeIvmUj8fVYj/l6jqzs7s9t8cPH4NmlfoysADpxvEv/+B4i/po74y3oR/1ANiD/xN67TDtYU/gAwrr5+iNHdAsVXAI7+tarPDXeWARgnOROfw/4h/ianEFhB/Il/yGXkdaKDxF8ykfj7rEb8JaMfNHUOm/r6xVaXpL/4CkDXiMIXiP/mA8RfU0f8Zb2If6gGxJ/4G9dpB2sWf0BhfLauZa70HGQbAKUsW1nnSs+E+OvXIv7uLsQ/1JSeicRftATxl/ci/kZNYoY/AMCC8x0oJbq6L9oAzLqhcLQCdpGcCfHXr0X83V2If6gpPROJv2gJ4i/vRfyNmsQR/+5Yu069fOMsybmINgBK2f1/+yf+8hB/bRfiH2pKz0TiL1qC+Mt7EX+jJvHFv3jMOl9yPoGXCQ69Qe2Qcpw3e+cSf3mIv7YL8Q81pWci8RctQfzlvYi/UZPY498zYhWww5L/Hr7YrzzwCoBdcM4m/iFC/LVdiH+oKT0Tib9oCeIv70X8jZokBH8owHJs68yg8/K9AjB7kapb3+6sBLAl8TcI8dd2If6hpvRMJP6iJYi/vBfxN2qSIPyL+Wj06GFb+90kyPcKwLr2wvHE3zDEX9uF+Iea0jOR+IuWIP7yXsTfqEkC8QeAsWvWtRzrt5TvBsCCfTbxNwjx13Yh/qGm9Ewk/qIliL+8F/E3apJQ/AEAFtTZfst5PgVwyI1qYjrvLNdtEoi/fi3i7+5C/ENN6ZlI/EVLEH95L+Jv1CTJ+PekoFR66+U/aP5QN+h5BSBVcD5P/IUh/touxD/UlJ6JxF+0BPGX9yL+Rk1qAH8ASNl2/kSvQc8NgOWozxs20of4m5xCYAXxJ/4hl5HXiQ4Sf8lE4u+zGvGXjZb0/w5wHJzsNaZ9CmDmfDUJjrOs7zjx169F/N1diH+oKT0Tib9oCeIv70X8jZrUEv7FqbZdmLLke6NWDBzQXgFQjjOH+AevRfzdXYh/qCk9E4m/aAniL+9F/I2a1CD+AGA5+dQJugHtBsCG6n3OgPjr1yL+7i7EP9SUnonEX7QE8Zf3Iv5GTWoU/+4CC7N1Q66nAI6+Tm2Rs53VAGzir1+L+Lu7EP9QU3omEn/REsRf3ov4GzWpafy7/1PIW9bY9y8atrbvsOsKQN4qHEX8vdci/u4uxD/UlJ6JxF+0BPGX9yL+Rk0GAf4AkMoo5bpDoPvP/GzrKOKvX4v4u7sQ/1BTeiYSf9ESxF/ei/gbNRkk+AMAHIWjBk5L9/3HxRcr+1HlzDTtRfyNTiGwgviXD/+0BczY2sb+k2zssIWFScMtNNd1P/OV7VJYsVHh7U8Unlzh4NlVDnKOTy/iH6pBnPDPpID9tk7hwCkp7LSljckjLAyp7/5+aO1UWL5B4c2PHTy2rICnVhaQKwS3JP4+qxF/2WiF8Uf38/1HQikLlqX6HNucQ+erfW3HecqsGfE3OIXACuJfHvybMsAp09M4YRcboxoD73oNAFjXrnD76w5ufCmPtoG3zyD+oRrEBf/mjIXT90rj87unMbpJ9v2wtk1h0St5zHshj2yX/lGV+PusRvxlo1XAv8/RvZf/YMQLxSP9ngKwHecws2bE3+AUAiuIf3nwP2yajb+eUoez9kmJ8QeAUY0WztonhTtOrcPh2/T50SD+oRrEBf9Z26bwjy814Gv7ZcT4A8DoJgtf2y+De77UgCO2SxF/QYh/QJ3BYAXwByz0M37AawCsA+XNiL/BKQRWEP/S8bct4DsHpfHTIzIYaQD/wIxstPCzIzK44OC0/92yTM+R+MuWKBP+tgVcdEgdrjimHqMM4B+YUU0WrjimHhcdVgfb8u4nPkfi73UWmkHiL4oE/+4P+xm/+fFNKQtQ+8uaEX+DUwisIP7lwf/SWRmctGtKXBWU2bumcNkRmd4HfX1nYYi/bIky4v+Lo+sxZ3paMxouc6en8Ytj6mEF7iWIv3GddpD4iyLFvzsHdVvfnd4NwOF/wU4ARgU3I/4GpxBYQfxLxx8Azj8ojcOmSX5fN8vh29j4zsF6RIi/e3Ic8AeA73+qDrO2K99msJgjtkvhokPrfGYQf+M67SDxF8UMfwAYM+1nLdsV/9H7iGlZheDL/8Tf5BQCK4h/efA/ZKqNE3cp/4N9MSftmsKsbftvLoi/e3Jc8J+5TQonl/E3/4GZMz2No3bQfb8Rf+M67SDxF8UcfwCAg83Wb35Usyz/y//E3+QUAiuIf3nwb8oAF3j8hl7OfOfgNJrr+nYWhPjLligj/s0ZK+A39PLkB4fWYUhd3+cCiL9xnXaQ+IsSEn8AcJR1QPHj3g2AAvb0bkb8DU4hsIL4lwd/oPtP/Uxe2R02IxstnDI9Tfw1k+OCPxRw+l5pjGmuzvfD6XsXN57E37hOO0j8RSkB/57RXuttADjkXyoNYEd9BfE3OIXACuJfPvzTFnDCLuV/3t8rJ+1qo07yTAPxly1RZvwzKeDzu1f+alAxc6enUZci/sZ12kHiL0rp+APAzlikUihuAKzl2AFAg7uC+BucQmAF8S8f/koBMybK3+SnHBnZaGHGxIANB/GXLVFm/IHud/irxtWgYkY2WthvUv8dIfEPPAvNIPEXpTz4A0DjlHe7XwjYvQFAYXd3BfE3OIXACuJfXvwBYP9J1fvtvxjfnsRftkQF8AeAA6dU7oWgXunbk/gHnoVmkPiLUj78AQU4jrMbNm8ArN36TyD+BqcQWEH8y48/AOywRfV+2+vtOcajJ/GXLVEh/AFgpy2rvyHcaQu7/6kQf6+z0AwSf1HKjD8AKKU2bwCgrJ03TyD+BqcQWEH8K4M/AGw9vPobgEm6nsRftkQF8QeASSOq//0weaRN/IPPQjNI/EWpAP4AANvaBb0bAEtN655A/A1OIbCC+FcOfwAD/gyrOineOa43xF+2RIXxB4ChA//fVCG9PYm/11loBom/KJXCH4ClMBV9/gxwCvE3OoXACuJfWfwByF6RX+b060n8ZUtUAX9E+f1A/L3OQjNI/EWpIP49mQYA9uHz1GgoNZT4i08hsIL4Vx7/yEP8ZUtUCf+khPgb1vgUEH/BqPf04VMuXj/CdlRuCvEXn0JgBfEn/iGXkdeJDg4u/OP6rdI3xN+wxqeA+AtGg5pnMMW2HXuqwemFbyadRvzFIf7Rh/h7LEH8+4X4G9b4FBB/waiguVKYasOyJkjPr5RmomnEXxziH32Iv8cSxL9fiL9hjU8B8ReMCpsXlD3RVpYzRja9tGbEX3RIFOIffYi/xxLEv1+Iv2GNTwHxF4waPKbbcEbbgDVaVkL8dROIP/EX1xF/wRHZiSThW4X4G9b4FBB/wajhY7qyMNqGgugKAPF3TyD+gw//sCH+xF8ySPzdBcRfMBrmMV1ZY2wAgVcAiL97AvEn/tIQf+IvGST+7gLiLxgN+5huYbQNWL5XAIi/ewLxjx7/JEAA4k/8hYPE311A/AWjJTymK2CMraCGVqOZZGHir6kj/iX0ijbEn/hLBom/u4D4C0ZLfEy3gKG2BdRVo1nQwsRfU0f8S+gVbYg/8ZcMEn93AfEXjJbjMV2hzoZmA0D83ROIP/GXhvhHgH+E3xzE37DGp4D4C0bL95he79oAEH/3BOJP/KUh/oMLf98Qf6MmxF8wWl6P+18BIP7uCcQ/pvjH8EGf+BP/3hB/oybEXzBafo83XwEg/u4JxJ/4S0P8iX9viL9RE+IvGK2Mx/U2gBTxd08g/sRfGuIfPf6x+bYg/kZNiL9gtGIeI2UTf/cE4k/8pSH+xL83xN+oCfEXjFYOfwCAXZ1mxN9zKeIv6xWbR/nNIf7EvzfE36gJ8ReMVhh/1W8DQPyJv8ck4u8O8Sf+vSH+Rk2Iv2C0CvijdwNA/Im/xyTi7w7xJ/6SEH93AfEXjFYJfwCwDr0uH9aGgAnE33OpQYb/kDpg0ggLk0fYmDzCwoRhFkY0Ak0ZoDFtoSEDDKvv/m/GdtczTK0kVwDacwobOxXac90ft3UB69oVVm5wsGSdg6XrHCxbr9DSGeInkPjLRok/ACBdmWbE33OpGse/Pg3sNtbGPhNsTN/KwpSRFkY1WuLVGKaWk0kBmZSFYQ3BPxNr2xTeXePghQ8KeHpFAS9+UEBn3j2P+AfUGQwOJvwhuQJA/EWHRKlF/G0L2GWsjRnjLew9wcZu42zUpcQLMAwjTGceeLFnM/DkigJe+bCAQvGHlfjLRol/v6O+GwDiLzokSq3hP3kEMGvbFI7e3saEYfwNn2GqndUtCv9cnMdfX83hrY8dcR3xN6zzKUgy/vC7AkD8RYdEqRX8hzcAR/Sgv/OWRJ9h4pKXPyzgb6/n8Y+38tjQ7v2TTPwN63wKko4/vDYAxF90SJRawH/cEAunTLfx2Z1SqBe9aoRhmCjSVQDufSuP3zzRhRUb+l8VIP6GdT4FtYA/dBsA4i86JErS8R8/1MKc3W18bucUn9dnmAQl7wD/eDOP3z3VhaXrHOJvWudTUCv4Y+AGgPiLDomSZPwnDrfwlRkpzNzGhs0r/QyT2BRU9xWBqx/vwvL1mtcJEH9ZahB/9N0AEH/RIVGSin9dCjh9zxRO35O/8TNMLSVXAP7yXBeueaJr858SEn9ZahR/FDcAxF90SJSk4j9jgo3vHJzC5BH8lZ9hajUrNjj4yYOd+Pd7mjcUIP6eBbWIPwBYhwS9EyDxFyeJ+G/ZbOG8g1I4ZCrfgo9hBkv++U4eP3mgAx+1+jwOBYX4y3vFEH+ogXcDDKwn/p5LJRD/GRNtXH9SmvgzzCDLEduncfeXm3HINt1/1kP89QW1jL9y3Q7Yt574ey6VMPxTNnDWPilcfUyab9PLMIM0Ixot/OHERvzw8HqkTX4HIP7yXjHGH54bAOIvTtLwHzvEwu+Oy+CsfVJ8hT/DDPJYAE7fuw63nNqEicMFuwDiL+8Vc/yh3QAQf3GShv8+E2zcMDuD3cdRfoZhNmf3rVK44/Qm7DvJ589/iL+8VwLwh2sDQPzFSRr+n5pq48pPpzGsXtaPYZjBlRGNFq6b3YRP76h5u0/iL++VEPzRbwNA/MVJGv7H7mjjp7PS/Nt+hmF8U5cCrvxMI+bukdl8kPjLeyUIf/RuAIi/OEnD/7Q9U/jhIWmk+EJ/hmEESVnAJUc04IJP1RN/k9NIGP4AkCb+8iQN//MOTOHzu/HXfoZhzPOVfetQnwJ+8mBnqHrib7pqdfGH+0WAxN9zqYThf/YM4s8wTGn54j51+OaBdcZ1xN901erjj/4bAOLvuVTC8D9hZxtn7k38GYYpPd8+qB5f3Fu+CSD+pqtGgz82bwCIv+dSCcP/U1NtfOdgzat4GYZhQuYHh9fjaN1fBwwI8TddNTr80b0BIP6eSyUM/30m2Lh0Zppv8MMwTFljW8AVxzb6vk8A8TddNVr8UbwCQPw1dQnDf+wQC5fNSiPDK/8Mw1QgdSngf49vxIRhAe8fR/xl0yLGHwBs4q+pSxj+KRv4ycw0hjfI+jEMw4TJ8AYLV3+2od+9A4i/6arxwB++NwMqczPiH7SC2aS+h76+b4pv78swTFWyx/gU/uvg7rcUJf6mq8YHf2W8ASD+2i5R4n/AJBunTOd1f4Zhqpev7leHw7ft86JA4i+bFiP8YbQBIP7aLlHiv2Wzhf93WBr83Z9hmGrGAnD5pxswdqhF/KXTYoY/xBsA4q/tEiX+AHD+QSk+788wTCQZ2WjhR4f3fQAi/qYTosQfSrIBIP7aLlHjv9/WNj41lW/wzzBMdDlqhzQO2SZN/ENMiBp/APB/Zwfir+0SNf71aeCCg5P5vP+HLQovf+hg6XqFFRsUlm9w0NoFtHYCbTmFvCNbRyng+XOiufyx5zXt3oNK+6FRlKjYPcGzJPgxRRbl+0/Rysp7yHAl9+Ab5zebLVqm7PjL1oGn4nnCaRtoqrMwrN7CkHpgykgb00bZmDbaxt4TUhg/LHlP6P1oZj2eXJ5DZ14/Tvylh6uLP3w3AMRf2yVq/AHg9D1TmJCQBwpHAc+scvDgew6eW1XAqo0+X0thzP7fVTHE33dGJfGPQySfX94BNnUobOronvTWx06/6ZNG2NhvUgpH75DGfpNTSCXgx3zySBtf2bce1zzuvmkQ8Zcerj7+8NwAEH9tlzjgP3G4hdP2iP9v/6tbFRa9WsB97zj4JKtcX3Ti77EE8VlATBMAACAASURBVJf3itH3Qrk+vxUbHKzY4GDRKzmMbQaO2yWDU/fMYLzmzXfilK/tX4+/vZ7Dig2bL+ERf+nhaPCH9kWAxF/bJQ74A8BXZ6RQF2P/39+kcMVjeZy4oAs3vFgg/iZLEH95rxh9L1Tm81P4qFXhT093YeYfs/juPzqwdJ3w+bEIUp8GvnVQfe+/ib/0cHT4w7UBIP7aLnHBf8IwC4dNi+dvAu054E/PFjD7pi7c/EoBXYWeAeIvW4L4y3vF8XuhzPj3Td4B7nw9h6Ovy+LSBzvR2hXHL0D31YopI23iLz4cLf7otwEg/touccEfAL60VwqpGPr/8BIHJ97UhT8+m0eu7y8pxF+2BPGX94rj90IF8e9bU3CAec934ag/Z3H/Yo9X3EWYlAWcva/PbYOJv3y1KuCP3g0A8dd2iRP+Y4dYOGr7eOnfVQCueCyPC+7LdV/q7xviL1uC+Mt7lROQiBIW/775qFXh63e047v/6EBHzPYBJ+1ehwnDNY9TxF++WpXwBwCb+Ou7xAl/APjCHjYyMfJ/davCGX/tvtzvCvGXLUH85b2Ivyt3vJ7DnAVt+LAlPl+BtA2cOWPAVQDiL1+tivgj7N0AiX/QCmaTgupGNADH7RifV/4tWadw5u05vL1G98nUOP59QvyJvzTlxr+Y1z8q4OQbs3h3bXxeIDhnjzqMbOz5+0XiL1+tyvgjzN0AiX/QCmaTJHWztk2h3v8tm6qW1z5ycPYdXfi4lfiHriP+8l7EPzAftijMubENr3youRoXQRrSwDE7ZYi/yWoR4K9MNwDEP2gFs0nS0zw6Js/9L12v8O2/57DJ/X4fxF9aR/zlvYi/uMnGDoUv3tKOtz6Jx5WA43fJeI4Rf/dwFPjDZANA/INWMJskPc1Jw4Gdt4z+7cA+blX41t3EP2yIv2Ql2WBSvk2qhX/xPy2dCmfe2ob3N0W/CdhzQgrTRmvfZsYsxF92GiHwh3QDQPyDVjCbJD9NhWNi8Nx/VwE4754cVg/yy/5hQ/wlK8kGk/JtUm38i/moReEbd3Rsfh+OCPO5AVcBiL97OEr8IdkAEP+gFcwmmeBvW8CR20V/+f9Xj+dj+YK/KB7kTHsSf8lKssGgNnH5fogK/2JeW13A5f/SXaqrbo7fNYPitUvi7x6OGn9A+W8AiH/QCmaTTPAHgF3G2hg3JNrL/w8vcXDba/H7Uz/Vc8mz2jHpSfwlK8kGJecYxfdD8aY+m8/CJ1XAv5j5z3fhgYjfLGjCcBvTx6eIv2Y4DvjD7woA8Q9awWySKf4AMGN8tPi35YCfP6p5EIkB/gCwcmPYzuGzYoOsJ/GXrCQblJ7j8vXVf+67b8+44F/Mxfd3oC3itw0+YIrhny8Rf9lplAF/eG0AiH/QCmaTwuCvFLD3hGgv///hmXzs3uGvb9lbn1T/wU3yKmviL1lJNmhyjm98VP0NwBsfOwPOQpMI8AeA1S0Kv368y7RLWbP/ZIPXMBF/2WmUCX/oNgDEP2gFs0lh8a9PA7uNi24DsGKDwi2vDrj0HyP8AeCJ5dV/0vfx5f7IEH/JSrJBo3NUwKPLqn/J+9Gl+VjiX8z1z3VFcmWkmL0npmV3LyX+stMoI/5QAzYAxD9oBbNJYfEHgN3H2ZHe9vf6FwooxOjGPrqyp1c6WNtWvasA69sVnlnpvekg/pKVZIOm+APAk8sLVf1+WNem/DehEeOPnjsJ/uHp6K4CNKSBvSYEPA1A/GWnUWb80fcKAPEPWsFsUin4A8De46P77f+jVoX73unzwBZD/KGAXAH6FyhWKLf0vc2x+3SIf+BKssEw+KPnFfkLX8oJz670LHgp5/2XBzHAv1j311dzkb43gO/TAMRfdhoVwB/FDQDxD1rBbFKp+APA9K2iewHgolcLm2/rG1P8i7nhhXxVfutb165ww4t6XIi/ZCXZYFj8ix9e92wOawa+bqUCWdum8JdnPTYbMcIfPVcBbnyhehujgdlna48NAPGXnUaF8If2ZkDEXz6tQvgDwJSR0WwAHAXct7hH/5jjDwBtOYWfPVz5B7f/+XcOWc2VVOIvWUk2WCr+6Pl++PEDlf8b+J882IlW3SvsY4Z/8R9/ey2HQuX3RdpsM1qzASD+stOoIP5wvQiQ+MunVRD/IXXAqMZoNgBPr3S6b/STAPyLBx56r4BFr1buBWCLXsnj/95xX+sl/pKVZIPlwL+Y+xfncVMFnwpY8GIO97wV/OexvYdNG5QZf/Q8rff08mjeF2DsEAtD6vs8nhF/2WlUGH/VbwNA/OXTKog/AEweEd3l/4eWOInCv5j/+XcOD7xb/tcD3P9uAZf/240J8ZesJBssJ/7FXPZgJ/7vnfKDd9/beVz6oOYKQ4zxL/5Du2mpUqaOsoun0fc/A0L8pW38p8rwR+8GgPjLp1UYfwCYNCK6FwA+O+BV7knAX/U8dXHhfV245ZXyPcjd8koeF97bBUf380T85b2qjD8AFBRw3t0dWODxuo0wWfBiDufe3eG+lJ4A/AHgqRXRbQCmjbKJv/Q0qoQ/ANjE32BaFfBHhFcAVrcovL/J52spTLXxL8ZRwOX/zuGCe7uwrj3s2Xe/4O+Ce7rws4dzxN+8tXiwUvgXU1Ddz9V/+66Okl4ourZN4Vt3deDHD3QmFn8AWLrOwQcR/TXAtFF+v2sSf2kb/6lm+AOA6A80iX/18AeAicOj2QC89KHwbU19EhX+ffPAuwU8uaKA0/bM4KRdUxjdJPt6rm1TuPXVAm54kS/4C9laPFhp/Pvm/97J49FlBZyxTwZzpmcwpln2/bAmq7Dw5RyuezaHbIJe8Od3Js+vKmD8ztW/wjhlpNfvmsRf2sZ/qjn+8N8AEH+/SZXCHwCGN4gXL2uWrTf4f65JHPAvJtsF/P7pHK59Lod9J6Zw4GQbO25pY9IIC0PqugFo7VJYsUHhzY8dPL7cwdMrC8jx7/zFSQL+xbpsl8I1j3fh90914YDJKRw8NY1dxtqYPNLG0J4XqLV0Kixf7+D1jxw8ujSPx5d7fz8kEX8AWLIumisAw7Uvaib+0jb+U8PhD+8NAPH3m1RJ/AGgMSOYVIEsW69qAv++yeWBx5YV8NiyQmk/qMRf3itm+Pf9IFcA/r2kgH8v8X/BqP/nl0z8AeC9tdFsAJrrBm4AiL+0jf/U8PhDfzMg4u83qdL4A0BTJpqnAFaEvLteXPEvGyDEX94rxvgb12kHk4s/ACyL6L4AQ/ptAIi/tI3/1NLwh3sDQPz9JlUDfwBojugKwKYQ91Mn/sRfMkj83QXVxl8B2FDCi2NLSXNd37PwDvEX1OmOhPSqzwaA+PtNqhb+ANDkulxWnbQZ/sUU8Sf+kkHi7y6IAn/0vBYiinQ/BUD8pW38p5YHf2zeABB/v0nVxF9F+BqA9pzBZ0r8BUdkJ0L8fT80CvH3r9O+fXEV0u+dADUh/oI63ZESPe59dwbiHw/8ASAT0fsAeb7ieUCIP/GXDBJ/d0GU+MPgZ7zc8bu1OfEX1OmOlMFj/d0AZWdD/DUzy4pjDEP8ib9kkPi7C6LGP44h/oI63ZEyeey+G6DsbIi/Zibx96gTHST+konE32c14i8cjUeIv6BOd6SMHgdfbCb+omLi71EnOkj8JROJv89qxF82GpMHHOIvqNMdKbPH/hsA4i8qriyO0Yf4E3/JIPF3FxB/d4i/oE53pAIee28AiL+omPh71IkOEn/JROLvsxrxl43G5LGF+AvqdEcq5LF+A0D8RcXE36NOdJD4SyYSf5/ViL9sNCaPLcRfUKc7UkGP3RsA4i8qJv4edaKDxF8ykfj7rEb8ZaMxfGwBiL/31OrhD9cGgPiLiom/R53oIPGXTCT+PqsRf9loDB9bAOLvPbW6+KPfBoD4i4qJv0ed6CDxl0wk/j6rEX/ZaAwfWwDi7z21+vijdwNA/EXFxN+jTnSQ+EsmEn+f1Yi/bLSk/3cVDPH3mBoN/gCQJv6y4lrHHwCeP6ch6lNgGGYQh/hLaoS9BIWuFwESf/fMwYA/wzBMlCH+khphL2Fhvw0A8XfPrDb+3B8wDDPYQvwlNcJeBoW9GwDi755J/BmGYSob4i+pEfYyLJTfDbDkZsTfuI5hGKaGQ/wlNcJeIQpldwMsuRnxN65jGIap4RB/SY2wV8jC4LsBltyM+BvXMQzD1HCIv6RG2KsEs4w3AMRf2Iv4MwzDuEL8JTXCXiWaZbQBIP7CXsSfYRjGFeIvqRH2KoNZ4g0A8Rf2Iv4MwzCuEH9JjbBXmcwSbQCIv7AX8WcYhjEP8Zf3KpdZSgVvAIi/sBfxZxiGMQ/xl/cqI/4IugJA/IW9yol/2BNjGIZJWoi/vFeZ8YffBoD4C3sRf4ZhGPMQf3mvCuAPrw0A8Rf2Iv4MwzDmIf7yXhXCH9q7ARJ/WS/izzAMYx7iL+9VQfzhuhsg8Zf1qiD+3AowDFOzIf7yXhXGH/3uBkj8Zb2IP8MwjHmIv7xXFfBH790Aib+sF/FnGIYpW4i/pq5K+AOATfyFvYg/wzBM2UL8NXVVxB9m9wIg/sZ12onEn2GYwR3ir6mrMv5KvgEg/sZ12onEn2GYwR3ir6mLAH/INgDE37hOO5H4MwwzuEP8NXUR4Y/gDQDxN67TTiT+DMMM7hB/TV2E+MN/A0D8jeu0E4k/wzCMO8Q/VF3IhXSzPDYAxN+4TjuR+DMMw7hD/EPVhVzIa5ZmA0D8jeu0E4k/wzCMO8Q/VF3IhfxmDdgAEH/jOu1E4s8wDOMO8Q9VF3KhoFl9NgDE37hOO5H4MwzDuEP8Q9WFXEgyyx44lfiHmtIzkfgzDMMYh/jr60IuJPU4TfxD1Gknlgf/KO8MvOc17d6DSvuhUZSoOPDHUnwi8v93pnU+52j4xfGd7jNodI7l+n8XYgH/z08/anyOKmSdrp+BJpX7f6cvCPPV0j2mL//BcNMzqGyIv74u5EImHtsD/m24CvHvnph8/H1D/H1nEP/As9AMEn9Ryox/7EL89XUhFzL12NY3E/Ui/iD+4iWIv7wX8TdqQvwFo3F8fCH++rqQC4Xx2Cb+oab0TCT+oiWIv7wX8TdqQvwFo3F8fCH++rqQC4X12A6aUM5mxD9wmfiE+PvOIP6BZ6EZJP6iEH+/Uo9/GNTpjgxC/FW/DQDxJ/7FEH/fGcQ/8Cw0g8RfFOLvV+rxD4M63ZFBij96NwDEn/gXQ/x9ZxD/wLPQDBJ/UYi/X6nHPwzqdEcGMf4AYBN/4t8b4u87g/gHnoVmkPiLUuv4V+T/nWk/4j/wUMDtgMvbTFJM/KMP8Sf+xnXaQeIvyiDAP2yIv6BOOElXl65ms6Bi4h99iD/xN67TDsYT/4nDbRw8NYV9tk5hu9E2Jgy30VxnAQCyXQrvb3SweK2D51YW8MjSPFZtdIw+CeJfvhB/QZ1wkled7waA+BN/cR3xl/ci/kZNSv3cbAs4ZscMTt0zg322TsHymD+i0cKIxhR2GZfC53bJQAF4bmUBN77YhX+8mYOjko9/Ah6GAOIvqxNO8qvz3AAQ/8GFf9gQf8lKskHi7y4o9XM7cEoKPzq8AduOET3b2S8WgBlbpzBj60acc0A9Lrm/A48vy/v2Mz1B4u8O8RfUCScF1Wl/Kog/8ZeE+EtWkg0Sf3dBKZ9bfRq47KgGzDu5KRT+A7PdGBvz5zbhp0c3oH7Ar03Ev3wh/oI64SRJnesng/gTf0mIv2Ql2SDxdxeU8rmNbrKw8JQmzJme8bzcHyYWgDl71OHmU5sxuskKd57E3zPEX1AnnCQ9zX4bAOIfPf5J+GEl/pKVZIPE311Qyue2RbOFBXObMH2rVMhVgjN9fAo3ndqMUU2G2wvi7xniL6gTTjI5Te+7AZa9GfEPrAvZr5oh/pKVZIPE311Q6m/+N85pwnZluOQflO3G2Lj+5CY0BP4dVU+Iv2eIv6BOOMn0NPV3Ayx7M+IfWBeyXzVD/CUryQaJv7uglM9tVA/+5Xi+X5pdx6Xwo1kNwROJv2eIv6BOOCnMabrvBlj2ZsQ/sC5kv2qG+EtWkg0Sf3dBKZ/bsHoLf5ndiO23qB7+xczdow4HT/W5DED8PUP8BXXCSWE/v+CfGOIfZhl5Xch+1Qzxl6wkGyT+7oJSPreh9RbmndyIXcdV7jn/oPz3zAbYupcDxBH/mDzgEH9BnXBSKZ+f/waA+IdZRl4nPhhdiL9kJdkg8XcXlPK5DenBf/cKvuBPku3G2Dh2p0z/g8TfM8RfUCecVOrn570BIP5hlpHXiQ9GF+IvWUk2SPzdBaV8bk0ZC386sbGir/Y3yal71W3+B/H3DPEX1AknlePz028AiH+YZeR14oPRhfhLVpINEn93Qan4Xzu7Ef+xdTzwR887Bk4cbhN/nxB/QZ1wUnk+P6XZABD/MMvI68QHowvxl6wkGyT+7oJSPreGNPDHE+OFP3reJKj4YkDiHxDir68TTioX/nBdASD+YZaR14kORvsTS/wlK8kGib+7oJTPrT4N/P6ERuw/OV74F/MfW6eIf1CIv75OOKmc+KPfBoD4h1lGXic6SPwlE4m/z2o1in8mBVzz2Ub/P7mLOPr3IIgX/pE+whB/fZ1wUrnxR+8GgPiHWUZeJzoYg+068Zf3Iv5GTUr53NI28JvPNuLwbeOLPwCMHzZwA0D8w4T4h6zTLeWDPwDYxD/UMvI60cEk/GgSf8kg8XcXlPK5pSzgimMbMXO7eOOPnj9L3BziHybEP2SdbqkA/BH6boADZhJ/jzrRwfKcY2VD/CWDxN9dUCr+vzi2AcfuFH/8+4f4hwnxD1mnW0qAP0LdDXDATOLvUSc6SPwlE4m/z2o1ir9tAf9zTAM+u3NGUBGPtHYq4h8yxD9knW4pIf4wvhvggJnE36NOdJD4SyYSf5/VahR/C8AlRzTg+F2Sgz8AfLDJ8R2PB/7xe6Qh/iHrdEsZ4A+juwEOWJD4e9SJDhJ/yUTi77NaDeP/kyMbMHePZOEPAIvXeG8AiL8+xD9knW4pQ/whvhvggAWJv0ed6CDxl0wk/j6r1TD+P5pVn0j8AeDZlXntceKvD/EPWadbKgT+SnQ3wAELEn+POtFB4i+ZSPx9VqtR/AHg+4fV4/S+76mfoCgAjyxxbwCIvz7EP2SdbqmQ+EO2ASD+gXWig8RfMpH4+6xWw/if/5/1OHNGMvEHgGdX5LFqY/+nAIi/PsQ/ZJ1uqRLwR/AGgPgH1okOJgF/d4i/Yd3AGcRfUo5zD67H1/dPLv4AcOOLXf3+Tfz1If4h63RLlYg//DcAxD+wTnSQ+EsmEn+f1WoY/7P3rcM5ByQb/8VrHPz9jVzvv4m/PsQ/ZJ1uqTLgD+8NAPEPrBMdJP6SicTfZ7Uaxv/MGXX43iH1IVeJRxSAS+5vh+P1NSH+HiH+UeMPpd0AEP/AOtFB4i+ZSPx9Vqth/M+YUYeLDks2/gCw8MUuPLq0+8V/icA/Fg9ExD8O+MN9BYD4B9aJDpZwjhH+gBJ/w7qBM4i/pBxzpmdqAv/XVhdwyf0dQILwj95/4h8X/NF/A0D8A+tEB5OJv2eIv6yY+EvKMXePDC49qgFWwPy4Z+k6B1++JYuOvCL+4hD/OOGPzRsA4h9YJzpI/CUTib/PajWM/4m7ZXDJEcnH/4NNDk5bmMUnWeIfOsRfnErhj+4NAPEPrBMdLA/+sflBJf6yYuIvKccxO6bxs6MbYCdc/w83OTj5xixWbXSIf9gQf3EqiT/63QyI+OvrRAeJv2Qi8fdZrYbxP3qHNH71mUakko5/i4M5C7JYuYH4hw7xF6fS+KP3ZkDEX18nOkj8JROJv89qNYz/kduncfVxjUgJ33Q8rlmTVThtYRbL1xP/0CH+4lQDfwCwib9Hnegg8ZdMJP4+q9Uw/p+alsZVNYD/2qzC3AWteHcN8S9nIn9MH+T4Q34zoPI0I/7uyUn4QQXxD/rQKIMB//+cmsbvjm9EXSrkQjHJujaFU27KYjHxL2sif0wn/lBhNgDE332A+OsnEn+f1WoY/4OmpPH7ExpRnw65UEyyqUPhizdn8fYnBeJfxkT+mE78e6cYbQCIv/sA8ddPJP4+q9Uw/vtMTOF3JzQkHv+Wzu7n/F9dTfzLmcgf04l/vyniDQDxdx8g/vqJxN9ntRrGf++JKfxldiOaMsl+uX9rp8IXFmbx8ofEv5yJ/DGd+LumiDYAxN99gPjrJxJ/n9VqGP89J/TgX5ds/NtyCmfc2oaXPyD+cQjxF/YK6XHgBoD4uw8Qf/1E4u+zWg3jv/NYG9ee1IjmhOPfnlM4Y1EbnlmRJ/4xCPEX9irBY98NAPF3HyD++onE32e1WsZ/Sxs3zGnC8IZk49+RVzjz1jY8tZz4xyHEX9irRI89NwDE332A+OsnEn+f1WoY/x236MZ/RMLxzxWAr9/ehieW1T7+SXgsIv7CXmXwWLsBIP7uA7WOvzjEX75aDeM/bZSN609uwojG5OP/tdvb8NC7xD8OIf7CXmXy2LUBIP7uA8S/J8RfvloN4z91lI0Fc5uwRXOy8c87wNfvaMMDi3PEPwYh/sJeZfS43waA+LsPVBv/2P6gEn/5ajWM/+SR3fhvOSTZ+BcUcO5dbbj/nUGGf0wfYIi/sFdZPe57N8CKNyP+oiXi+ANK/OWr1TD+44fZmH9yI8bWAP7n392Gu98g/nEI8Rf2KjP+AJCuTjPiL1oijj+gNYL/hGEWDpqSwl4TU9h2lI3xw6zeP1vLdil8sEnh3bUOnn+/gMeWFfD+Rsf8PGsY/wnDbCw8pREThif7zj6OAi64uw13vkb84xDiL+xVAfwBIE383QeIf08Sjr9tdd+Lfu70NPaamILX760jGi2MaLSw81gbx+2chgLw/KoCFr6Uw71v5+FI+tUw/uOGWlgwtzbw/9497bid+McixF/Yq0L4o3gFoHLNiL9oiTj+gCYc//0np/CDQ+uwzWhztKye97TfZ2IKX9vfwU8f6sQTywve/WoY/7FDLCyY24StRyQbfwXgh/e1Y9HLXcQ/BiH+wl4VxF+5/gqA+IdqQPzjg399GrhkVj2uPakhFP4Ds+1oG9fObsQlR9T3u8HNYMB/TLOFG+Y0YcrI5ON/8T/bcdOLxD8OIf7CXhXGH/02AMQ/VAPiHx/8RzdZmH9yI2bvnva83B8mFoDP757BDSc3YnSTNSjwH9Vk4YaTm8qyiYo6lz7QgXnPEf84hPgLe1UBf/RuAIh/qAbEP174X//5Buw+rnJg7b5VCjfOaez+E7gaxn9Eo4X5Jzdh+y2Sj////KsD1z7TSfxjEOIv7FUl/AEFm/iHa1Bz+A9IkvCvTwP/+7kGbFuF31anjrJxo+GfwiUJ/6H1Fv4yuxE7bZl8/K98pAO/e5L4JznEP9QU7USdfOHuBqidSPxFS4R9VKlikoQ/AFx0aD1236p6YE0eaWN+8UpAQJKE/5B6C/NObsTuW6VCrhSf/PqxTvz6MeKf5BD/UFO0E73kM78boHYi8RctQfzlvYT47zcphdm7u/+YpdKZMtLGjXP8rwQkCf+mjIU/ndiI6TWA/5+f7sSVj3QQ/wSH+Ieaop3oJ5/Z3QC1E4m/aAniL+8lxN+2gO8fWlfWF/yZZPJIGzd4bAKShH9jxsKfT2rEf2ydfPyve6YTlz5I/EV1MQ3xDzVFOzFIPvndALUTib9oiQTgH5x44Q90v8nP9mOifa5a93RAkvBvSAN/OrER+05KPv7znuvCTx4g/qK6mIb4h5qinSiRT3Y3QG0z4i9agvgHrCQb1A3NnV79S/+69H06IEn4Z1LAbz7XiP0nJx//RS934eJ/tsP1Bs7E33RqZCH+oaZoJ0rlC74boLYZ8RctEeJRJX4/qPHEf8IwC3tNjA9cgS8MjCH+vz++EYduE49NVClZ9HIXvncP8RfVxTTEP9QU7UQT+fzvBqhtRvxFSxD/gJVkg15DB03xfm//qOL5wsCY4Z+2gd98thGH1AD+f38zh+/f047CwC8K8feYmoBHGeJfFfxR3AAQf/dk4h9f/AHE6rf/vpnS88LA3isBMcM/ZQNXfaYRM7dLPv53v5HDt+9sQ574C88oAY8yxL9q+AOATfzdk4l/vPEHgO1i/Ba1vVcCmvXjkeFvAb/4dAOO3jH5+N/3dg7n3kX8RXWmxVUK8Q81RTsxrHyyR1HiL1uC+AesJBsMbqMwbmjcngDon+4rAU2u1wREhb9tAf/z6QZ8dpdMyJXik/vfyeGcO9qQG/ikP/H3mJqARxniX3X8lZJsAIi/bAniH7CSbFCCPwAMqYv3BgAApoyycePcpt7XBESFvwXgkiMacPyuycf/kSV5fIP4y+p0R2LwoEP8Q03RTiwFfwReASD+siXKiX8MfkCLiSv+ScqUkTZumOu+EhCYMuJ/8awGzN0j+fg/ujSPs2/LorMwYID4e0wl/sRfs0yfqd4bAOIvW4L46+sMB43wV0BrV4y+WAHxejrAM2XE/0cz6/GFvZKP/xPL8jj71jZ05AcMEH+PqcSf+GuWGTBVvwEg/rIliL++znDQFH8AWN0Soy+YIFNH2VjQ5+kAz5QJfwC44FP1OH3vupArxSfPrSrg7Nva0D7wFX/E32Nq/PB3hfhHjj+0GwDiL1uC+OvrDAfD4A8Ai9e43vYl9gm8ElBG/L/7qXp8db/k4//8qgK+eHPWfcWH+HtMJf7EX7OMx1Tbbxbx91iC+OvrDAfD4q8APP/+wCeCkxHPKwFlxP/cg2oD/9dWF3DGIuIvqtMdKSOOZQvxjw3+6LcBIP6yJWoU/94kAH8AeGxZIZZfPklcVwLKiP85B9ThnANrA/9TbspiQwfxl50R8Sf+mmUCptq6WcTfYwniL59eQfwB4P2NDp5flcyrANBcCSgHIGfOqMO5B9eX5fyizFsfF3Dawiw2En/hGSUAf2GIf/XwBwCb+AuXqHX8DRMl/sUsfCkXuFqcU7wSsIXpnwj2pO/Xhr6LcAAAIABJREFU5Ix96nDRYcnH/+1Pun/zX9dO/GVnRPyJv2YZ4dRwdwMM2cxVJzo4uPBPwg9rHPAHgHvfzuOdBL4YsG+mjrJx0ylNGGv4zoZ9vyZzpmdw0eHJx3/pOgenLcxibRvxl50R8Sf+mmUMvijmdwMsoVm/OtFB4h+3xAV/AHAUcNlDnYn4uvllysiepwOEm4C+n+/s3TK49KiG2N0Z0TTL1juYc2MWH7USf9kZEX/ir1nG8ItidjfAEpv11okOEv+4JU74F/P0igJufSXZTwWg9wZCwW8WNBD/nx6dfPxXbHAw98YsVrcOuJpD/D2mEn/ir1kmxBdFfjfAMjQD8Q8zHIvEEf9iLnuoEy9/mNwXBBYT9HRA36/JMTukcdnRDbATrv+HmxycelMWH7QQf9kZEX/ir1km5Bcl1D1ViT/xlwxWA38A6MwDX7+jA8vWJ/v1APC5EtD3a3Lsjmn86rONSCUd/xYHJ9+YxYoNxF92RsSf+GuWKcFj4w0A8Sf+ksFq4V/MmjaFUxe24921yd8EDLwS0PdrcuT2aVz5meTjvyarcNrCLJYTf+EZEX/ir1mmRI+NNgDEn/hLBquNf7FuTVbhi7fUxiag+MLALfs8HfCpqWlcdVwjUqGu28Una7MKcxe0ut/Omfh7TCX+xF+zTBk8Fj+UEH/iLxmMCv/iB7W2Cbip568D/nNKGr87oRF1qajPqrSsa1M45aas+883ib/HVOJP/DXLlMlj0QaA+BN/yWDU+BezJqvw5UXtNfOagFtOacLvT2xEfTrqsykt69sVTr0pi7c+GfCCTeLvMbV28BeF+MuWKaPHgRsA4k/8JYNxwb+Yj1tr5zUBW4+wE49/S6fCl27O4o2Pib/sjIg/8dcsU2aPfTcAxD8C/CP8qa4V/IuppacDkpzWToUvLMzipYF/qkn8PaZWDv+wj+kVDfGXLVMBjz03AMR/cOHvmwTiXww3AdGmLadwxq1teOkD4i87I+JP/DXLVMhj7QaA+BP/3iQY/2I+ySqczk1A1dOeUzhjURueXpHvP0D8PaYSf+KvWaaCHrs2AMSf+PemBvAvTl/DTUBV05FXOPPWNjy5nPjLzoj4E3/NMhX1eODdAIm/4IjsRMrzjRJhagj/YrgJqE5yBeDrt7fh8WXEX3ZGxJ/4a5apMP7odzdA4i84IjsR4u/7YbhTKRH/YtZkFU6/uY2bgAolVwC+dnsbHnyX+MvOiPgTf80yVcAfvXcDJP6CI7ITIf6+H4Y7lTLh3z2ouAmoUPIO8PU72nD/4gF3ZyT+HlOJP/HXLFMl/AHAJv7EvzeDAP9iuAkobwoKOPeuNvzzHeIvO6NBhr8mxF+zTBXxR+i7AYoOEn/JxCT8rNYa/sWsySqcxk1AySko4Py723DXG8RfdkbEn/hrlqky/irU3QBFB4m/ZGISflZrFf9iDTcBpcVRwAV3t+GO14i/7IyIP/HXLBMB/jC+G6DoIPGXTEzCz2qt418MNwHhogD88L52/JX4C8+I+BN/zTIR4Q8og7sBig4Sf8nEJPysDhb8i+l+x8A2LF3HTYAkCsAP7m3Hghe73APC+jATiL+mLgkPKMRfv0yE+EN8N0DRQeIvmWgEa0QZbPgX83GrwikLeSUgKArAxf8k/qI63ZFBiH/YEP/A9uK2A/GH6G6AooPEXzKR+PusFjH+xfDpgOD8/F8duP454i87I+IfNsQ/sL24rQ5/BG0AiL/xsOdE4u+zWkzwL2ZNVuG0hW14dw03AQPzi4c78L9PdvY/SPw9psYP/+gfZWQh/oHtxW298Ifv3QBFB4m/ZGIS8A/O4MC/WLAmq/CFm7kJ6JsrH+nAb54g/rIzIv5hQ/wD24vb+uEPz7sBig4Sf8lE4u+zWkzxL/6Hm4DNufqxTlz9GPGXnRHxDxviH9he3DYIf2jvBihqRvwlE8PgH78f1MGJfzHcBAB/froTVz7S0f8g8feYSvzDhvgHthe3leAP190ARc2Iv2Qi8fdZLSH4FzOYNwHXPdOJnzxI/GVnlAD8Y/rKQeIf2F7cVoo/VN+7AYqaEX/JxJLwj83PJ/Hvm8G4CVj4UhcueYD4y86I+IcN8Q9sL25rgj967wYoakb8JROJv89qCcW/mMG0CVj0che+f097KCCJv6RG2Iv4u2vEB42naCfWKv4AYBN/42HPicTfZ7WE41/MYNgE3PZKFy4k/sIzIv5hQ/wD24vbhsEf2r8CIP6yEH/5ajWCfzFrsgqn1ugm4O9v5vDdf7TD6fuFIf4eU4l/2BD/wPbitmHxV64NAPGXpSbx7xPiH1i+Jqtweo3dO+DuN3L41p1tKBB/wRkR/7Ah/oHtxW1LwR/9NgDEX5Yq4J8rSE+mvMmkiL+wHADwUYvCnAW1cSXgvrdz+K+7iL/sjJKLf1063Pqlpivf/V/iH9he3LZU/NG7ASD+slTpN/+2XDQ796a01fsx8Q/o1/OPNVmFUxdmE70JePi9PL55ZxvyfT8F4u8xNbn4A8CQOstzrJJp7VLEP7i9uG058AcAm/gLUyX8ASDb5T9eqTTXdf+X+Af0G/CPJG8CHlmSx9m3ZdHV96oT8feYmmz8AWBIfTQbgJbOvudF/D07VBF/uF8ESPwlEyuJPwBku6K5AjCswSL+Qf08/pHETcCjS/M4i/gLzyj5+APAiAbRHeDLntbeDQDx9+xQZfzRfwNA/CUTK40/ALTlZPPKnckjwz04DHb8i0nSJuCZlXl85bY2dOb7HCT+HlNrA38AmDYmog1AlyL+fh0iwB+bNwDEXzKxGvgjwisAU0NsAIh//6zJKpyyMIvFMd4EPLeqgC/d0tb/tSbE32Nq7eCvAGw7OhWuaYlp7ZSfo+yg8RTtxMGMP7o3AMRfMrFa+APAxo5oNgDbjDbbABB/fV3xSkAcNwEvvF/A6Tdn+28yib/H1NrCHwC2HRPNBmBje/DPAvEPqisv/hDdDEjQjPiXD38FYMWGaDYAe0+QPzgQf/+6OG4CXltdwJduIf6yM6o9/AFg38nR/B3ge2v9fw6If1Bd+fEHgm4GJGhG/MuLPwAsXR8NGlsNs7D18OCrAMQ/oK4ncdoEvPFRAacuzPa/ukT8PabWJv7bjklh/LBoXgPw7hrvNzch/kF1lcEfvjcDEjQj/uXHH0Ck7y63/2T/qwDEP6BuQNa0Kpx6U7SbgLc+LuCUm7LY0E78g8+oNvEHgIOmRvQuQADeW6vfABD/oLrK4Q/PmwEJmhH/yuAPAMvWh/3qlp4jt/d+kCD+AXUeg2uy0W0C3lvr4AsLs1hP/AVnVLv4A8BndqkLdxJlyHuaKwDEP6iusvhDezMgQTPiXzn80fOmGWvbotkE7D85hXFD3W8WQvwD6gIGo9gELF3nYM6CVnySJf7BZ1Tb+G81zMYBkzPhTqTErG5xBrwREPEPrqs8/kq8ASD+vjMqgWPQi2YqFdsCjt2p/wMF8Q+oEw6uySp8YWEW71RhE/DOJwXMvqEVH7cS/+Azqm38AeCk3euQiubpfyz+pP9v/8Q/qK46+ENJNgDE33dGZXAEXng/uueMT90z031jIOIfXGcwqAB83KpwyoIsXv6gcnd8evmDAubclOVv/qIzqn38MyngyzMawp1MGfLk8s3vNkX8g+qqhz8CrwAQf98ZlcIfAJ5eGdEtAQFsNdTCcTtniH9QncFg36G1bQonL8ji5pe6Qp+/V4+FL3Vh9o2tWEv8BWdU+/gDwNw96zFxRES//gN4bEn3W5sS/6C66uIP3w0A8fedUUn8AeClDwr936a1yvnKf2S6LxkSf9moEP9iOvPA9+/twGkL28ryuoDFaxyctjCL793Tzrf3FZ3R4MA/kwK+eVBjuBMqQzpyCs+tyhP/wLrq4w/PDQDx951RafzRA8RLFbxMHJTJI22cvqfZi4aIv2EdgMeX5XHUn1vx7b+149mVBaPPS/W8p/+3/taGI//UgkeX5t0ThOuEmUD8NXUxwh8Avrp/Q+h7fJQjT63IozMf7gtM/PXD5cIfANx/80X8fWdUA/9inl5ZwL6TonnrTgD45oF1uOetPD5qDfOV6jtI/P3iKOCuN3K46/UcJg63cfC0NGZsncJ2Y2xMGG733sO9tUvh/Y0OFq9x8OzKPB5ZkseqjY6+F/H3mDp48B8/zMb5n4rut38AeHSJ5s5mxD8W+AOAtcev27TnQvyjxR8Apo+3sXButD/ADyzO4xt3dvjOIf6GdT4FYb5axF9QpztSw/hbFjBvzhActWN0f/sPALP+sBEvrOpzZYr4xwZ/9HsKgPj7zqg2/grAyx84WLUx7P+N8mTmdmmc6vNUAPE3rPMpIP4BKxN/fZ0mZ+/bEDn+Kzc4ePF94q+fEj3+6N0AEH/fGVHgX/zv39+K8JWAPfneofXYZaz7eUTib1jnU0D8A1Ym/vo6TfYYn8aPZjWFOa2y5uYXOzd/WsQ/dvgDgE38/WdEhX8xd77u8QraKqYuBfzuhEaMH7b5HQKJv2GdTwHxD1iZ+OvrNBk/1MZ1c4agLrq3/e/Nba90dn9A/GOJP0LfDdC4GfGXDOqGlq938Orq6O8mN3aIhes/34jRTRbxN63zKSD+ASsTf32dJiMbLSz64lBMFNzRs9J5dmW++w6AxD+2+CPU3QCNmxF/yaBf3d9ej/5pAPT8aeDvT2jA8Ab3vQIA4i8O8ZedBvHX12kystHCzacNxfZbRPdXQ32z6KVO4h9z/GF8N0DjZsRfMhjU5p63c+iIxx4Au2+VwsJTGrHVwBsGEX9ZiL/sNIi/vk6TicNt/P2sYdhzQgyu+/e8+c+dr3YGziP++uFq4Q+juwEaNyP+kkHJOW5oV7jtVc3f00aUbUfbuOXUJuxafGEg8ZeF+MtOg/jr6zTZY3wa/zhrGLYbE4/f/AHghuc7sS7gbqbEXz9cTfxVmA0A8ZesJBs0Ocdrn+lCLro3BnRl3FALN5/ahC/ulYHuCQHiry8g/gErE399nSan712Pv585DFsNi/45/2JyBeC3j7X7ziH++uFq4w/TDQDxl6wkGzQ6RwWsblG46434XAVAz18H/ODwevz2+EaMGyr8CwFdiL+8F/H3mDp48J8w3Mb8uUPwy+OaY/Fq/75Z+GIHVm7wftEy8dcPR4E/oOQbAOIvWUk2aIp/MX94OodC9H8Q4MrM7dL4v7Oa8c0D65E2vRJJ/OW9iL/H1MGBf9oGvrJfAx79xvDI3+RHl4IDXPOo97uGEn/9cFT4Q3oFgPhLVpINhsVfAVixwcG9b8fk1YAD0pix8M0D63DvGc2YvXsGGclGgPjLexF/j6m1j39dCvjC3vV44psjcOnRTRhS7/FXOBHnr690Ysla/fOUxF8/HCX+AGBNv9r/1RrEX7KSbLAU/IuZNMLG3V9qQn3MLv0NzAebHNz4YvcNbrQ3EyL+8l7E32NqbeM/fpiNk6bX4cszGjAhBn/b75eOnMKB12zEsnXuDQDx1w9HjT+CNgDEX7KSbLAc+BdzzgF1OOeA+F0C1MVRwFMrCrjv7RyeWlHA0nUO8Tc5DeLvMbU28d9mdAoHTUvjuJ3rcODUDOx4/rLvys8ebMMv/+V+8R/x1w/HAX8onw0A8ZesJBssJ/4AUJ8G7v5SEyaNiPdvBbqsblF4blUB760tYMk6B8vWKWzqVNjUodCWU4F/6UD8TVcl/iapNP6ZFNBcZ2F4g4XhDTamjrax7ZgUthuTwr6T0xgfo1f0S7NkbQEHXbMRnfmQbBN/Wa8y4w+vKwDEX7KSbLDc+Bdz4JQUrj0p2lsFMwzDzJnfgvvf6ep3jPjrh+OEP3QvAiT+kpVkg5XCHwAeX1bA/Yvj+YJAhmEGR/72WhfxFzaIG/4YuAEg/pKVZIOVxL+YSx/sxPr2sBc7GYZhwmdN1sFF/8j2O0b89cNxxB+uuwESf3mviPEHgI9aFS68pyPUNxfDMEzYKAV8+44sVrdsfmMS4q8fjiv+6Hc3QOIv7xUD/Iv599ICrn2mSzCTYRimPLn6kXbc99bmxx3irx+OM/7ovRsg8Zf3ihH+xborH+3CC+/H6EYBDMPUbJ5bmcflD7X1/pv464fjjj8A2MTfoFcM8YfqfgvOc+/u4OsBGIapaNa3K5x1S0vvn+sSf/1wEvBXwW8FTPwlg1HiX8zqFoVv/a0DnfzDAIZhKpDOvMLpC1p6b/ZD/PXDScEf/hsA4i8ZjAP+xTyzsoD/ursjljcMYhgmuSk4wFdvbcUTy7rvSEr89cNJwh/eGwDiLxmME/7FPPRuHj9+oDNkB4ZhGHcuuieLu1/vftEf8dcPJw1/6DcAxF8yGEf8i7nl5Rx+/Tj/MoBhmNLz0wfa8Oenum/zS/z1w0nEH+4NAPGXDMYZ/2J++0QX5j2fC9mRYRgG+P0THbji4e6b/BB//XBS8Uf/DQDxlwwmAf/i9Mse6sQvH+GVAIZhzHP1I+34wT3d7/RH/PXDScYfANJeU4i/Yd3AGRHjX8wfn+7CmqzCZUfWI5W8G40xDFPlFBzgwr9n8ZdneNnfb62k44/uDQDxlwwmEf9ibn8th00dCld+pgEN6ZAnxDBMzaczr/C121rxt9f4gj+/tWoBf3jeDTDEasTf90OjVOLze2BxDmff1oYNfLMghmE0WZN1cNL1LcQ/YK1awR/auwGGWI34+35olMp8ft2jT68o4Ljrs3h+Fd82mGGYzXlhVR6zfr+Rf+cfsFYt4Q818G6AIVYj/r4fGqWS+BezukXhCze34ZrHu+DwYgDDDOooBfzxyQ58+k8bsWI93+HPb61awx8ArN2vynp//Ym/rDgh+A+sOWByClcc24gxzZZZU4ZhEp+1bQrfuK0V97/Du/oFrVWL+KP3boAhViP+vh8aJQr8AeCJ5QV8bl4W//cObyDAMIMpd73ehf+8ZgPxF6xVq/gDgLXbVVkfccvbjPj7rFZl/Adm/8kp/L+ZDdhmNP9WkGFqNUvXFfC9v2fxwDv93ySM+OuHaxl/1bMByANIVaOZ6crEP/AsNIPm+BeTtoFT96zD+f9Zh8YMnxZgmFpJR07h14924KpH2tGZD8k28Zf1Sgj+AArWbldl2wA0VqGZ0crEP/AsNIPh8e+brYfb+PZBdTh2pwzfPIhhEpy8A9z+Sicuf7ANy9e7bxNK/PXDgwB/AGizdrs6uwEKw4m/sLjG8S8WKAATh9v48owM5kyvQz3fQIhhEpOuAnDnq5345cPteG+N/s9+ib9+eJDgDwDrrd2uyn4MhS2q0Ey0MvEPPAvNYPnx75sxzRa+vE8dTt87w6cGGCbG6cwr3PxiJ654uB3vb3T/xl8M8dcPDyL8AQsfWbv9KrsKwISKNxOsTPwDz0IzWFn8+2ZEg4Vjdkrj+F0z2GN8ymcmwzDVzHMr81j0cifueKUT69r8f/qJv354UOHfnRXWbr/KvgdgWhWa+c4g/oFnoRmsHv4DM2GYjWN3TuPk6RlMGsEXCjBMtfP+Rge3vdKJBS90dl/mN8LRbCLx91giufgDwLvWbr/KvgRgehWaec4g/oFnoRmMDv+BmT4+hQMmp7D/pDT2mpjiDYcYpgJpzyk8vSKPR5fk8MiSHF58P7/5YYD4E3/DZRXwQhrKWgMr5P9i4i9frQbxL9a99EEBL71fwP8+0YW6FLDnhO4Nwd4TU5g2OoWxQ/i6AYYxzeoWB4s/KeCp5d3oP7cq7/oTPoD4959C/KV1FrAmDctZC2x+gCb+vh8aZTDgP/AfXYXu31KeXrH53QWH1FuYOtLG1FE2po22MXmkjZGNFprrLDRlgKY6C8MaLDRnLGT40gKmhtNVALJdCps6FFo6Fdq6FLJdCmuzDpat7wb/vbUFvLumgNZOAb/En/ibL9sdC2vTyrLWWKYYEH/5aoMIf68VWzsVXl1dwCurfe5CWNL/O31BmK+Wa1TYPHCax4RQ/0dVJf7fGdTpjoT7xVTfq1yACBcSzarY51fCORJ/4m++bG8sR62xLYW1lW1G/I3rtIPJxF80SvzlqxF/fV3IhYg/8Zek1vAHAGVZa21lWWuIv++HRiH+AXUGg8TfPUz8Bf2IP/H3GCb+fedba20FvF+ZZsTfuE47SPxFIf6y0yD++jrhJOKvWYb4+7SOJ/4AkFJqlW1baln5mxF/4zrtIPEXhfjLToP46+uEk4i/Zhni79M6vvgDQM62ltm5VMF/A0D85asRf9ko8ZevRvz1dSEXIv7EX5Jax18ByOUyy+y3zhm2FsDG8jQj/sZ12kHiLwrxl50G8dfXCScRf80yxN+ndfzxtxTW46qRG4rv4bq89GbE37hOO0j8RSH+stMg/vo64STir1mG+Pu0jj/+UApKYSkA2D0Hl5bWjPgb12kHib8oxF92GsRfXyecRPw1yxB/n9bJwB8AYDnLUNwAWMBr4ZsRf+M67SDxF4X4y06D+OvrhJOIv2YZ4u/TOkH49zG/+ykAy3o1XDPib1ynHST+ohB/2WkQf32dcBLx1yxD/H1aJwt/AHCAV9H7FIBdeJX4B4f4B9QZDBJ/9zDxF/Qj/sTfY5j4eyyj+R9oqfQrKG4Adh435G0A7fJmxN+4TjtI/EUh/rLTIP76OuEk4q9Zhvj7tE4m/gDaO1eOeQ/FDcCtn7cKAN6UNSP+xnXaQeIvCvGXnQbx19cJJxF/zTLE36d1YvHvfv7/VquA3tcAdFe8RPx9ViP+slHiL1+N+OvrQi5E/Im/JIMZ/57xl4sfb94AWHjC6OyIv+QsNIPEXxTiLzsN4q+vE04i/ppliL9P62TjDwCWUo8XP+7dAFhO4XHPCuJvXqcdJP6iEH/ZaRB/fZ1wEvHXLEP8fVonH//uKanHih9bfY5au/yq7SMAWwSdDvEPPAvNIPEXhfjLToP46+uEk4i/Zhni79O6NvAH8HHnFePGFv/R5ykASwF4Kuh0iH/gWWgGib8oxF92GsRfXyecRPw1yxB/n9Y1gz8A9Vjff9n9x9T/3969x9hdlnkA/z6/M9NqLyNYOjO9EGi3QCOJsiHEqPuPiiIixhjdjW6ixNTsssm6Ai2YimF2WejQyzlFUanUG2b/oa4ubIkV8BbjJRoSBEpg2l0JUMqlhbm0HeacOb/HPzqnzszvfd/f856ZOWfmnO/zV895bm/bpJ93znTOmfRtAOIf3edMEn9TEH/bMYi/u89YRPwdY4h/YHUr4Q9Akynf6p96ASjIz33HIf65p3Akib8piL/tGMTf3WcsIv6OMcQ/sLrF8AeQnjH+dEy5ABwcXPIooK84FyH+pMQ/sifQQPwNWeLvKSX+xN8xhvgHVrce/gBequxY+afJT0x9BaBPUlE87Dwg8fedwpEk/qYg/rZjEH93n7GI+DvGEP/A6pbEHwo5AMiUxsRRd2DKIsSflPhH9gQaiL8hS/w9pcSf+DvGEP/A6lbFH4DqgenPZy4AZU0PAEiJf+4pHEnibwribzsG8Xf3GYuIv2MM8Q+sbmH8gWp58fgj03OZC8DA5q5jCvxxcmfkougk8c82EH9Dlvh7Sok/8XeMIf6B1S2NP0Txe2xbe3x63vUtAADYR/y9p3Akib8piL/tGMTf3WcsIv6OMcQ/sLq18QcAJLjPVeO8ACSa3DeD36c5SfyzDcTfkCX+nlLiT/wdY4h/YHUb4A+kSbXjv111zgvAkzcseV5Uf+/K5SwyJ4l/toH4G7LE31NK/Im/YwzxD6xuC/whgl+Pls454qr1fQsAqYjzJYPQImuS+GcbiL8hS/w9pcSf+DvGEP/A6vbAHwBSVa/l3gtAVZJ9ANKYRZYk8c82EH9Dlvh7Sok/8XeMIf6B1e2DP4DqoqTwI1+P9wIwcP2SIwL8LGJRbpL4ZxuIvyFL/D2lxJ/4O8YQ/8DqtsIfSHHg5I7ul3xp7wXg9FC9x7woJ0n8sw3E35Al/p5S4k/8HWOIf2B1m+GvABLZG+oNXgBkZNn9AM58NgDxj+wJNBB/Q5b4e0qJP/F3jCH+gdXth78CL5dHuh8M9QcvAAf7pAzg3uCinCTxzzYQf0OW+HtKiT/xd4wh/oHV7Yc/Tr/5z3fxLamEZgQvAACQIr0n+O8e8Y9aQvwNWeLvKSX+xN8xhvgHVrcn/gBUOpLv5M3JvQA8fUPXAIDMewiHT0H8XQ3E35Al/p5S4k/8HWOIf2B12+IPQB8a29F9KG9W7gUAABJB0X4K4u9qIP6GLPH3lBJ/4u8YQ/wDq9sZfyDRZKdlnlgXb9x14jEB3hE+BfF3NRB/Q5b4e0qJP/F3jCH+gdXtjT8Uj5dLPZcAkrvE9AoATr8KcGf4FMTf1UD8DVni7ykl/sTfMYb4B1a3Of4AILLDgj9iLgAyvPS/oHgx+oCuCuJvac97EO6LSBL/bJr4G/YRf+LvSRN/z5i5xh84Uu46lvs2/rUwXwAO9kkZit32c3gqiL+lPe9BuC8iSfyzaeJv2Ef8ib8nTfw9Y+YefwiwE30Xl63zzRcAAOjE0m8AeNl0QFcF8be05z0I90UkiX82TfwN+4g/8fekib9nTAPwB3B0TCt7YnZEXQAe3yInoejPP4ejgvhb2vMehPsiksQ/myb+hn3En/h70sTfM6Yx+ENV/xOlc0dj9kRdAABg9OTSuxV4gfhnG4i/IUv8PaXEn/g7xhD/wGriPyn1XGX8xLdjd0VfAJ7tkzcEui1cRfwj2/MehPsiksQ/myb+hn3En/h70sTfM6Zx+AOCW/G1C8Zi90VfAAAgObFsr0D+L3Cc0C+jgvjn9EUkiX82TfwN+4g/8fekib9nTEPxl2cqIz3fj15Y7wVg4kOCNnuOE/plVBD/nL6IJPHPpom/YR/xJ/6eNPH3jGkk/gBSTa/P+9AfX5jfCdAVG3ed+CkUH5x6HOJvbM97EO6LSBL/bJr4G/YRf+LvSRN/z5gG4w/BI5VdvR+IXjoRdb0CUIuC6nUAxol/dHveg3BfRJL4Z9PE37CP+BOMCiDEAAAL6klEQVR/T5r4e8Y0Gn9gXFL9YvTSSTGjC8DBzcufEuhe18mIf84+4m8rI/72XcTftov4E//4seExjccfUHy9XFp1MHrxpJjRBQAAtKw3A3iF+Jva8x6E+yKSxD+bJv6GfcSf+HvSxN8zpgn4C3C0snjs36MXT4sZXwCe3tp1HCrX1R4T/5x9xN9WRvztu4i/bRfxJ/7xY8NjmvGVPwCIfgH9570evXz6mJkOqMXG7SP3q+Cj9fQS/5y+iCTxz6aJv2Ef8Sf+njTx94xpEv6ieLBc6v1I9HJHzPgVgFoU0o5/BTAS20f8c/oiksQ/myb+hn3En/h70sTfM6ZZX/kDw4XO8X+OXu6JWbsAHPzSm58TYGtMD/HP6YtIEv9smvgb9hF/4u9JE3/PmObhD6jcNLp97QvRB/DErH0LAACgKhftHHkQkCtzSzO/MK4I74/vCTQQf0OW+HtKiT/xd4wh/oHVxD+UEuChcrHnQ4DU+1vIxKy9AgAAEFGkhU0AjoXKiH9OX0SS+GfTxN+wj/gTf0+a+HvGNPMrf+DVclq4Zjbxx6xfAAA8c9PSF1X087488c/pi0gS/2ya+Bv2EX/i70kTf8+Y5uKvCbAJu1cejT5ETsz6BQAABjZ3/Y8A90x/nvjn9EUkiX82TfwN+4g/8fekib9nTHPxByDfGCv2PhB9CEPMyQUAABbh5HUCPFV7TPxz+iKSxD+bJv6GfcSf+HvSxN8zpun444mKlrdEH8IYs/ufAKfFxl3DF2oqf1DgLQDxN2eJv30a8Xf31TmI+BN/SxB/03rTQQKpwUSTy8ZK3YejD2KMOXsFAACevqFrAIl+BoASf2OW+NunEX93X52DiD/xtwTxN603HSSUEpXPzSX+mOsLAAA8c0PXA4D0x/QQ/8i+QAPxz5lM/N19xiLi7xhD/AOrib8hBRG9tVzq+XH0QSJjzi8AADBw3tKvAHjYUkv8I/sCDcQ/ZzLxd/cZi4i/YwzxD6wm/oYUROUn5eW9M/6gH0s05AKAv5dq+qbyJwA8ESoj/pF9gQbinzOZ+Lv7jEXE3zGG+AdWE39DCgCeKuuiT6NP0ujD1BGNuQAAOPyFFcNJdfyjAF5y5Yl/ZF+ggfjnTCb+7j5jEfF3jCH+gdXE35CCAEc7qumV2H32YPRh6ow5/SkAV2zcefLSNNVfAbq09hzxj+wLNBD/nMnE391nLCL+jjHEP7Ca+BtSAHAKqu+tlFb9IfowM4iGvQJQi6c3L31UpfoPAKog/vF9gQbinzOZ+Lv7jEXE3zGG+AdWE39DCgCqovh0o/FHMy4AAHBoy1seVOgmBfzf5yD+tiD+tmMQf3efsYj4O8YQ/8Bq4m9I1dLXlku990cfZhaiKRcAADh0Y9f3RPFvziTxtwXxtx2D+Lv7jEXE3zGG+AdWE39DaiIvmyvF3szb5jcqmnYBAICBm5bfBcHNU54k/rYg/rZjEH93n7GI+DvGEP/AauJvSNXyW8eLPcXow8xiNPUCAACHtiy/TUW2AcTfHMTfdgzi7+4zFhF/xxjiH1hN/A0p4PT/vr9tvNi7LfowsxxNvwAAwOEty7aKps43PiD+7gbinzOZ+Lv7jEXE3zGG+AdWE39DCgAgkDvKxd6bc8oaEg3/McBQbLhj+CYBzrxtMPF3NxD/nMnE391nLCL+jjHEP7Ca+BtSE3npGy/2NORd/iwxry4AALChf+RaEb1LY1+dIP72XcTfU0r8ib9jDPEPrCb+hlQtfX2l2Ls7+jBzGPPuAgAAG7YPb4LibgAFUwPxt+8i/p5S4k/8HWOIf2A18TekAKAK1c9XSqu+G32YOY55eQEAgA39Q1dAZB+A5cFC4m/fRfw9pcSf+DvGEP/AauJvSAHAyUTxqbFS7/9GH6YBMW8vAABwYf+Jd6SS7gew1llA/O27iL+nlPgTf8cY4h9YTfwNKQhwVCW9urJr9aPRh2lQzOsLAABcWDy1Jq1U9gNyyZQE8bfvIv6eUuJP/B1jiH9gNfE3pADgyY5qetXonaufiz5MA2Ne/BhgKAauX3JkfFH6Xqg8dOZJ4m/fRfw9pcSf+DvGEP/AauJvSEFUflKpdL5nvuOPhfAKwJlQlQ3bR26E4nYACfE3ZIm/p5T4E3/HGOIfWE38LSmBbC93dW9Fn/g/52YexcK5AEzEBduHP5Km+AGAs2J7iX/sVOIfE8TfuIv4E//4seExzcd/WFSuKZd6fhx9kCbGgrsAAMD624cvlAQ/AnCxtYf4x04l/jFB/I27iD/xjx8bHtN8/J9INPn4WKn7cPRBmhzz/v8AuOL/t3YNjC1afhlUvhrtGPG3lRF/+y7ib9tF/Il//NjwmGbjr/qDSoJ3LUT8sVBfAZgcG/qHrlDI9wD0uvLEP3Yq8Y8J4m/cRfyJf/zY8Jjm4v9qAmwaK/Y+EH2IeRQL/gIAAH+zY6QbVf0OgKsmP0/8Y6cS/5gg/sZdxJ/4x48Nj2km/oJHOguFz57avvLF6EPMs2iJCwCAiZ8SOHGtqm4D0EX8Y6cS/5gg/sZdxJ/4x48Nj2ke/kNQ+VKl1L0HkHp/C/MqWucCMBHn3XZyVaFQvQvAxwHiby4j/vZdxN+2i/gT//ix4TFNwl+A/QVU/2W0uOb56APM42i5C0At1vUPXy2KbwJYc/oZ4h9bQPwdfcTftov4E//4seExzcH/ZUBurBR77o1evgCiZS8AALC2OPTWRW/gPyD4JwAdvjrib32a+NfVV+cg4k/8LUH8TetNB5mUqgD4ZiVdfAt2nz0YvXyBREtfAGqx7o7hiyTVIoAPT88Rf+vTxL+uvjoHEX/ibwnib1pvOsik1M8kwRfLO3ufjF68wKItLgC1WL9t8HJA7gTwNhD/iKeJf119dQ4i/sTfEsTftN50kIk/y0Mi+uVycdW+6KULNNrqAgAAl+7RzsHXhz+VKm4BsN5ZRPzt04i/u6/OQcSf+FuC+JvWmw6iwPMQ7KqUR+7G1y4Yi166gKPtLgC1uLhPF51aPHQNILcAWH0mQfzt04i/u6/OQcSf+FuC+JvW5yYUeEWhxfGuN+5E37o3ohe2QLTtBaAWq/teXLJ48bJrBel1qrLGV0f8s2nib9hH/Im/J038PWPmGn+VF0R015hW9qB07mj0shaKtr8A1OLSPdr52mtDH4PKFgCXTc4R/2ya+Bv2EX/i70kTf8+YucRf8bgm8vXK8lP3tutX/NODF4DpoSrr+oc+AJXNAC7X2D8j4m87BvF39xmLiL9jDPEPrG5b/BXAwyKyc2xXz8N1Hq9lgxeAQKy/deiCNME/QvA5AOfmNhB/2zGIv7vPWET8HWOIf2B1W+L/EiDfF5W9C/WT+hoRvAAY4tI92nns+ODVIskmKK5wfowy8bcdg/i7+4xFxN8xhvgHVrcV/lUofgqVveWT3fvxLanUeay2CV4AImPN7cMrFqlelQo+KcCVAArE33gM4u/uMxYRf8cY4h9Y3Rb4p6L4HQT7CtXCfad2rzxa53HaMngBmEFsuOP42vFKxycg+KQC7wRQmFpB/K1rwqXEn/g7xhD/wOqWxr8q0N8B8sMk7fjhaOmcI3Ueo+2DF4BZirV9Q29NOvT9iSSXK9Kr/vohRO4g/oY+1zPE3xzEP3e9eS3xbzL+glcV8ktNsb+i5f0onftanesZk4IXgLkIVTnv9qG/heB9qvJ3An03gJVn0pl649g6C4i/o4/423YRf+IfPzY8xvYX+AqA30Ll1ynkF5XiyscAqXctwxO8ADQo1t06fJEWqu+upvIeEVwy8XkEbyb+vlLiT/wdY4h/YPWCxX9UBAdV8Zio/kbR8dux4sqBOtcwIoIXgGbFfVpY98zIhqqkb1fo2yHyNlGsB3A+gLMmlxJ/S49xF/G37SL+xD9+bHCMKF5XpM8C+LMIDqYpnpCO9PGxP68+jH1SrXM0YwbBC8A8jPP7Xj9LE6xDgvOrmqxNkK5QwQpAVgA4R4CVCnQBABRnTfw9dgJYVptB/B19xN+2i/gT//DYEwAqABSCQZz++xkWwasAjonqcYUcV5HjhVSfryTybKXS+Sx2nz1oXc1oTPwFaUcRTeoWd6QAAAAASUVORK5CYII=","maskable-512":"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","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><defs><linearGradient id=\"g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#4aa5ff\"/><stop offset=\"1\" stop-color=\"#006ee6\"/></linearGradient></defs>\n<rect width=\"512\" height=\"512\" rx=\"116\" fill=\"url(#g)\"/>\n<g fill=\"none\" stroke=\"#fff\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"30\">\n<rect x=\"116\" y=\"136\" width=\"280\" height=\"254\" rx=\"48\"/><path d=\"M116 210h280M190 100v64M322 100v64\"/><path d=\"M192 300l42 42 88-90\" stroke-width=\"36\"/></g></svg>\n","badge-96":"iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAABmJLR0QA/wD/AP+gvaeTAAAFW0lEQVR4nO2dTW9VVRSGn0UNoEClcSDgx5BEOzCRWEyYSAlConHgUH+BQRScOBANYuLQkaJ/QGcNUcLAoKAm+IGgCcVExyJCjEhpScDJ62QTKm3P/rj73H3P7X6SDppzz1rrvqtn7Y9zug5UKpVKpVKpVPqMpM2SpiRdcz9TkjYPi7+BxolxRQu50oYo/fY38Li/vqWY6rq/gUfSTIMgM133F4qVcixJTcfNLGts/fYXyooSTiu3qQkoTE1AYWoCClMTUJjsI7+kVcB24DlgHLgfeBBYk9tXy1wHLgCXgfPAUeCkmd3M6SRbAiRtAt4CXgDW5bI7YFwDPgEOmdmfOQz2nABJq4EDwH7gnhxBdYDrwHvAu2Z2oxdDPSVA0kbgCLC1Fzsd5nvg+V6uhuQESHoMOAY8kGpjSLgAPGNm51JOTkqApA3Aj25wrcBFYMLM/og9MXoa6mr+kSr+/9gEfCrp7tgTU9YBbwBPJpw37GwBXm/Vg6RNkuYatnXnc07SK5IelbRgDeA7uYXYo/xJWuNif1XSdOB3nnXluR0kfRQQxA1JL0lqvLoGPQF3nLtC0h5JNwO+/+Hcsd8KYpW7j+oTf3ugvc7dkJE0GZCEGUkrQ+OKGQMmA1a4+8zsZKC9LxKPpdKzPzM7Abzm+dio24rJi6TDnsyf85WdO+x18qa8pJGAMeH93PEj6WuP070JNjv5WIqkfR4tTrQR/G8ep49kdzqgSBr3aPFrqK3glbCkWWBtw0fWmdlcqL0uI2ktMNvwkTkzC9oRjknAQD5VUIpcetQ7YoWpCShMTUBh7splyFcTK4tTr4DC1AQUpiagMDUBhakJKExNQGFqAgqTbR1Q94LSyJaAriFpAtjmfj1lZqcLh9SMZ/+7M6tgSWOSji3yFY5JGo2w0189hiEBTvwzDV/jaIStmoAYAsS/RdCDxrn0WBazIEljwHH39JqPbQGfycbQJyBS/L4z1AlIFP9UiyGl07UxIKLmz6cOwjlIFP+MpHsjfNQELIak9ZJOR4r/k6T7Iv1k0aP4SjjnijSx5p8FdprZP6l++0LuK0DSaMOKdCzBXmrZifbFMJQgSUdzCdNv8el6AiRtzSVQCfFz6lFqHRCy2twCHG8Sahhq/qAvxJZMwjCIH0WuS47wErRkyShVdtrSo4hDzyC8pICDIH5OPYo9nu5WnV8mlBAGoezk0qPo/wdIWg98DkzEnhvIz078v3MbzqVH0UHYzK4Cu4A27se2Jn5Ois+CXBJ2zysvOTgL7Bh08aPINeg02F8v6YfIwXUxojfWEuNtVY8iDjMkoS/iM6wJIH2Orzammp44+56AWY/Ppn9hjfUVeyX07S+f2zu5TQT3uogZhC96jj8cYauRyNlRidnOQ57jwT3kYhLgM7ozwpaXwCSUmmru8hyPbl3mJaBZx7SkkRb8Nj1K2LeaPy+eEUnnPVq00qxjt8epJO3J7vi2/wlJ+91PWyvnkDj2BujwdBuOV3maHsk1M5rM7nxAkLQjoGHT1ZiGTbEBfBiQ/ZuSXm6jHJXClZ29gS3LPmgzkI0RTfumXV+d8ZxT1H4haa2LfX9Azb9FdNO+lB3Md1yv6MpCDprZ2zEnpCRgNXCy9g5dwLfAZGx7+15aF58OWJAsFy4CT5iZb7G6gKTtaDO7BDzrGlcvd34HdqeITy/3A1y38MeBb1JtDAHfuabd06kGerohY2Z/uWX5IfdSg+XCHHAQ2O6qQTI5X2GyEXgTeNE1Lx1GZoCP3StMLucw2MZLfFYCT817ic8G1+q+a2uBOTfGXQJ+AT4DvjKzf0sHVqlUKpVKpVKpVCqVSnf5D51Vpyg2Pai/AAAAAElFTkSuQmCC"};
const BUILD = '29911b26fd';
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const MANIFEST = JSON.stringify({
  id: '/', name: 'График смен', short_name: 'Смены', lang: 'ru',
  description: 'Свободные смены, отчёты и часы — в одном приложении',
  start_url: '/?source=pwa', scope: '/', display: 'standalone', display_override: ['standalone'],
  orientation: 'portrait', background_color: '#f2f2f7', theme_color: '#f2f2f7',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
  shortcuts: [
    { name: 'Свободные смены', short_name: 'Календарь', url: '/?v=cal', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    { name: 'Отправить отчёт', short_name: 'Отчёт', url: '/?v=rep', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    { name: 'Мои часы', short_name: 'Часы', url: '/?v=me', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
  ],
});
// Service worker: страница и иконки берутся из кэша, если нет сети; данные (API) — всегда свежие с сервера
const SW = `const V='shifts-${BUILD}';const SHELL=['/','/manifest.webmanifest','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/icon.svg','/badge-96.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/tg/')||u.pathname.startsWith('/ava/'))return;
if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(V).then(x=>x.put('/',c));return res}).catch(()=>caches.match('/')));return}
e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res})))});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){d={body:e.data&&e.data.text()}}
const o={body:d.body||'',icon:'/icon-192.png',badge:'/badge-96.png',tag:d.tag||undefined,renotify:!!d.tag,data:{url:d.url||'/'},vibrate:[90,50,90],timestamp:Date.now()};
if(d.actions)o.actions=d.actions;e.waitUntil(self.registration.showNotification(d.title||'График смен',o))});
self.addEventListener('notificationclick',e=>{e.notification.close();let url=(e.notification.data&&e.notification.data.url)||'/';if(e.action==='take')url+=(url.includes('?')?'&':'?')+'take=1';
e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if(new URL(c.url).origin===location.origin&&'focus' in c){c.postMessage({type:'open',url});return c.focus()}}return clients.openWindow(url)}))});`;
const PNG = { '/apple-touch-icon.png': 'apple-touch-icon', '/icon-192.png': 'icon-192', '/icon-512.png': 'icon-512', '/maskable-512.png': 'maskable-512', '/badge-96.png': 'badge-96' };

export default {
  async fetch(request, env, ectx) {
    if (!env.DB) return new Response('Не подключена база D1 с именем DB (Settings → Bindings).', { status: 500 });
    await ensureSchema(env.DB);
    const url = new URL(request.url);
    const p = url.pathname;
    if (p.startsWith('/api/')) return handleApi(request, env, url, ectx);
    if (p === '/tg/webhook' && request.method === 'POST') return tgWebhook(request, env, ectx, url);
    const pf = p.match(/^\/p\/([0-9a-f]{32})\.jpg$/);
    if (pf && request.method === 'GET') return picGet(env, pf[1]);
    const xf = p.match(/^\/x\/([0-9a-f]{32})\/[^/]*$/);
    if (xf && request.method === 'GET') return exportGet(env, xf[1]);
    const av = p.match(/^\/ava\/(\d{1,9})\/([0-9a-f]{20})$/);
    if (av) return avatarPhoto(request, env, ectx, url, av[1], av[2]);
    if (p === '/manifest.webmanifest') return new Response(MANIFEST, { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'no-cache' } });
    if (p === '/sw.js') return new Response(SW, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache', 'service-worker-allowed': '/' } });
    if (PNG[p]) return new Response(b64(ICONS[PNG[p]]), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800' } });
    if (p === '/icon.svg' || p === '/favicon.ico') return new Response(ICONS.svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=604800' } });
    if (p === '/' || p === '/index.html' || /^\/i\/[0-9a-f]{40}$/.test(p)) {
      return new Response(HTML, {
        headers: {
          'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'referrer-policy': 'same-origin',
          // открывать страницу можно только у себя и внутри Telegram (Mini App в Telegram Web работает через iframe)
          'content-security-policy': "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org",
        },
      });
    }
    return new Response('Не найдено', { status: 404 });
  },
  // Cron Trigger (например каждые 15 минут): напоминания о сменах в Telegram
  async scheduled(event, env, ectx) {
    if (!env.DB) return;
    await ensureSchema(env.DB);
    const ctx = { db: env.DB, env, ectx, body: {}, q: {} };
    ectx.waitUntil(runReminders(ctx).catch((e) => console.error('cron', e)));
    ectx.waitUntil(flushAnnouncements(ctx).catch((e) => console.error('announce', e)));
  },
};
