import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';

const app = createApp();

connectDatabase()
  .then(() => {
    app.listen(env.PORT, () => console.log(`API listening on ${env.PORT}`));
  })
  .catch(() => {
    console.error('Database connection failed');
    process.exit(1);
  });

export { app };
