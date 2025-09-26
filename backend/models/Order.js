const mongoose = require('mongoose');
const { Schema } = mongoose;

const MoneySchema = new Schema({
  subtotalEUR: { type: Number, required: true },
  subtotalBGN: { type: Number, required: true },
  currency: { type: String, default: 'EUR' },
}, { _id: false });

const OrderItemSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: 'Perfume', required: true },
  qty: { type: Number, required: true, min: 1 },
  brand: String,
  name: { en: String, bg: String },
  priceEUR: { type: Number, required: true },
  imageUrl: String,
}, { _id: false });

const ShippingSchema = new Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  city: String,
  zip: String,
  note: String,
}, { _id: false });

const PaymentSchema = new Schema({
  method: { type: String, enum: ['cod', 'card'], required: true },
  status: { type: String, enum: ['pending', 'awaiting_payment', 'paid', 'failed'], default: 'pending' },
  provider: { type: String, enum: [null, 'stripe'], default: null },
  sessionId: String,
}, { _id: false });

const OrderSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  guestEmail: String,
  items: { type: [OrderItemSchema], required: true },
  amount: { type: MoneySchema, required: true },
  shipping: { type: ShippingSchema, required: true },
  payment: { type: PaymentSchema, required: true },
  status: { type: String, enum: ['new', 'paid', 'shipped', 'delivered', 'canceled'], default: 'new' },
}, { timestamps: true });

module.exports = mongoose.model('Order', OrderSchema);
