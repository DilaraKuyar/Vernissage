// Connects the Express server to MongoDB Atlas using Mongoose
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  await mongoose.connect(env.mongodbUri);
  console.log('Connected to MongoDB');
}
