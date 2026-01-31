import express from 'express';
import {
  menuByRestaurantIdHandler,
  restaurantByIdHandler,
  searchRestaurantsHandler,
} from '../controller/restaurantsHelperFunctions.js';

const router = express.Router();

router.post('/search', searchRestaurantsHandler);
router.get('/select-restaurant', restaurantByIdHandler);
router.get('/menu/:restaurantId', menuByRestaurantIdHandler);

export default router;
