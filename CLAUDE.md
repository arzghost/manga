# Кадр · правила проекта

Стек — Next.js App Router, React, TypeScript, Tailwind и данные в памяти локального Node-процесса. Версии пакетов смотрите в lock-файле.

Команды из package.json: `npm run dev`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`, `npm start` и `npm run eval:live`.

Сессии и запись обрабатываются в `lib/server.ts`. Поиск по расписанию и FAQ — в `lib/retrieval.ts`. Сетевой запрос к TokenHarbor и проверка ответа — в `lib/match.ts`. Ключ используется только на сервере. Для evals вводите синтетические вопросы и сохраняйте фактические ответы. Решения — в DECISIONS.md, спецификация записи — в docs/specs.
