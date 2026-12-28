import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "../models.js";
await mongoose.connect(process.env.MONGODB_URI);
for (const n of [1, 2]) {
  const username = process.env[`USER${n}_USERNAME`] || `user${n}`;
  const password = process.env[`USER${n}_PASSWORD`] || `changeme${n}`;
  await User.updateOne(
    { username },
    { passwordHash: await bcrypt.hash(password, 10) },
    { upsert: true },
  );
  console.log(
    process.env[`USER${n}_PASSWORD`]
      ? `Seeded ${username}`
      : `Seeded ${username} / ${password} (dev default)`,
  );
}
await mongoose.disconnect();
