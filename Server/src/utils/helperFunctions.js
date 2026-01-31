import twilio from 'twilio';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import moment from 'moment';
import QRCode from 'qrcode';
dotenv.config();

const {
  TWILIO_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_VERIFY_SERVICE_SID,
  JWT_SECRET_ACCESS_KEY,
  JWT_SECRET_REFRESH_KEY,
} = process.env;
const twilioClient = twilio(TWILIO_SID, TWILIO_AUTH_TOKEN);

export const twilioSendOtp = async (countrycode, phonenumber) => {
  try {
    return await twilioClient.verify.v2
      .services(TWILIO_VERIFY_SERVICE_SID)
      .verifications.create({
        to: `${countrycode}${phonenumber}`,
        channel: 'sms',
      });
  } catch (error) {
    throw error;
  }
};

export const twilioVerifyOtp = async (countrycode, phonenumber, otp) => {
  try {
    return await twilioClient.verify.v2
      .services(TWILIO_VERIFY_SERVICE_SID)
      .verificationChecks.create({
        to: `${countrycode}${phonenumber}`,
        code: otp,
      });
  } catch (error) {
    throw error;
  }
};

export const generateJWTtokens = (user, generateRefreshToken = false) => {
  const { country_code, is_verified, _id } = user;
  const payload = {
    countryCode: country_code,
    isVerified: is_verified,
    sub: _id,
  };
  const accessToken = jwt.sign(payload, JWT_SECRET_ACCESS_KEY, {
    expiresIn: '1H',
  });
  let refreshToken = '';
  if (generateRefreshToken) {
    refreshToken = jwt.sign(payload, JWT_SECRET_REFRESH_KEY, {
      expiresIn: '15d',
    });
  }
  return { accessToken, refreshToken };
};

export const generateUserResponse = (user) => {
  const {
    _id,
    name,
    phone_number,
    is_verified,
    country_code,
    user_bookings,
    booking_invitations,
  } = user;
  return {
    id: _id,
    fullName: name,
    phoneNumber: phone_number,
    countryCode: country_code,
    isVerified: is_verified,
    userBookings: user_bookings,
    invitations: booking_invitations,
  };
};

export const verifyToken = (token, publicKey) => {
  try {
    const decoded = jwt.verify(token, publicKey);
    return { valid: true, expired: false, decoded };
  } catch (err) {
    return {
      valid: false,
      expired: err.name === 'TokenExpiredError',
      decoded: null,
    };
  }
};

/**
 * @param {string} date - Date in 'YYYY/MM/DD' format.
 * @param {string} time - Time in 'HH:mm' (24-hour) format.
 * @returns {boolean} - true if expired, false if still upcoming.
 */
export const isDateTimeExpired = (date, time) => {
  const givenDateTime = moment(`${date} ${time}`, 'YYYY/MM/DD HH:mm');
  const now = moment();
  return givenDateTime.isBefore(now);
};

/**
 * @param {string} date - Date in 'YYYY/MM/DD' format.
 * @param {string} time - Time in 'HH:mm' (24-hour) format.
 * @returns {boolean} - true if time gap is above 1 hour, false if can't cancel.
 */
export const canCancelBooking = (bookingDate, bookingTime) => {
  const bookingDateTime = moment(
    `${bookingDate} ${bookingTime}`,
    'YYYY/MM/DD HH:mm'
  );
  const now = moment();
  const diffInMinutes = bookingDateTime.diff(now, 'minutes');
  return diffInMinutes > 15;
};

export const generateBookingQr = async (bookingId) => {
  try {
    const qrData = `https://google.com`; // need to change later

    // Generate base64 QR
    return await QRCode.toDataURL(qrData, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      margin: 2,
      width: 300,
    });
  } catch (error) {
    throw new Error('QR generation error:', error);
  }
};
