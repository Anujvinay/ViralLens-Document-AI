import mongoose from 'mongoose';
import { env } from './config.js';
export async function connectDatabase() { await mongoose.connect(env.MONGODB_URI); await mongoose.connection.db?.command({ ping: 1 }); }
