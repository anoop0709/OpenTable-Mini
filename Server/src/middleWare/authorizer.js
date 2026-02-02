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
  jwt.verify(accessToken, JWT_SECRET_ACCESS_KEY, (err, decoded) => {
    if (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ message: 'Token expired, please refresh' });
      }
      return res.status(403).json({ message: 'Invalid token' });
    }
    // Convert ObjectId to string for consistency
    req.user = {
      ...decoded,
      sub: decoded.sub.toString()
    };
    next();
  });
};
