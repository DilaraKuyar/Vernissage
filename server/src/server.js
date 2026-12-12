// Server entry point that connects to MongoDB and starts listening
import app from './app.js';
import { connectDB } from './config/db.js';
import { checkJwtSecret, env } from './config/env.js';

async function start() {
  try {
    checkJwtSecret();
    await connectDB();
    app.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
