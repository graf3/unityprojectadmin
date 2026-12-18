# UNITY PROJECT — Session Generator

## Структура
- `server.js` — сервер и отправка Discord Embed через webhook.
- `public/index.html` — страница генератора.
- `public/app.js` — предпросмотр, дата и обратный отсчёт.
- `public/style.css` — оформление.

## Запуск локально
1. Установите Node.js 18 или новее.
2. Выполните `npm install`.
3. Установите переменную окружения `DISCORD_WEBHOOK_URL` со ссылкой Discord webhook.
4. Выполните `npm start`.

## Render
Root Directory: пустое (корень репозитория, если загружена вся папка как корень).
Build Command: `npm install`
Start Command: `npm start`

Добавьте `DISCORD_WEBHOOK_URL` в Environment на Render. Не помещайте webhook в файлы проекта, GitHub или публичные сообщения.
