// Connects the Express server to MongoDB Atlas using Mongoose
import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

// On some Windows computers Node cannot read Atlas's mongodb+srv address (querySrv ECONNREFUSED).
// Using Google and Cloudflare DNS servers fixes it.
dns.setServers(['8.8.8.8', '1.1.1.1']);

export async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  await mongoose.connect(env.mongodbUri);
  console.log('Connected to MongoDB');
}
