const jwt = require('jsonwebtoken');
const User = require('../models/User');

const COOKIE_NAME = process.env.COOKIE_NAME || 'ps_session';
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';

async function authOptional(req, _res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return next();
    const { uid } = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(uid).lean();
    if (user) req.user = { _id: user._id, name: user.name, email: user.email, role: user.role || 'user' };
  } catch {}
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Auth required' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
}

module.exports = { authOptional, requireAuth, requireAdmin };
