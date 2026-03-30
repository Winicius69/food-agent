# Food Agent

Food Agent is a modern React dashboard for restaurant order management. It opens to a dashboard layout with a left sidebar and a Kanban board for restaurant orders.

## Stack

- React 18
- TypeScript
- Vite 5
- Plain CSS for a lightweight SaaS-style UI

## Project structure

```text
food-agent/
├── index.html
├── package.json
├── src/
│   ├── components/
│   │   ├── KanbanBoard.tsx
│   │   ├── OrderCard.tsx
│   │   └── Sidebar.tsx
│   ├── data/
│   │   └── orders.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the dev server:

   ```bash
   npm run dev
   ```

3. Open the local URL shown by Vite, typically:

   ```text
   http://localhost:5173
   ```

## Build for production

```bash
npm run build
```
