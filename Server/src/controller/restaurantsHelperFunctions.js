import Restaurant from '../model/restaurantSchema.js';
import RestaurantMenu from '../model/restaurantMenuSchema.js';
import {
  createSearchRestaurantPipeline,
  restaurantMenuPipeline,
} from '../utils/aggregations.js';
import { PATH_NAMES } from '../constants/constants.js';
import { generateResponseWithSlots } from '../utils/generalFunctions.js';
import { searchRestaurantValidation } from '../validation/searchRestaurantValidation.js';

export const searchRestaurantsHandler = async (req, res) => {
  try {
    const { error, value } = searchRestaurantValidation.validate(req?.body);
    if (error) {
      throw new Error(error);
    }
    const { searchQuery, date, time, peopleCount } = value;
    const pipeline = createSearchRestaurantPipeline({
      keyword: searchQuery,
      pathNames: PATH_NAMES,
      date,
    });

    const restaurants = await Restaurant.aggregate(pipeline);
    const response = generateResponseWithSlots(restaurants, peopleCount, date);
    return res.status(200).json({ data: response });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const restaurantByIdHandler = async (req, res) => {
  try {
    const { restaurantId, date, peopleCount } = req?.query;
    let response;
    if (date && peopleCount) {
      const pipeline = createSearchRestaurantPipeline({
        date,
        restaurantId,
      });
      const restaurants = await Restaurant.aggregate(pipeline);
      response = generateResponseWithSlots(restaurants, peopleCount, date);
    } else {
      response = await Restaurant.findById({ _id: restaurantId });
    }

    return res.status(200).json({ data: response });
  } catch (error) {
    return res.status(401).send(error.message);
  }
};

export const menuByRestaurantIdHandler = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const menuPipeline = restaurantMenuPipeline(restaurantId);
    const menuResponse = await RestaurantMenu.aggregate(menuPipeline);
    return res.status(200).json({ data: menuResponse });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};
