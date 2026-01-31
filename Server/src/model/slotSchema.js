import mongoose from 'mongoose';

const { Schema } = mongoose;

const slotSchema = new Schema(
  {
    restaurant_id: {
      type: Schema.Types.ObjectId,
      ref: 'restaurants',
      required: true,
    },
    slot_date: { type: String, required: true },
    slot_time: { type: String, required: true },
    booked_seats_per_slot: { type: Number, required: true },
    max_seats_per_slot: { type: Number, required: true },
  },
  { timestamps: true }
);
slotSchema.index({ restaurant_id: 1, slot_date: 1, slot_time: 1 });
const Slot = mongoose.model('slots', slotSchema);

export default Slot;
