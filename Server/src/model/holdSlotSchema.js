import mongoose from 'mongoose';

const { Schema } = mongoose;

const slotHoldSchema = new Schema(
  {
    restaurant_id: { type: mongoose.Schema.Types.ObjectId, required: true },
    slot_date: { type: String, required: true },
    slot_time: { type: String, required: true },
    total_seats_hold: { type: Number, required: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, required: true },
    expires_at: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true }
);

const SlotHold = mongoose.model('slotholds', slotHoldSchema);

export default SlotHold;
