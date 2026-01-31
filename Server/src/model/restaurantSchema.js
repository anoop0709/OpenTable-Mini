import mongoose from 'mongoose';

const { Schema } = mongoose;

const restaurantSchema = new Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  address: {
    address_line_1: { type: String, required: true },
    address_line_2: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    country: { type: String, default: 'India', required: true },
  },
  phone_number: { type: String, required: true },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: function (value) {
          return (
            value.length === 2 &&
            value[0] >= -180 &&
            value[0] <= 180 && // Longitude
            value[1] >= -90 &&
            value[1] <= 90
          ); // Latitude
        },
        message: 'Coordinates must be [longitude, latitude]',
      },
    },
  },
  seat_per_slot_capacity: { type: Number, required: true },
  slot_interval: { type: Number, default: 30, required: true }, // in minutes
  booking_cutoff_time: { type: String, default: '22:00', required: true },
  open_hours: {
    type: Map,
    of: {
      from: { type: String },
      to: { type: String },
    },
    required: true,
  },
  images: { type: [String], required: true },
  cuisine: { type: [String], required: true },
  payment_options: { type: [String], required: true },
  is_parking_available: { type: Boolean, default: false },
  accessibility_and_inclusion: { type: [String], default: [] },
  seating_option: { type: [String], default: [] },
  requires_advance_payment: { type: Boolean, default: false },
  tags: { type: [String], default: [] },
});

// Add geospatial index for location
restaurantSchema.index({ location: '2dsphere' });

const Restaurant = mongoose.model('restaurants', restaurantSchema);

export default Restaurant;
