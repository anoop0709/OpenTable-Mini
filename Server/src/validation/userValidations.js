import Joi from 'joi';

export const phoneNumberValidation = Joi.object({
  countryCode: Joi.string().valid('+44').required().messages({
    'any.only': 'Country code must be +44',
    'string.empty': 'Country code is required',
  }),
  phoneNumber: Joi.string()
    .pattern(/^[6-9]\d{9}$/)
    .required()
    .messages({
      'string.pattern.base':
        'Phone number must be 10 digits',
      'string.empty': 'Phone number is required',
    }),
});

export const bookingValidation = Joi.object({
  date: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .required()
    .custom((value, helpers) => {
      if (!moment(value, 'YYYY-MM-DD', true).isValid()) {
        return helpers.error('any.invalid');
      }
      if (moment(value).isBefore(moment().startOf('day'))) {
        return helpers.error('date.past');
      }
      return value;
    }, 'Date validation')
    .messages({
      'string.pattern.base': `"date" must be in YYYY-MM-DD format`,
      'date.past': `"date" cannot be in the past`,
      'any.invalid': `must be a valid date`,
    }),
  time: Joi.string()
    .pattern(/^\d{2}:\d{2}$/)
    .required()
    .custom((value, helpers) => {
      if (!moment(value, 'HH:mm', true).isValid()) {
        return helpers.error('any.invalid');
      }
      return value;
    }, 'Time validation')
    .messages({
      'string.pattern.base': `"time" must be in HH:mm format`,
      'any.invalid': `"time" must be a valid time`,
    }),
  peopleCount: Joi.number().integer().min(1).max(60).required(),
  maxSeatsPerSlot: Joi.number().integer().min(1).max(60).required(),
});
