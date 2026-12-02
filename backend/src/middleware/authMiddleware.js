import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Verifies Bearer JWT token and attaches the authenticated user to req.user.
 */
export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401);
    return next(new Error('Not authorized, missing token'));
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      res.status(401);
      return next(new Error('Not authorized, user not found'));
    }
    req.user = user;
    next();
  } catch {
    res.status(401);
    next(new Error('Not authorized, invalid or expired token'));
  }
};
