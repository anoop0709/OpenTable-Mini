import express from 'express';
import {
  menuByRestaurantIdHandler,
  restaurantByIdHandler,
  searchRestaurantsHandler,
} from '../controller/restaurantsHelperFunctions.js';
import { userAuthentication } from '../middleWare/authorizer.js';

const router = express.Router();

router.post('/search', searchRestaurantsHandler);
router.get('/select-restaurant', restaurantByIdHandler);
router.get('/menu/:restaurantId', userAuthentication, menuByRestaurantIdHandler);

export default router;
