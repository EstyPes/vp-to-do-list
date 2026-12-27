# VP To-Do List

A board-based to-do app with lists and cards that you can drag and drop.

Built with **React** (Vite) on the frontend and **Node.js / Express** with **SQLite** on the backend.

## Project structure

```
client/   React frontend (Vite)
server/   Express API and SQLite database
```

## Running locally

You need Node.js 20 or newer.

Open two terminals.

**Terminal 1: server**
```
cd server
npm install
npm run dev
```
The API runs at http://localhost:3001.

**Terminal 2: client**
```
cd client
npm install
npm run dev
```
Open http://localhost:5173 in your browser. The client sends `/api` requests to the server.

## Features

### Level 1: Basic app
- [x] Sign up and log in with email and password
- [x] Several boards, private to each user
- [x] Add, rename and delete lists
- [x] Add, edit and delete cards
- [ ] Drag and drop cards, with the order saved
- [ ] Card details: description, due date, labels, checklist

### Level 2: Teamwork app
Coming after Level 1.
