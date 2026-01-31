import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

const { JWT_SECRET_ACCESS_KEY } = process.env;

export const userAuthentication = (req, res, next) => {
  const { accessToken } = req?.cookies;
  if (!accessToken) {
    return res
      .status(401)
      .json({ message: 'Authentication failed! no token provided' });
  }
  jwt.verify(accessToken, JWT_SECRET_ACCESS_KEY, (err, user) => {
    if (err) {
      return res.status(403).send({ message: err.message });
    }
    req.user = user;
    next();
  });
};
