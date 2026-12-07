import 'dotenv/config';
import { createApp } from './app.js';
import { createStore } from './store.js';

const production = process.env.NODE_ENV === 'production';
if (production && !process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in production.');
const store = await createStore({ mongoUri: process.env.MONGODB_URI });
const app = await createApp(store);
const port = Number(process.env.PORT || 3001);
const server = app.listen(port, process.env.HOST || '127.0.0.1', () => {
  console.log(`Maxam API ready at http://${process.env.HOST || '127.0.0.1'}:${port} (${store.mode} storage)`);
  if (store.mode === 'demo') console.log('Demo mode: local data persists in .local/store.json. No real payments are accepted for demo products.');
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { server.close(async () => { await store.close(); process.exit(0); }); });
