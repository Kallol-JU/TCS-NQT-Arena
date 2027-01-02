import 'dotenv/config';
import mongoose from 'mongoose';
import { Attempt } from '../models.js';

await mongoose.connect(process.env.MONGODB_URI);
const result = await Attempt.deleteMany({});
console.log(`Cleared ${result.deletedCount} attempt(s). User accounts were kept untouched.`);
await mongoose.disconnect();
