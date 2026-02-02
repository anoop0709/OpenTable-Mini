import express from 'express';
import {
  addMenuToBookingHandler,
  cancelActiveSlotHolded,
  cancelBookingById,
  confirmBookingHandler,
  getAllBookingsByIds,
  getAllInvitationsHandler,
  getBookingsById,
  getUserHandler,
  holdSlotHandler,
  joinInvitationHandler,
  refreshUser,
  saveToInvitationHandler,
  sendOtp,
  getSlotHoldByUser,
  userLogin,
  userLogout,
  generateQRcodeHandler,
  getInvitationById,
} from '../controller/usersHelperFunctions.js';
import { userAuthentication } from '../middleWare/authorizer.js';
import { otpRateLimiter, loginRateLimiter } from '../middleWare/rateLimiter.js';
import { menuByRestaurantIdHandler } from '../controller/restaurantsHelperFunctions.js';

const router = express.Router();

// user authentication and login
router.post('/send-otp', otpRateLimiter, sendOtp);
router.post('/login', loginRateLimiter, userLogin);
router.get('/logout', userLogout);
router.get('/refresh', refreshUser);
router.get('/me', userAuthentication, getUserHandler);

// slot handling and booking confirmation
router.get('/slot-hold/:slotHoldId', userAuthentication, getSlotHoldByUser);
router.post('/slot-hold', userAuthentication, holdSlotHandler);
router.post('/confirm-booking', userAuthentication, confirmBookingHandler);
router.post('/cancel-slot-hold', userAuthentication, cancelActiveSlotHolded);

// booking invitation handling
router.post('/save-to-invitation', userAuthentication, saveToInvitationHandler);
router.post('/join-to-invitation', userAuthentication, joinInvitationHandler);
router.get('/user-invitations', userAuthentication, getAllInvitationsHandler);
router.get(
  '/user-invitations/:bookingId',
  userAuthentication,
  getInvitationById
);

// view menu and select menu by restaurant for bookings
router.get(
  '/select-menu/:restaurantId',
  userAuthentication,
  menuByRestaurantIdHandler
);
router.post(
  '/add-menu-to-booking',
  userAuthentication,
  addMenuToBookingHandler
);

// get bookings and cancel bookings by user
router.get('/user-bookings/:bookingId', userAuthentication, getBookingsById);
router.get('/user-bookings', userAuthentication, getAllBookingsByIds);
router.post('/cancel-booking', userAuthentication, cancelBookingById);
router.get(
  '/generate-qrcode/:bookingId',
  userAuthentication,
  generateQRcodeHandler
);

export default router;
