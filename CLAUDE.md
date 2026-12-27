# VP To-Do List: notes for Claude

A school assignment: a board-based to-do app (boards → lists → cards), built one feature at a time.
GitHub: https://github.com/EstyPes/vp-to-do-list

## How we work

- **One feature per session.** Build only the feature the user asks for. Don't start the next one.
- **Never commit or push unless the user says so.** When a feature is done and tested, stop, summarize the
  changed files and suggest a one-line commit message.
- When a feature is done, tick its box in the README checklist.
- Explain things in plain language. The user is learning.

## Stack

- `client/`: React 19 + Vite. Plain JavaScript (`.jsx`), no TypeScript, no router library, no CSS framework.
- `server/`: Node.js + Express 5 + SQLite (`better-sqlite3`). ES modules.
- Run: `cd server && npm run dev` (port 3001), and `cd client && npm run dev` (port 5173). Vite proxies `/api` to the server.

## Conventions

- **Database:** tables are created in `server/src/db.js` with `CREATE TABLE IF NOT EXISTS`. There's no migration tool,
  so new columns on existing tables need an `ALTER TABLE` guarded by a check.
- **Auth:** session cookie. Protect routes with `requireAuth` from `server/src/auth.js`, which sets `req.user = { id, email }`.
- **Privacy:** every query must make sure the data belongs to `req.user.id`. Other users' data returns 404 "not found",
  never 403. See `server/src/boards.js` (`findOwnBoard`) for the pattern.
- **API:** one router file per resource, mounted in `server/src/index.js`. Responses look like `{ board }`, `{ boards }`,
  or `{ error: "message" }`. Validate and trim input; return 400 with a friendly message.
- **Client:** call the server with `api(path, { method, body })` from `client/src/api.js`. It throws an `Error` that
  carries the server's message. Use `InlineEdit.jsx` for click-to-rename. Pages are chosen by the URL hash in `App.jsx`
  (`#/`, `#/boards/:id`). All styles are in `client/src/index.css`.
- **Testing:** never touch the real database (`server/data/todo.db`). Start a test server on another port with a temp
  database, e.g. `DB_PATH=$TEMP/todo-test/test.db PORT=3101 node src/index.js`, test with curl (including a second
  user trying to reach the first user's data), then stop only that process. Also run `npm run build` and
  `npm run lint` in `client/`.

## Progress

The README checklist shows what's done; the next feature is the first unticked item.
Level 2 (teamwork app): the user will provide the requirements after Level 1.
