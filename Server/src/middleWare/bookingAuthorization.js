import Booking from '../model/bookingSchema.js';

/**
 * Middleware to verify user is authorized to access a booking
 * Checks if user is either the host or a participant
 */
export const verifyBookingAccess = async (req, res, next) => {
  try {
    const { bookingId } = req.params || req.body;
    const { sub } = req.user;

    if (!bookingId) {
      return res.status(400).json({ message: 'Booking ID is required' });
    }

    const booking = await Booking.findById(bookingId);
    
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Check if user is host or participant
    const isHost = booking.host_user_id.toString() === sub;
    const isParticipant = booking.users?.some(
      (user) => user.user_id.toString() === sub
    );

    if (!isHost && !isParticipant) {
      return res.status(403).json({ 
        message: 'Unauthorized to access this booking' 
      });
    }

    // Attach booking to request for use in handler
    req.booking = booking;
    next();
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

/**
 * Middleware to verify user is the host of a booking
 * More restrictive than verifyBookingAccess
 */
export const verifyBookingHost = async (req, res, next) => {
  try {
    const { bookingId } = req.params || req.body;
    const { sub } = req.user;

    if (!bookingId) {
      return res.status(400).json({ message: 'Booking ID is required' });
    }

    const booking = await Booking.findById(bookingId);
    
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Check if user is host
    const isHost = booking.host_user_id.toString() === sub;

    if (!isHost) {
      return res.status(403).json({ 
        message: 'Only the booking host can perform this action' 
      });
    }

    // Attach booking to request for use in handler
    req.booking = booking;
    next();
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
