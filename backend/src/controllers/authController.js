import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  currency: user.currency,
  avatarUrl: user.avatarUrl,
});

export const register = async (req, res, next) => {
  try {
    const { name, email, password, currency } = req.body;
    const normalizedEmail = email.toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      res.status(409);
      throw new Error('An account with this email already exists');
    }

    const user = await User.create({ name, email: normalizedEmail, password, currency });
    res.status(201).json({ token: signToken(user._id), user: formatUser(user) });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      res.status(401);
      throw new Error('Invalid email or password');
    }

    res.status(200).json({ token: signToken(user._id), user: formatUser(user) });
  } catch (err) {
    next(err);
  }
};

export const getMe = (req, res) => {
  res.status(200).json({ user: formatUser(req.user) });
};

export const updateProfile = async (req, res, next) => {
  try {
    const allowedFields = {};
    if (req.body.name !== undefined) allowedFields.name = req.body.name;
    if (req.body.currency !== undefined) allowedFields.currency = req.body.currency;
    if (req.body.avatarUrl !== undefined) allowedFields.avatarUrl = req.body.avatarUrl;

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: allowedFields },
      { new: true, runValidators: true }
    );
    res.status(200).json({ user: formatUser(updated) });
  } catch (err) {
    next(err);
  }
};

const hashResetCode = (code) =>
  crypto.createHash('sha256').update(String(code)).digest('hex');

export const forgotPassword = async (req, res, next) => {
  try {
    const normalizedEmail = req.body.email.toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      res.status(404);
      throw new Error('No account found with this email');
    }

    const code = String(crypto.randomInt(100000, 1000000));
    user.resetCodeHash = hashResetCode(code);
    user.resetCodeExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`Password reset code for ${normalizedEmail}: ${code}`);
    }

    res.status(200).json({
      message: 'Verification code generated. Valid for 15 minutes.',
      ...(process.env.NODE_ENV !== 'production' && { devResetCode: code }),
    });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { email, code, newPassword } = req.body;
    const normalizedEmail = email.toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+resetCodeHash +resetCodeExpires'
    );

    if (
      !user ||
      !user.resetCodeHash ||
      !user.resetCodeExpires ||
      user.resetCodeExpires.getTime() < Date.now() ||
      user.resetCodeHash !== hashResetCode(code)
    ) {
      res.status(400);
      throw new Error('Invalid or expired verification code');
    }

    user.password = newPassword;
    user.resetCodeHash = undefined;
    user.resetCodeExpires = undefined;
    await user.save();

    res.status(200).json({
      message: 'Password reset successful. You can now log in.',
    });
  } catch (err) {
    next(err);
  }
};
