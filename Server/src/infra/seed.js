import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import RestaurantMenu from '../model/restaurantMenuSchema.js';

dotenv.config();
const { MONGO_DB } = process.env;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataPath = path.join(__dirname, 'menu.json');
const restaurantMenu = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

async function seedDB() {
  try {
    if (!MONGO_DB) {
      throw new Error('MONGO_URI not found in environment');
    }

    await mongoose.connect(MONGO_DB, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('MongoDB connected');

    const inserted = await RestaurantMenu.insertMany(restaurantMenu);
    console.log(`✅ Successfully inserted ${inserted.length} restaurants menu`);
  } catch (err) {
    console.error('❌ Seeding failed:', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit();
  }
}

seedDB();
