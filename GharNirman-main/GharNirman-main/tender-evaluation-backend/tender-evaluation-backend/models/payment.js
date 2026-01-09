import mongoose from 'mongoose';

const PaymentSchema = new mongoose.Schema({
  homeowner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tender', // Changed from 'Project' to 'Tender' to match your schema
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'usd'
  },
  invoiceNumber: {
    type: String,
    required: true,
    unique: true
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  paymentMethod: {
    type: String,
    enum: ['card', 'bank_transfer', 'other'],
    required: true
  },
  stripePaymentId: String,
  receiptUrl: String,
  paidAt: Date,
  metadata: Object
}, { timestamps: true });

const Payment = mongoose.model('Payment', PaymentSchema);

export default Payment;