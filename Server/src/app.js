import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import Users from './routes/users.js';
import Restaurants from './routes/restaurants.js';
import cookieParser from 'cookie-parser';
import noCache from 'nocache';
import fileupload from 'express-fileupload';
import './config/dbConfig.js';
import { corsOptions } from './config/corsConfig.js';
import { generalRateLimiter } from './middleWare/rateLimiter.js';

const app = express();

dotenv.config();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(noCache());
app.use(fileupload());
app.use(cors(corsOptions));
app.use(generalRateLimiter);
app.listen(process.env.PORT);

app.use('/user', Users);
app.use('/restaurants', Restaurants);
