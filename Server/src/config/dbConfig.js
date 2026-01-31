import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

const { MONGO_DB } = process.env;

mongoose
  .connect(MONGO_DB)
  .then((result) => {
    console.log('database successfully connected');
  })
  .catch((err) => {
    console.log(err.message);
  });
mongoose.set('strictQuery', false);
