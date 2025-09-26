const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';
const COOKIE_NAME = process.env.COOKIE_NAME || 'ps_session';
const isProd = process.env.NODE_ENV === 'production';

function setCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 дни
  });
}
function clearCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  });
}
const safe = (u) => ({ _id: u._id, name: u.name, email: u.email, role: u.role || 'user' });

router.post('/register', async (req, res) => {
  try {
    let { name, email, password } = req.body || {};
    name = String(name || '').trim();
    email = String(email || '').toLowerCase().trim();
    password = String(password || '');

    if (!name || !email || !password) return res.status(400).json({ error: 'Missing fields' });
    if (password.length < 6) return res.status(400).json({ error: 'Password too short' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });

    const token = jwt.sign({ uid: user._id }, JWT_SECRET, { expiresIn: '7d' });
    setCookie(res, token);
    res.json({ user: safe(user) });
  } catch (e) {
    if (e && e.code === 11000) {
      return res.status(409).json({ error: 'Email already in use' });
    }
    res.status(500).json({ error: 'Failed to register' });
  }
});

router.post('/login', async (req, res) => {
  try {
    let { email, password } = req.body || {};
    email = String(email || '').toLowerCase().trim();
    password = String(password || '');

    if (!email || !password) return res.status(400).json({ error: 'Missing fields' });

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ uid: user._id }, JWT_SECRET, { expiresIn: '7d' });
    setCookie(res, token);
    res.json({ user: safe(user) });
  } catch {
    res.status(500).json({ error: 'Failed to login' });
  }
});

router.get('/me', async (req, res) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return res.status(401).json({ error: 'No session' });
    const { uid } = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(uid);
    if (!user) return res.status(401).json({ error: 'Invalid session' });
    res.json({ user: safe(user) });
  } catch {
    res.status(401).json({ error: 'Invalid session' });
  }
});

router.post('/logout', (_req, res) => {
  clearCookie(res);
  res.json({ ok: true });
});

module.exports = router;
