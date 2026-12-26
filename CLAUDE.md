# График смен (grafik)

Приложение графика смен + отчёты «Машинки» и «Вата» + Telegram-бот @OtchetaysyaBot.
Работает на Cloudflare Worker `grafik` (https://grafik.brootai.workers.dev), база D1 `shifts`.

## Как вносить изменения
1. Правки — только в `src/server.js` (сервер, бот) и `src/app.html` (приложение). Иконки — `src/icons.json`.
2. Собрать: `node build.mjs` → обновляется `worker.js` (его не править руками).
3. Проверить: `for f in test profile reports bot access push cut machines; do node --no-warnings test/$f.mjs | grep -E "✗|Пройдено"; done`
   Проверки в браузере: `PORT=8820 node --no-warnings test/serve.mjs &` и `PORT=8820 python3 test/ui_v2.py` (также ui_m.py, ui_new.py).
4. Закоммитить `src/`, `worker.js`, тесты и запушить в `main` — Cloudflare сам выложит воркер (Workers Builds, `wrangler.jsonc`).
5. Убедиться, что выложилось: в выложенном коде `const BUILD = '<хэш>'` совпадает с `worker.js`.

## Важно
- Владелец: Telegram ID 6254951831 (полные права, управлять им нельзя).
- Секрет `TELEGRAM_BOT_TOKEN` хранится в Cloudflare, не в репозитории.
- Отчёты в группы уходят через Rich Message (`sendRichMessage`), фото чека — файлом (attach://check);
  при ошибке — запасные варианты. Отправка в Telegram идёт в фоне, приложение спрашивает `reports/status`.
- Пользователь пишет по-русски, объяснять просто.
