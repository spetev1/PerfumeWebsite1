// backend/routes/orders.js
const express = require('express');
const mongoose = require('mongoose');
const Perfume = require('../models/Perfume');

const router = express.Router();

// ── Stripe ───────────────────────────────────────────────
const stripeSecret = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecret ? require('stripe')(stripeSecret) : null;

const EUR_TO_BGN = 1.95583;


async function buildStripeLineItems(clientItems = []) {
  if (!Array.isArray(clientItems) || clientItems.length === 0) {
    throw new Error('No items');
  }

  const toId = (it) => {
    const v = it?.productId ?? it?.id;
    return v ? String(v) : null;
  };
  const OID = /^[0-9a-fA-F]{24}$/;

  const ids = clientItems
    .map(toId)
    .filter((id) => id && OID.test(id))
    .map((id) => new mongoose.Types.ObjectId(id));

  if (ids.length === 0) {
    throw new Error('No valid product IDs');
  }

  const products = await Perfume.find({ _id: { $in: ids } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const line_items = clientItems.map((ci) => {
    const key = toId(ci);
    const p = byId.get(String(key));
    if (!p) throw new Error('Product not found: ' + key);

    const qty = Math.max(1, parseInt(ci.qty || 1, 10));
    const title = `${p.brand ? p.brand + ' • ' : ''}${p?.name?.en || p?.name || 'Perfume'}`;
    const priceEur = Number(p.price ?? p.price_eur ?? 0);
    const unit_amount = Math.round(priceEur * 100);

    return {
      quantity: qty,
      price_data: {
        currency: 'eur',
        unit_amount,
        product_data: {
          name: title,
          metadata: { productId: String(p._id), brand: p.brand || '' },
        },
      },
    };
  });

  const subtotalEUR = line_items.reduce(
    (s, it) => s + (it.price_data.unit_amount / 100) * it.quantity,
    0
  );
  const subtotalBGN = Math.round(subtotalEUR * EUR_TO_BGN * 100) / 100;

  return { line_items, subtotalEUR, subtotalBGN };
}

/**
 * POST /api/orders/checkout
 * body: { items:[{productId|id, qty}], paymentMethod:'card'|'cod', ... }
 */
router.post('/checkout', async (req, res) => {
  try {
    const { items: clientItems = [], paymentMethod = 'card' } = req.body || {};

    if (paymentMethod === 'cod') {
    
      return res.json({ ok: true, method: 'cod' });
    }

    if (!stripe) {
      return res.status(400).json({ error: 'Stripe is not configured (missing STRIPE_SECRET_KEY)' });
    }

    const { line_items } = await buildStripeLineItems(clientItems);

    const site =
      (process.env.SITE_URL && process.env.SITE_URL.trim()) ||
      req.get('origin') ||
      `${req.protocol}://${req.get('host')}`;

    const base = site.replace(/\/+$/, '');
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items,
      success_url: `${base}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/cart`,
      billing_address_collection: 'auto',
    });

    return res.json({ url: session.url });
  } catch (e) {
    console.error('POST /api/orders/checkout error:', e);
    res.status(400).json({ error: e.message || 'Checkout failed' });
  }
});

/**
 * GET /api/orders/confirm/stripe?session_id=cs_...
 * Връща винаги 200 с { ok: true/false, ... }, за да не удря UI-то в catch().
 */
router.get('/confirm/stripe', async (req, res) => {
  try {
    if (!stripe) {
      return res.json({ ok: false, error: 'Stripe not configured' });
    }
    const sessionId = String(req.query.session_id || '').trim();
    if (!sessionId) return res.json({ ok: false, error: 'Missing session_id' });

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['payment_intent'],
    });

    const paidStatuses = new Set(['paid', 'no_payment_required']);
    const paid =
      paidStatuses.has(session.payment_status) ||
      session.payment_intent?.status === 'succeeded' ||
      session.status === 'complete';

    return res.json({
      ok: !!paid,
      id: session.id,
      payment_status: session.payment_status,
      pi_status: session.payment_intent?.status || null,
      amount_total: (session.amount_total ?? 0) / 100,
      currency: session.currency,
      customer_email: session.customer_details?.email || session.customer_email || null,
    });
  } catch (e) {
    console.error('GET /api/orders/confirm/stripe error:', e);
    res.json({ ok: false, error: e.message || 'Confirm failed' });
  }
});

module.exports = router;
