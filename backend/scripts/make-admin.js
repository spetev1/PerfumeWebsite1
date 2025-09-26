const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const User = require('../models/User');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const email = process.argv[2];
  if (!email) throw new Error('Usage: node scripts/make-admin.js user@example.com');
  const u = await User.findOneAndUpdate({ email: email.toLowerCase() }, { role: 'admin' }, { new: true });
  if (!u) throw new Error('User not found');
  console.log('Promoted to admin:', u.email, u.role);
  await mongoose.disconnect();
})().catch(e => { console.error(e.message); process.exit(1); });
