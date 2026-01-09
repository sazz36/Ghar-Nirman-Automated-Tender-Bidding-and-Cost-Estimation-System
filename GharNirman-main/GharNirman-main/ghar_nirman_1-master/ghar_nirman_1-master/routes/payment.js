const express = require('express');
const router = express.Router();
const stripe = require('stripe')('your_stripe_secret_key');
const Payment = require('../models/Payment');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Setup upload dir for payment receipts
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const receiptStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => cb(null, `receipt-${Date.now()}${path.extname(file.originalname)}`)
});
const receiptUpload = multer({ storage: receiptStorage, limits: { fileSize: 10 * 1024 * 1024 } });

// Create payment intent
router.post('/create-intent', async (req, res) => {
  try {
    const { amount, currency = 'usd', metadata } = req.body;
    
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency,
      metadata
    });

    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    console.error('Error creating payment intent:', error);
    res.status(500).json({ error: error.message });
  }
});

// Confirm payment
router.post('/confirm', async (req, res) => {
  try {
    const { paymentId, stripePaymentId, status } = req.body;
    
    // Update payment in database
    const payment = await Payment.findByIdAndUpdate(paymentId, {
      status,
      stripePaymentId,
      paidAt: new Date()
    }, { new: true });
    
    // Generate receipt URL
    const receiptUrl = `https://dashboard.stripe.com/payments/${stripePaymentId}`;
    
    res.json({ success: true, payment, receiptUrl });
  } catch (error) {
    console.error('Error confirming payment:', error);
    res.status(500).json({ error: error.message });
  }
});

  // Update payment metadata or status
  router.put('/:id', async (req, res) => {
    try {
      const updateData = req.body;
      const payment = await Payment.findByIdAndUpdate(req.params.id, updateData, { new: true });
      if (!payment) return res.status(404).json({ error: 'Payment not found' });
      res.json({ success: true, payment });
    } catch (error) {
      console.error('Error updating payment:', error);
      res.status(500).json({ error: error.message });
    }
  });
// Get payments for user
router.get('/', async (req, res) => {
  try {
    const payments = await Payment.find({ homeowner: req.user.id })
      .populate('project')
      .sort({ createdAt: -1 });
      
    res.json(payments);
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ error: error.message });
  }
});

// Upload payment receipt (bank transfer proof)
router.post('/:id/receipt', receiptUpload.single('receipt'), async (req, res) => {
  try {
    const paymentId = req.params.id;
    const payment = await Payment.findById(paymentId);
    if (!payment) return res.status(404).json({ error: 'Payment not found' });

    if (!req.file) return res.status(400).json({ error: 'No receipt uploaded' });

    // Store a web-accessible URL relative to /uploads
    payment.receiptUrl = `/uploads/${req.file.filename}`;
    // Update status to pending (admin will confirm later) if not already completed
    payment.status = payment.status === 'completed' ? payment.status : 'pending';
    await payment.save();

    res.json({ success: true, payment });
  } catch (error) {
    console.error('Error uploading receipt:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;