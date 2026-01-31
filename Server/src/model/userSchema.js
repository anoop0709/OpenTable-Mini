import mongoose from 'mongoose';

const { Schema } = mongoose;

const userbooking = new Schema(
  {
    booking_reference: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: { type: String },
    phone_number: { type: String, required: true, unique: true },
    country_code: { type: String, required: true },
    email: { type: String },
    is_verified: { type: Boolean, default: false },
    refreshToken: { type: String, default: null },
    user_bookings: [userbooking],
    booking_invitations: [userbooking],
  },
  { timestamps: true }
);

const User = mongoose.model('users', userSchema);

export default User;
