export const PATH_NAMES = [
  'name',
  'address.address_line_2',
  'address.city',
  'cuisine',
];
export const MAX_AGE_HOUR = 60 * 60 * 1000;
export const MAX_AGE_DAY = 15 * 24 * 60 * 60 * 1000;
export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'Strict',
};
export const TIME_TO_HOLD_SLOT = 10 * 60 * 1000;
