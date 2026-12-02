import test from 'node:test';
import assert from 'node:assert/strict';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  transactionSchema,
  budgetSchema,
} from '../src/validators/schemas.js';
import { errorHandler, notFound } from '../src/middleware/errorMiddleware.js';
import { validate } from '../src/middleware/validateMiddleware.js';

test('registerSchema accepts valid INR registration payload', () => {
  const result = registerSchema.safeParse({
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    password: 'password123',
  });
  assert.equal(result.success, true);
});

test('registerSchema rejects short password and invalid email', () => {
  const result = registerSchema.safeParse({
    name: 'A',
    email: 'not-an-email',
    password: '123',
  });
  assert.equal(result.success, false);
});

test('loginSchema requires non-empty password and valid email', () => {
  assert.equal(loginSchema.safeParse({ email: 'a@b.com', password: 'secret' }).success, true);
  assert.equal(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success, false);
});

test('forgotPasswordSchema and resetPasswordSchema validate reset flow payloads', () => {
  assert.equal(forgotPasswordSchema.safeParse({ email: 'a@b.com' }).success, true);
  assert.equal(forgotPasswordSchema.safeParse({ email: 'bad-email' }).success, false);
  assert.equal(
    resetPasswordSchema.safeParse({
      email: 'a@b.com',
      code: '123456',
      newPassword: 'newpassword123',
    }).success,
    true
  );
  assert.equal(
    resetPasswordSchema.safeParse({
      email: 'a@b.com',
      code: '123',
      newPassword: 'newpassword123',
    }).success,
    false
  );
});

test('transactionSchema coerces amount and date and defaults paymentMethod to UPI', () => {
  const result = transactionSchema.safeParse({
    amount: '450.50',
    type: 'expense',
    category: 'Food & Dining',
    date: '2026-11-28',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.amount, 450.5);
  assert.equal(result.data.paymentMethod, 'UPI');
  assert.ok(result.data.date instanceof Date);
});

test('transactionSchema rejects non-positive amounts', () => {
  const result = transactionSchema.safeParse({
    amount: 0,
    type: 'expense',
    category: 'Groceries',
    date: '2026-11-28',
  });
  assert.equal(result.success, false);
});

test('transactionSchema validates transfers with distinct source and destination accounts', () => {
  const valid = transactionSchema.safeParse({
    amount: 1200,
    type: 'transfer',
    category: 'Transfer',
    paymentMethod: 'Bank Transfer',
    targetPaymentMethod: 'Savings',
    date: '2026-12-01',
    bookmarked: true,
  });
  assert.equal(valid.success, true);

  const sameAccount = transactionSchema.safeParse({
    amount: 1200,
    type: 'transfer',
    category: 'Transfer',
    paymentMethod: 'UPI',
    targetPaymentMethod: 'UPI',
    date: '2026-12-01',
  });
  assert.equal(sameAccount.success, false);
});

test('budgetSchema enforces YYYY-MM month format and positive limit', () => {
  assert.equal(
    budgetSchema.safeParse({ category: 'Groceries', limit: 5000, month: '2026-11' }).success,
    true
  );
  assert.equal(
    budgetSchema.safeParse({ category: 'Groceries', limit: 5000, month: '11-2026' }).success,
    false
  );
});

test('validate middleware returns 400 with field errors on invalid body', () => {
  const middleware = validate(budgetSchema);
  let statusCode = 200;
  let body = null;
  const req = { body: { category: '', limit: -10, month: 'invalid' } };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };
  let nextCalled = false;
  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 400);
  assert.equal(body.message, 'Validation failed');
  assert.ok(body.errors.month);
});

test('errorHandler maps CastError to 400 and notFound sets 404', () => {
  const notFoundRes = { statusCode: 200, status(c) { this.statusCode = c; } };
  let forwardedErr = null;
  notFound({ originalUrl: '/api/missing' }, notFoundRes, (err) => {
    forwardedErr = err;
  });
  assert.equal(notFoundRes.statusCode, 404);
  assert.match(forwardedErr.message, /Route not found/);

  let errStatus = 200;
  let errJson = null;
  errorHandler(
    { name: 'CastError', path: '_id', message: 'Cast error' },
    {},
    {
      statusCode: 200,
      status(c) { errStatus = c; return this; },
      json(p) { errJson = p; return this; },
    },
    () => {}
  );
  assert.equal(errStatus, 400);
  assert.equal(errJson.message, 'Invalid identifier for _id');
});
