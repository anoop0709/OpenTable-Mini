import {
  bookingValidation,
  phoneNumberValidation,
} from '../validation/userValidations.js';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import {
  canCancelBooking,
  generateBookingQr,
  generateJWTtokens,
  generateUserResponse,
  isDateTimeExpired,
  twilioSendOtp,
  twilioVerifyOtp,
} from '../utils/helperFunctions.js';
import User from '../model/userSchema.js';
import {
  COOKIE_OPTIONS,
  MAX_AGE_DAY,
  MAX_AGE_HOUR,
  TIME_TO_HOLD_SLOT,
} from '../constants/constants.js';
import Booking from '../model/bookingSchema.js';
import SlotHold from '../model/holdSlotSchema.js';
import Slot from '../model/slotSchema.js';
import mongoose, { Types } from 'mongoose';
import {
  bookingPipeline,
  holdSeatsPipeline,
  invitationPipeline,
} from '../utils/aggregations.js';
import moment from 'moment';

dotenv.config();

export const sendOtp = async (req, res) => {
  try {
    const { error, value } = phoneNumberValidation.validate(req?.body);
    if (error) {
      throw new Error(error);
    }
    const { phoneNumber, countryCode } = value;

    const otpSendResponse = await twilioSendOtp(countryCode, phoneNumber);
    return res.status(200).json(otpSendResponse);
  } catch (error) {
    return res.status(401).send(error.message);
  }
};

export const userLogin = async (req, res) => {
  try {
    const { phoneNumber, countryCode, otpCode, name } = req.body;
    const otpVerifyResponse = await twilioVerifyOtp(
      countryCode,
      phoneNumber,
      otpCode
    );
    if (
      !otpVerifyResponse ||
      otpVerifyResponse?.status !== 'approved' ||
      !otpVerifyResponse?.valid
    ) {
      throw new Error('something went wrong!');
    }

    const filter = { phone_number: phoneNumber };
    const dataToInsert = {
      name: name,
      phone_number: phoneNumber,
      country_code: countryCode,
      is_verified: true,
    };

    const user = await User.findOneAndUpdate(
      filter,
      { $setOnInsert: dataToInsert },
      {
        new: true,
        upsert: true,
      }
    );
    const { accessToken, refreshToken } = generateJWTtokens(user, true);
    user.refreshToken = refreshToken;
    await user.save();
    const userResponse = generateUserResponse(user);
    return res
      .cookie('accessToken', accessToken, {
        ...COOKIE_OPTIONS,
        maxAge: MAX_AGE_HOUR,
      })
      .cookie('refreshToken', refreshToken, {
        ...COOKIE_OPTIONS,
        maxAge: MAX_AGE_DAY,
      })
      .status(200)
      .json({
        message: 'Login successful',
        data: { user: userResponse },
      });
  } catch (error) {
    return res.status(401).send(error.message);
  }
};

export const userLogout = (req, res) => {
  try {
    return res
      .clearCookie('accessToken', COOKIE_OPTIONS)
      .clearCookie('refreshToken', COOKIE_OPTIONS)
      .status(200)
      .json({
        message: 'user logged out',
        data: { user: null },
      });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const refreshUser = async (req, res) => {
  try {
    const refreshToken = req?.cookies?.refreshToken;
    if (!refreshToken) {
      return res.status(200).json({
        data: { user: null },
      });
    }
    const { JWT_SECRET_REFRESH_KEY } = process.env;
    
    // Decode without verification first to get userId
    let decodedToken;
    try {
      decodedToken = jwt.decode(refreshToken);
      if (!decodedToken || !decodedToken.sub) {
        throw new Error('Invalid token structure');
      }
    } catch (error) {
      return res.status(200).json({ data: { user: null } });
    }

    const userId = decodedToken.sub;
    const userDetails = await User.findOne({ _id: userId });
    
    if (!userDetails || userDetails.refreshToken !== refreshToken) {
      return res.status(200).json({ data: { user: null } });
    }

    // Now verify the token
    jwt.verify(refreshToken, JWT_SECRET_REFRESH_KEY, (err, decoded) => {
      if (err) {
        return res.status(200).json({ data: { user: null } });
      }
      const { accessToken } = generateJWTtokens(userDetails);
      const userResponse = generateUserResponse(userDetails);
      return res
        .cookie('accessToken', accessToken, {
          ...COOKIE_OPTIONS,
          maxAge: MAX_AGE_HOUR,
        })
        .status(200)
        .json({
          message: 'token refreshed successful',
          data: { user: userResponse },
        });
    });
  } catch (error) {
    return res.status(403).send(error.message);
  }
};

export const getUserHandler = async (req, res) => {
  try {
    const user = req?.user;
    const userDetails = await User.findOne({ _id: user.sub });
    const userResponse = generateUserResponse(userDetails);
    return res.status(200).json({
      data: { user: userResponse },
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const holdSlotHandler = async (req, res) => {
  try {
    const { restaurantId, date, time, peopleCount, maxSeatsPerSlot } = req.body;
    const { error } = bookingValidation.validate({
      date,
      time,
      peopleCount,
      maxSeatsPerSlot,
    });
    if (error) {
      throw new Error(error);
    }
    const user = req?.user;
    
    // Check if user already has an active hold for this slot
    const existingHold = await SlotHold.findOne({
      restaurant_id: new Types.ObjectId(restaurantId),
      slot_date: date,
      slot_time: time,
      user_id: new Types.ObjectId(user.sub),
    });
    
    if (existingHold) {
      return res.status(200).json(existingHold);
    }
    
    const pipeline = holdSeatsPipeline(restaurantId, date, time);
    const [seatsBooked = [], seatsHold = []] = await Promise.all([
      Slot.find(
        {
          restaurant_id: new Types.ObjectId(restaurantId),
          slot_date: date,
          slot_time: time,
        },
        {
          _id: 0,
          booked_seats_per_slot: 1,
        }
      ),
      SlotHold.aggregate(pipeline),
    ]);
    const totalHold = seatsHold[0]?.totalSeatsHold || 0;
    const totalBooked = seatsBooked[0]?.booked_seats_per_slot || 0;
    const isSeatsAvailableToHold =
      Number(maxSeatsPerSlot) - (Number(totalBooked) + Number(totalHold)) >=
      Number(peopleCount);
    if (!isSeatsAvailableToHold) {
      throw new Error('The slot you trying to book is not available now');
    }
    const slotHoldResponse = await SlotHold.create({
      restaurant_id: restaurantId,
      slot_date: date,
      slot_time: time,
      total_seats_hold: peopleCount,
      user_id: user.sub,
      expires_at: new Date(Date.now() + TIME_TO_HOLD_SLOT),
    });
    return res.status(201).json(slotHoldResponse);
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const confirmBookingHandler = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { restaurantId, date, time, peopleCount, maxSeatsPerSlot } = req.body;
    const { error } = bookingValidation.validate({
      date,
      time,
      peopleCount,
      maxSeatsPerSlot,
    });
    if (error) {
      throw new Error(error);
    }
    const { sub } = req.user;

    // Step 1️ Fetch holds and existing bookings
    const [slotHolded, userBookings] = await Promise.all([
      SlotHold.find({
        restaurant_id: new Types.ObjectId(restaurantId),
        slot_date: date,
        slot_time: time,
        user_id: new Types.ObjectId(sub),
      }).session(session),
      Booking.find({
        date,
        time,
        host_user_id: sub,
      }).session(session),
    ]);

    // Step 2️ Validation checks
    if (!slotHolded.length) {
      throw new Error('Slot booking time out, please try again');
    }
    if (userBookings.length && userBookings[0].status !== 'cancelled') {
      await SlotHold.findOneAndDelete({ _id: slotHolded[0]?._id }, { session });
      throw new Error(`You already have a reservation at ${time} on ${date}`);
    }

    // Step 3️ Create booking
    const userBookingObj = {
      user_id: sub,
      is_host: true,
    };

    const bookingObj = {
      restaurant_id: restaurantId,
      host_user_id: sub,
      date,
      time,
      people_count: peopleCount,
      people_joined: 1,
      status: 'confirmed',
      users: [userBookingObj],
    };

    const booking = await Booking.create([bookingObj], { session });
    if (!booking?.[0]) throw new Error('Booking creation failed');
    const bookingDoc = booking[0];

    // Step 4️ Update or insert slot
    const slotObj = {
      restaurant_id: restaurantId,
      slot_date: date,
      slot_time: time,
      max_seats_per_slot: maxSeatsPerSlot,
    };

    const slot = await Slot.findOneAndUpdate(
      {
        restaurant_id: new Types.ObjectId(restaurantId),
        slot_date: date,
        slot_time: time,
      },
      {
        $inc: { booked_seats_per_slot: peopleCount },
        $setOnInsert: slotObj,
      },
      {
        new: true,
        upsert: true,
        session,
      }
    );

    // Prevent overbooking
    if (slot.booked_seats_per_slot > slot.max_seats_per_slot) {
      throw new Error('Slot overbooked, please select another time');
    }

    // Step 5️ Update user bookings + cleanup slot hold
    const [userResponse] = await Promise.all([
      User.findOneAndUpdate(
        { _id: sub },
        {
          $addToSet: {
            user_bookings: {
              booking_reference: new Types.ObjectId(bookingDoc._id),
            },
          },
        },
        { new: true, session }
      ),
      SlotHold.findOneAndDelete(
        { _id: new Types.ObjectId(slotHolded[0]?._id) },
        { session }
      ),
    ]);

    // Step 6️ Commit transaction
    await session.commitTransaction();
    session.endSession();

    const formattedUser = generateUserResponse(userResponse);

    return res.status(200).json({
      message: 'Booking Confirmed',
      data: { booking: bookingDoc, user: formattedUser },
    });
  } catch (error) {
    // Rollback all writes
    await session.abortTransaction();
    session.endSession();
    console.error('Transaction rolled back:', error.message);
    return res.status(500).send(error.message);
  }
};

export const getSlotHoldByUser = async (req, res) => {
  try {
    const { slotHoldId } = req.params;
    const { sub } = req.user;
    const activeHoldedSlotByUser = await SlotHold.find({
      _id: new Types.ObjectId(slotHoldId),
      user_id: new Types.ObjectId(sub),
    });
    if (!activeHoldedSlotByUser || !activeHoldedSlotByUser.length) {
      throw new Error('slot expired or not found');
    }
    return res.status(200).json({ data: activeHoldedSlotByUser });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const cancelActiveSlotHolded = async (req, res) => {
  try {
    const { restaurantId, date, time } = req.body;
    const user = req?.user;
    const { sub } = user;
    const activeHoldedSlotByUser = await SlotHold.findOneAndDelete({
      restaurant_id: new Types.ObjectId(restaurantId),
      slot_date: date,
      slot_time: time,
      user_id: sub,
    });
    return res.status(200).json({
      data: activeHoldedSlotByUser,
      message: 'User booking not comfirmed',
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

// if user click the invitation link and logged in then not joined the invitation at that point, keep the initation to the user invitations for later joining.
export const saveToInvitationHandler = async (req, res) => {
  try {
    const { bookingId } = req.body;
    const user = req?.user;
    // Find the booking first
    const booking = await Booking.findOne({ _id: bookingId });
    if (!booking) {
      throw new Error('Error retriving Booking');
    }

    const userDetails = await User.findOneAndUpdate(
      { _id: user?.sub },
      {
        $addToSet: {
          booking_invitations: {
            booking_reference: new Types.ObjectId(bookingId),
          },
        },
      },
      { new: true }
    );
    const userResponse = generateUserResponse(userDetails);

    return res.status(200).json({
      message: 'Invitation saved successfully',
      data: { user: userResponse },
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

// if user click the invitation link and logged in then joined the invitation at that point or later joining from the user invitation list.
export const joinInvitationHandler = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { bookingId } = req.body;
    const user = req?.user;
    const userId = user?.sub;

    // Find booking within the transaction
    const booking = await Booking.findOne({ _id: bookingId }).session(session);

    if (!booking) {
      throw new Error('Error retriving Booking');
    }

    // Check if user can join the booking
    const expired = isDateTimeExpired(booking.date, booking.time);

    if (expired || !booking.can_join) {
      throw new Error('unable to join this booking');
    }

    // Check if booking users count is full
    if (booking.people_joined >= booking.people_count) {
      throw new Error('Maximum people have already joined this booking');
    }

    // Prevent duplicate joins
    const alreadyJoined = booking.users.some(
      (u) => u.user_id.toString() === userId
    );
    if (alreadyJoined) {
      throw new Error('User already joined');
    }

    // Update both Booking and User atomically
    const [updatedBooking, updatedUser] = await Promise.all([
      Booking.findOneAndUpdate(
        {
          _id: bookingId,
          people_joined: { $lt: booking.people_count }, // atomic check
        },
        {
          $addToSet: { users: { user_id: userId } },
          $inc: { people_joined: 1 },
        },
        { new: true, session }
      ),
      User.findOneAndUpdate(
        { _id: userId },
        {
          $addToSet: {
            user_bookings: { booking_reference: bookingId },
          },
          $pull: {
            booking_invitations: {
              booking_reference: { $in: [bookingId] },
            },
          },
        },
        { new: true, session }
      ),
    ]);

    if (!updatedBooking) {
      throw new Error('Unable to join booking');
    }

    // Commit if everything went fine
    await session.commitTransaction();
    session.endSession();

    const userResponse = generateUserResponse(updatedUser);

    return res.status(200).json({
      message: 'User successfully joined the booking',
      data: {
        booking: updatedBooking,
        user: userResponse,
      },
    });
  } catch (error) {
    // Rollback any partial changes
    await session.abortTransaction();
    session.endSession();
    console.error('joinInvitationHandler error:', error);
    return res.status(400).json({ message: error.message });
  }
};

export const getAllInvitationsHandler = async (req, res) => {
  try {
    const { sub } = req.user;
    const user = await User.findById({
      _id: new Types.ObjectId(sub),
    }).select('booking_invitations');
    const bookingIds = user?.booking_invitations.map(
      (item) => item.booking_reference
    );
    const invitationPipeline = invitationPipeline({ bookingIds });
    const invitationResponse = await Booking.aggregate(invitationPipeline);

    const invitations = await Promise.all(
      invitationResponse.map(async (invitation) => {
        const expired = isDateTimeExpired(
          moment(invitation.date).format('YYYY/MM/DD'),
          invitation.time
        );

        if (expired || invitation.status === 'cancelled') {
          invitation.can_join = false;
          await Booking.findByIdAndUpdate(
            { _id: invitation._id },
            { $set: { can_join: false } }
          );
        }
        return invitation;
      })
    );
    return res.status(200).json({
      message: 'all invitations details',
      data: { invitations },
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const getInvitationById = async (req, res) => {
  try {
    const { bookingId } = req.params;

    const pipeline = invitationPipeline({ bookingId });
    const invitationResponse = await Booking.aggregate(pipeline);
    
    if (!invitationResponse || !invitationResponse.length) {
      return res.status(404).json({
        message: 'invitation not found',
        data: null,
      });
    }

    const invitation = invitationResponse[0];
    const expired = isDateTimeExpired(
      moment(invitation.date).format('YYYY/MM/DD'),
      invitation.time
    );

    if (
      (expired || invitation.status === 'cancelled') &&
      invitation.can_join === true
    ) {
      invitation.can_join = false;
      await Booking.findByIdAndUpdate(
        { _id: invitation._id },
        { $set: { can_join: false } }
      );
    }
    return res.status(200).json({
      message: 'invitation details',
      data: { invitationResponse: invitation },
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const getBookingsById = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { sub } = req.user;
    const bookingsPipeline = bookingPipeline({ bookingId });
    const booking = await Booking.aggregate(bookingsPipeline);
    if (!booking.length) {
      return res.status(404).json({
        message: 'booking not found',
        data: [],
      });
    }
    // Verify user is part of this booking
    const isUserInBooking = booking[0].users?.some(
      (user) => user.user_id.toString() === sub
    );
    if (!isUserInBooking) {
      return res.status(403).json({
        message: 'unauthorized to view this booking',
        data: [],
      });
    }
    const expired = isDateTimeExpired(
      moment(booking[0].date).format('YYYY/MM/DD'),
      booking[0].time
    );

    if (expired || booking[0].status === 'cancelled') {
      await Booking.findOneAndUpdate(
        { _id: booking[0]._id },
        { $set: { can_join: false } },
        { new: true }
      );
      booking[0].can_join = false; // also reflect in response
    }
    return res.status(200).json({
      message: 'booking details',
      data: { booking: booking[0] },
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const getAllBookingsByIds = async (req, res) => {
  try {
    const { sub } = req.user;
    const user = await User.findById({
      _id: new Types.ObjectId(sub),
    }).select('user_bookings');
    const bookingIds = user?.user_bookings.map(
      (item) => item.booking_reference
    );
    const bookingsPipeline = bookingPipeline({ bookingIds });
    const bookingsResponse = await Booking.aggregate(bookingsPipeline);
    if (!bookingsResponse.length) {
      return res.status(200).json({
        message: 'all booking details',
        data: [],
      });
    }
    const bookings = await Promise.all(
      bookingsResponse.map(async (booking) => {
        const expired = isDateTimeExpired(
          moment(booking.date).format('YYYY/MM/DD'),
          booking.time
        );

        if (expired || booking.status === 'cancelled') {
          await Booking.findOneAndUpdate(
            { _id: booking._id },
            { $set: { can_join: false } },
            { new: true }
          );
          booking.can_join = false; // also reflect in response
        }

        return booking;
      })
    );
    return res.status(200).json({
      message: 'all booking details',
      data: { bookings },
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const cancelBookingById = async (req, res) => {
  try {
    const { bookingId } = req.body;
    const { sub } = req.user;
    const booking = await Booking.findById({ _id: bookingId });
    if (!booking) {
      throw new Error('Error retriving booking');
    }
    // Verify user is host or part of the booking
    const isHost = booking.host_user_id.toString() === sub;
    const isParticipant = booking.users?.some(
      (user) => user.user_id.toString() === sub
    );
    if (!isHost && !isParticipant) {
      throw new Error('Unauthorized to cancel this booking');
    }
    if (booking.status === 'cancelled') {
      throw new Error('Booking already cancelled');
    }
    const expired = isDateTimeExpired(
      moment(booking.date).format('YYYY/MM/DD'),
      booking.time
    );
    if (expired) {
      throw new Error('Booking expired');
    }
    const {
      restaurant_id: restaurantId,
      date: slotDate,
      time: slotTime,
      people_count,
    } = booking;
    const canCancel = canCancelBooking(slotDate, slotTime);

    if (!canCancel) throw new Error('cancel window exceeded');

    const [updatedBooking, updatedSlot] = await Promise.all([
      Booking.findByIdAndUpdate(
        bookingId,
        { $set: { status: 'cancelled', can_join: false } },
        { new: true }
      ),
      Slot.findOneAndUpdate(
        {
          restaurant_id: restaurantId,
          slot_date: slotDate,
          slot_time: slotTime,
        },
        {
          $inc: { booked_seats_per_slot: -people_count },
        },
        { new: true }
      ),
    ]);

    if (updatedSlot && updatedSlot.booked_seats_per_slot <= 0) {
      await Slot.deleteOne({ _id: updatedSlot._id });
    }

    return res.status(200).json({
      data: {
        message: 'Booking cancelled succesfully',
        booking: updatedBooking,
      },
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const addMenuToBookingHandler = async (req, res) => {
  try {
    const { bookingId, menuItems } = req.body;
    const { sub } = req?.user;
    
    if (!menuItems || !menuItems.length) {
      throw new Error('Menu items are required');
    }
    
    const formattedMenu = menuItems.map((item) => ({
      item_id: new Types.ObjectId(item.menuId),
      item_qty: Number(item.qty),
    }));
    
    const result = await Booking.findOneAndUpdate(
      { _id: bookingId, 'users.user_id': sub },
      {
        $set: {
          'users.$[user].menu': formattedMenu,
        },
      },
      {
        arrayFilters: [{ 'user.user_id': sub }],
        new: true,
      }
    );
    
    if (!result) {
      throw new Error('Booking not found or user not part of this booking');
    }
    
    return res.status(200).json({
      message: 'booking updated',
      data: { result },
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};

export const generateQRcodeHandler = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const qrImage = await generateBookingQr(bookingId);
    return res.status(200).json({
      message: 'QR code to scan',
      qrImage,
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
};
