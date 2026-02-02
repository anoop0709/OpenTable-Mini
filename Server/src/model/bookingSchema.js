import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const menuSelectedByUser = new Schema(
  {
    item_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'Menu',
    },
    item_qty: {
      type: Number,
      required: true,
    },
  },
  { _id: false }
);

const usersInThisBooking = new Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    is_host: {
      type: Boolean,
      default: false,
    },
    menu: {
      type: [menuSelectedByUser],
      default: [],
    },
  },
  { _id: false }
);

const bookingSchema = new Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'Restaurant',
    },
    host_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    date: {
      type: String,
      required: true,
    },
    time: {
      type: String,
      required: true,
    },
    people_count: {
      type: Number,
      required: true,
    },
    people_joined: {
      type: Number,
      default: 1,
      validate: {
        validator: function (value) {
          return value <= this.people_count;
        },
        message: `People joined cannot exceed people count`,
      },
    },
    can_join: {
      type: Boolean,
      required: true,
      default: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'confirmed', 'cancelled'],
    },
    users: {
      type: [usersInThisBooking],
      required: true,
      validate: [(array) => array.length > 0, 'At least one user is required'],
    },
  },
  { timestamps: true }
);
bookingSchema.index({ restaurant_id: 1, date: 1, time: 1 });
bookingSchema.index({ host_user_id: 1, date: 1, time: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ 'users.user_id': 1 });
const Booking = model('Booking', bookingSchema);

export default Booking;
