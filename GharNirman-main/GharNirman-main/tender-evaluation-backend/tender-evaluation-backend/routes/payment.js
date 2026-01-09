import express from 'express';
import stripe from 'stripe';
import Payment from '../models/Payment.js';

const router = express.Router();
const stripeInstance = stripe(process.env.STRIPE_SECRET_KEY || 'your_stripe_secret_key');

// Create payment intent
router.post('/create-intent', async (req, res) => {
  try {
    const { amount, currency = 'usd', metadata } = req.body;
    
    const paymentIntent = await stripeInstance.paymentIntents.create({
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

// Create a new payment record
router.post('/', async (req, res) => {
  try {
    const { homeowner, project, amount, currency = 'usd', invoiceNumber, paymentMethod = 'card', metadata } = req.body;
    
    // Validate required fields
    if (!homeowner || !project || !amount || !invoiceNumber) {
      return res.status(400).json({ 
        error: 'Missing required fields: homeowner, project, amount, and invoiceNumber are required' 
      });
    }
    
    // Check if invoice number already exists
    const existingPayment = await Payment.findOne({ invoiceNumber });
    if (existingPayment) {
      return res.status(400).json({ error: 'Invoice number already exists' });
    }
    
    // Create payment record
    const payment = new Payment({
      homeowner,
      project,
      amount,
      currency,
      invoiceNumber,
      status: 'pending',
      paymentMethod,
      metadata: metadata || {}
    });
    
    await payment.save();
    
    res.status(201).json({
      success: true,
      payment: await Payment.findById(payment._id).populate('project')
    });
  } catch (error) {
    console.error('Error creating payment:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get payments for user
router.get('/', async (req, res) => {
  try {
    // Support both authenticated user and homeowner ID in query
    const homeownerId = req.user?.id || req.query.homeowner;
    
    if (!homeownerId) {
      return res.status(400).json({ error: 'Homeowner ID is required' });
    }
    
    const payments = await Payment.find({ homeowner: homeownerId })
      .populate('project')
      .sort({ createdAt: -1 });
      
    res.json(payments);
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;