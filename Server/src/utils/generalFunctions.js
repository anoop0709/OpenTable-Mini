import moment from 'moment';

const roundUpToSlotInterval = (time, interval) => {
  const minutes = time.minutes();
  const remainder = minutes % interval;

  if (remainder === 0) return time.clone().startOf('minute');

  const rounded = time
    .clone()
    .add(interval - remainder, 'minutes')
    .startOf('minute');
  return rounded;
};

export const generateBufferSlots = (restaurant, dateRequested) => {
  const {
    booking_cutoff_time,
    slot_interval,
    open_hours,
    seat_per_slot_capacity,
  } = restaurant;

  const now = moment();
  const bookingDate = moment(dateRequested, 'YYYY-MM-DD');
  const dayOfTheWeek = moment(dateRequested).format('ddd').toLowerCase();
  const cutOffTime = moment(booking_cutoff_time, 'HH:mm');

  if (!open_hours || !open_hours[dayOfTheWeek]) return [];
  if (!bookingDate.isValid()) {
    throw new Error('Invalid booking date.');
  }
  if (bookingDate.isBefore(now, 'day')) {
    throw new Error('Cannot book for past date.');
  }

  const openFrom = moment(open_hours[dayOfTheWeek].from, 'HH:mm');
  const openTo = moment(open_hours[dayOfTheWeek].to, 'HH:mm');
  let startTime;
  if (bookingDate.isSame(now, 'day') && now.isSameOrAfter(openFrom)) {
    startTime = roundUpToSlotInterval(now, slot_interval);
  } else {
    startTime = openFrom;
  }
  const endTime = moment.min(cutOffTime, openTo);

  const bufferSlots = [];
  while (startTime.isSameOrBefore(endTime)) {
    bufferSlots.push({
      slot_time: startTime.format('HH:mm'),
      available_seats: seat_per_slot_capacity,
    });
    startTime.add(slot_interval, 'minutes');
  }
  return bufferSlots;
};

export const generateResponseWithSlots = (restaurants, peopleCount, date) => {
  if (!restaurants.length) {
    return [];
  }

  return restaurants.map((restaurant) => {
    const { seat_per_slot_capacity } = restaurant;
    const slotMap = {};
    const { slotsBooked = [], slotsHold = [] } = restaurant;

    for (const { slot_time, booked_seats_per_slot } of slotsBooked) {
      const availableSeats = seat_per_slot_capacity - booked_seats_per_slot;
      slotMap[slot_time] = availableSeats >= peopleCount ? availableSeats : 0;
    }

    for (const { slot_time, totalSeatsOnHold } of slotsHold) {
      const previouslyAvailable = slotMap[slot_time] ?? seat_per_slot_capacity;
      const newAvailable = previouslyAvailable - totalSeatsOnHold;
      slotMap[slot_time] = newAvailable >= peopleCount ? newAvailable : 0;
    }

    const bufferSlots = generateBufferSlots(restaurant, date);

    bufferSlots.forEach((bufferSlot) => {
      if (
        !(bufferSlot.slot_time in slotMap) &&
        bufferSlot.available_seats >= peopleCount
      ) {
        slotMap[bufferSlot.slot_time] = bufferSlot.available_seats;
      }
    });
    restaurant.slotsAvailable = Object.fromEntries(
      Object.entries(slotMap)
        .filter(([_, value]) => value !== 0)
        .sort(([a], [b]) => {
          const [ah, am] = a.split(':').map(Number);
          const [bh, bm] = b.split(':').map(Number);
          return ah !== bh ? ah - bh : am - bm;
        })
    );
    delete restaurant.slotsBooked;
    delete restaurant.slotsHold;
    return restaurant;
  });
};
