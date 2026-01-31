import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const menuItemSchema = new Schema({
  item_category: {
    type: String,
    required: true,
    enum: ['starter', 'main', 'sidedish', 'platters', 'dessert', 'beverage'],
  },
  item_name: {
    type: String,
    required: true,
  },
  item_description: {
    type: String,
  },
  item_price: {
    type: String,
    required: true,
    validate: {
      validator: (v) => /^\d+(\.\d{2})?$/.test(v),
      message: 'Invalid price format',
    },
  },
  diet_type: {
    type: String,
    enum: ['veg', 'non-veg', 'vegan'],
    required: true,
  },
  cusine_type: {
    type: String,
    required: true,
  },
  images: {
    type: [String],
    default: [],
  },
});

const restaurantMenuSchema = new Schema(
  {
    restaurant_id: {
      type: Schema.Types.ObjectId,
      ref: 'restaurants',
      required: true,
    },
    menu: {
      type: [menuItemSchema],
      required: true,
    },
  },
  { timestamps: true }
);

const RestaurantMenu = model('RestaurantMenu', restaurantMenuSchema);

export default RestaurantMenu;
