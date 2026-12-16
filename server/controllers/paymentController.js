const Razorpay = require('razorpay');
const crypto = require('crypto');
const Settings = require('../models/Settings');
const Transaction = require('../models/Transaction');
const Application = require('../models/Application');
const { loadSettingsDocument } = require('../utils/settingsDocument');
const { calculateCouponDiscount } = require('../utils/couponUtils');
const { buildReceiptPdfBuffer, sendPaymentReceiptEmail } = require('../utils/paymentReceipt');

const appendApplicationNote = (application, message) => {
  const line = String(message || '').trim();
  if (!line) return;
  const current = String(application.notes || '').trim();
  if (current.includes(line)) return;
  application.notes = current ? `${current}\n${line}` : line;
};

const getRazorpayCredentials = async () => {
  const settings = await Settings.findOne({ singleton: 'global' });
  const keyId =
    String(settings?.razorpayKeyId || '').trim() ||
    String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret =
    String(settings?.razorpayKeySecret || '').trim() ||
    String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  return { keyId, keySecret };
};

const getRazorpayInstance = async () => {
  const { keyId, keySecret } = await getRazorpayCredentials();
  if (!keyId || !keySecret) {
    throw new Error("Razorpay keys are not configured in settings");
  }
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret
  });
};

const markApplicationPaidAndFinalize = async ({
  application,
  razorpayOrderId = '',
  razorpayPaymentId = '',
  amountRupees = 0,
  user,
}) => {
  const normalizedPaymentId = String(razorpayPaymentId || '').trim();
  const normalizedOrderId = String(razorpayOrderId || '').trim();

  if (normalizedPaymentId) {
    const existingByPayment = await Transaction.findOne({
      razorpayPaymentId: normalizedPaymentId,
      status: 'success',
    });
    if (existingByPayment) {
      if (application.paymentStatus !== 'completed') {
        application.paymentStatus = 'completed';
        application.transactionId = normalizedPaymentId;
        if (!application.paymentMethod) application.paymentMethod = 'Razorpay';
        await application.save();
      }
      return { alreadyVerified: true, transaction: existingByPayment };
    }
  }

  const authoritativeAmount = Number(application.fee || amountRupees || 0);
  let transaction = null;
  if (normalizedOrderId) {
    transaction = await Transaction.findOne({
      application: application._id,
      razorpayOrderId: normalizedOrderId,
      status: { $in: ['pending', 'failed', 'cancelled'] },
    }).sort({ createdAt: -1 });
  }

  if (transaction) {
    transaction.razorpayPaymentId = normalizedPaymentId;
    transaction.paymentId = normalizedPaymentId;
    transaction.amount = authoritativeAmount;
    transaction.status = 'success';
    transaction.notes = 'Payment verified';
    await transaction.save();
  } else {
    transaction = await Transaction.create({
      user: application.user,
      application: application._id,
      razorpayOrderId: normalizedOrderId,
      razorpayPaymentId: normalizedPaymentId,
      paymentId: normalizedPaymentId,
      amount: authoritativeAmount,
      status: 'success',
    });
  }

  application.transactionId = normalizedPaymentId;
  application.paymentMethod = 'Razorpay';
  const wasAlreadyPaid = application.paymentStatus === 'completed';
  application.paymentStatus = 'completed';
  const paidNow = new Date();
  if (!wasAlreadyPaid) {
    application.appliedAt = paidNow;
  }

  const settings = await Settings.findOne({}) || {};
  const incoming = Array.isArray(application.requiredDocuments) && application.requiredDocuments.length
    ? application.requiredDocuments
    : ['passport'];
  const normalized = incoming.map((key) => String(key || '').trim()).filter(Boolean);
  const unique = Array.from(new Set(normalized));
  const optionalKeys = settings.enableFileUpload === false
    ? []
    : unique.filter((key) => key !== 'passport');
  const requiredDocs = ['passport', ...optionalKeys];

  const travellers = Array.isArray(application.travellerDocuments) ? application.travellerDocuments : [];
  const travellerCount = Math.max(1, application.travellerCount || 1);

  let allUploaded = true;
  for (let tNo = 1; tNo <= travellerCount; tNo += 1) {
    const tr = travellers.find((entry) => Number(entry?.travelerNo) === tNo);
    if (!tr) {
      allUploaded = false;
      continue;
    }
    let travelerDocsUploaded = true;
    const docs = tr.documents || {};
    for (const key of requiredDocs) {
      const val = typeof docs.get === 'function' ? docs.get(key) : docs[key];
      if (!val || typeof val !== 'string' || !val.trim()) {
        travelerDocsUploaded = false;
        allUploaded = false;
        break;
      }
    }
    if (travelerDocsUploaded) {
      if (!tr.status || tr.status === 'pending' || tr.status === 'doc_pending') {
        tr.status = 'review';
      }
    }
  }
  application.markModified('travellerDocuments');

  if (allUploaded && application.status !== 'approved' && application.status !== 'rejected' && application.status !== 'cancelled') {
    application.status = 'review';
  } else if (application.status !== 'review') {
    application.status = 'pending';
  }

  if (normalizedOrderId) {
    appendApplicationNote(application, `Razorpay order: ${normalizedOrderId}`);
  }
  appendApplicationNote(application, `Payment completed on ${paidNow.toISOString()}`);
  await application.save();
  if (!wasAlreadyPaid) {
    await Application.collection.updateOne(
      { _id: application._id },
      { $set: { createdAt: paidNow, appliedAt: paidNow } }
    );
    application.createdAt = paidNow;
  }

  if (user) {
    sendPaymentReceiptEmail({
      application,
      transaction,
      user,
    }).catch((mailErr) => {
      console.error('Failed to send payment receipt email:', mailErr?.message || mailErr);
    });
  }

  return { alreadyVerified: false, transaction };
};

const reconcilePendingOrdersForApplication = async ({ application, instance, user }) => {
  if (!application || !instance) return { reconciled: false };
  const recentOrderTxs = await Transaction.find({
    application: application._id,
    razorpayOrderId: { $exists: true, $ne: '' },
    status: { $in: ['pending', 'failed', 'cancelled'] },
  })
    .sort({ createdAt: -1 })
    .limit(5);

  const uniqueOrderIds = Array.from(
    new Set(recentOrderTxs.map((tx) => String(tx.razorpayOrderId || '').trim()).filter(Boolean))
  );

  for (const orderId of uniqueOrderIds) {
    try {
      const orderPayments = await instance.orders.fetchPayments(orderId);
      const items = Array.isArray(orderPayments?.items) ? orderPayments.items : [];
      const captured = items.find((p) => p?.status === 'captured');
      if (captured?.id) {
        const result = await markApplicationPaidAndFinalize({
          application,
          razorpayOrderId: orderId,
          razorpayPaymentId: captured.id,
          amountRupees: Number(captured.amount || 0) / 100,
          user,
        });
        return { reconciled: true, transaction: result.transaction };
      }
    } catch (err) {
      console.warn(`Order reconciliation check skipped for ${orderId}:`, err?.message || err);
    }
  }
  return { reconciled: false };
};

/**
 * @route   POST /api/payments/create-order
 * @desc    Create Razorpay Order
 * @access  Private
 */
const createOrder = async (req, res) => {
  try {
    const { amount, applicationId, couponCode } = req.body;
    
    console.log("--- Payment Debug Start ---");
    console.log("1. Raw Amount from Frontend:", amount);

    const application = await Application.findById(applicationId);
    if (!application) return res.status(404).json({ success: false, message: 'Application not found' });
    if (String(application.user) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Not allowed for this application' });
    }

    const existingSuccessTx = await Transaction.findOne({
      application: applicationId,
      status: 'success',
    }).sort({ createdAt: -1 });

    if (application.paymentStatus === 'completed' || existingSuccessTx) {
      if (application.paymentStatus !== 'completed' && existingSuccessTx) {
        application.paymentStatus = 'completed';
        if (existingSuccessTx.razorpayPaymentId) {
          application.transactionId = existingSuccessTx.razorpayPaymentId;
        }
        await application.save();
      }
      return res.status(409).json({
        success: false,
        alreadyPaid: true,
        message: 'This application is already paid.',
        transaction: existingSuccessTx || null,
      });
    }

    const instance = await getRazorpayInstance();

    const reconciled = await reconcilePendingOrdersForApplication({
      application,
      instance,
      user: req.user,
    });
    if (reconciled.reconciled) {
      return res.status(409).json({
        success: false,
        alreadyPaid: true,
        reconciled: true,
        message: 'Your previous payment was already captured. Refreshing application status.',
        transaction: reconciled.transaction || null,
      });
    }

    // 🛠️ Secure Logic: Completely ignore any amount sent from the frontend.
    // Fetch the exact total fee (government fee + service fee + GST + forex markup) saved securely by the backend during checkout draft creation.
    const baseFee = Number(application.originalFee) > 0
      ? Number(application.originalFee)
      : Number(application.fee);

    if (!baseFee || baseFee <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid application fee. Please recreate your checkout draft.' });
    }

    let finalRupees = baseFee;
    const trimmedCoupon = String(couponCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (trimmedCoupon) {
      const settings = await loadSettingsDocument();
      const result = calculateCouponDiscount({
        config: settings?.paymentSummaryPageConfig,
        code: trimmedCoupon,
        totalAmount: baseFee,
        serviceFee: Number(application.serviceFee || 0),
        taxes: Number(application.taxes || 0),
      });
      if (!result.valid) {
        return res.status(400).json({ success: false, message: result.message });
      }
      application.originalFee = baseFee;
      application.couponCode = result.coupon.code;
      application.discountAmount = result.discountAmount;
      application.fee = result.finalAmount;
      finalRupees = result.finalAmount;
    } else if (Number(application.originalFee) > 0) {
      application.fee = baseFee;
      application.couponCode = '';
      application.discountAmount = 0;
    }

    const options = {
      amount: Math.round(finalRupees * 100), // Convert to Paise
      currency: "INR",
      receipt: `receipt_order_${applicationId}`
    };

    console.log("3. Final Amount in Paise (Sent to Razorpay):", options.amount);
    console.log("--- Payment Debug End ---");

    // Safety Check: Agar amount 5 Lakh (50,00,000 paise) se upar hai toh block karo
    if (options.amount > 50000000) {
      return res.status(400).json({ success: false, message: 'Amount too high for test mode' });
    }

    appendApplicationNote(application, `Payment order created on ${new Date().toISOString()}`);
    await application.save();

    const order = await instance.orders.create(options);
    await Transaction.create({
      user: req.user.id,
      application: applicationId,
      razorpayOrderId: order.id,
      amount: finalRupees,
      status: 'pending',
      notes: 'Razorpay order created',
    });
    res.json({ success: true, order });

  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route   POST /api/payments/verify
 * @desc    Verify Razorpay payment signature
 * @access  Private
 */
const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, applicationId, amount } = req.body;

    if (!applicationId) {
      return res.status(400).json({ success: false, message: 'applicationId is required' });
    }

    const application = await Application.findById(applicationId);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (String(application.user) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Not allowed for this application' });
    }

    const { keySecret } = await getRazorpayCredentials();
    if (!keySecret) {
      return res.status(500).json({ success: false, message: 'Razorpay secret key not found' });
    }

    const shasum = crypto.createHmac("sha256", keySecret);
    shasum.update(`${razorpay_order_id}|${razorpay_payment_id}`);
    const digest = shasum.digest("hex");

    if (digest !== razorpay_signature) {
      return res.status(400).json({ success: false, message: "Transaction not legit!" });
    }

    // Idempotency: same payment verified again
    const existingByPayment = await Transaction.findOne({
      razorpayPaymentId: razorpay_payment_id,
      status: 'success',
    });
    if (existingByPayment) {
      return res.json({
        success: true,
        alreadyVerified: true,
        message: "Payment already verified",
        transaction: existingByPayment,
      });
    }

    // Duplicate-payment guard: application already paid with a different payment ID
    const existingSuccessForApp = await Transaction.findOne({
      application: applicationId,
      status: 'success',
    }).sort({ createdAt: -1 });

    if (
      application.paymentStatus === 'completed' ||
      (existingSuccessForApp && existingSuccessForApp.razorpayPaymentId !== razorpay_payment_id)
    ) {
      let refundSucceeded = false;
      let refundId = '';
      try {
        const instance = await getRazorpayInstance();
        const refund = await instance.payments.refund(razorpay_payment_id, {
          notes: {
            reason: 'Duplicate payment for already paid application',
            applicationId: String(applicationId),
          },
        });
        refundSucceeded = true;
        refundId = refund?.id || '';
      } catch (refundErr) {
        console.error('Auto-refund for duplicate payment failed:', refundErr?.message || refundErr);
      }

      const duplicateTx = await Transaction.create({
        user: req.user.id,
        application: applicationId,
        razorpayOrderId: razorpay_order_id || '',
        razorpayPaymentId: razorpay_payment_id || '',
        paymentId: razorpay_payment_id || '',
        amount: Number(application.fee || amount || 0),
        status: refundSucceeded ? 'refunded' : 'refund_pending',
        refundId,
        notes: refundSucceeded
          ? `Duplicate payment auto-refunded (${refundId})`
          : 'Duplicate payment detected — automatic refund pending',
      });

      appendApplicationNote(
        application,
        `Duplicate payment ${razorpay_payment_id} detected on ${new Date().toISOString()} (${refundSucceeded ? `Auto-refunded: ${refundId}` : 'Refund pending'})`
      );
      await application.save();

      return res.status(409).json({
        success: false,
        duplicatePayment: true,
        refunded: refundSucceeded,
        refundId,
        transaction: duplicateTx,
        message: refundSucceeded
          ? 'This application was already paid. Your duplicate payment has been automatically refunded.'
          : 'This application was already paid. An automatic refund is being processed — contact support if not credited within 5–7 business days.',
      });
    }

    const { transaction } = await markApplicationPaidAndFinalize({
      application,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      amountRupees: amount,
      user: req.user,
    });

    res.json({
      success: true,
      message: "Payment successfully verified",
      transaction
    });
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({ success: false, message: 'Server error verifying payment' });
  }
};

/**
 * @route   GET /api/payments/my-transactions
 * @desc    Get user's transactions
 * @access  Private (User)
 */
const getMyTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({ user: req.user.id }).populate('application', 'applicationId countryName flagEmoji visaType').sort({ createdAt: -1 }).lean();
    res.json({ success: true, transactions });
  } catch (error) {
    console.error('Error fetching user transactions:', error);
    res.status(500).json({ success: false, message: 'Server error fetching transactions' });
  }
};

/**
 * @route   GET /api/admin/transactions
 * @desc    Get all transactions (Admin)
 * @access  Private (Admin)
 */
const getAllTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find()
      .populate('user', 'name email')
      .populate('application', 'applicationId countryName flagEmoji visaType firstName lastName transactionId paymentStatus')
      .sort({ createdAt: -1 });
    res.json({ success: true, transactions });
  } catch (error) {
    console.error('Error fetching all transactions:', error);
    res.status(500).json({ success: false, message: 'Server error fetching transactions' });
  }
};

/**
 * @route   POST /api/payments/cancel
 * @desc    Record a cancelled payment
 * @access  Private
 */
const cancelPayment = async (req, res) => {
  try {
    const { applicationId, reason, razorpayOrderId } = req.body;

    const application = await Application.findById(applicationId);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (String(application.user) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Not allowed for this application' });
    }

    if (application.paymentStatus === 'completed') {
      return res.json({
        success: true,
        alreadyPaid: true,
        message: 'Application is already paid',
      });
    }

    const normalizedOrderId = String(razorpayOrderId || '').trim();
    if (normalizedOrderId) {
      const existing = await Transaction.findOne({
        application: applicationId,
        razorpayOrderId: normalizedOrderId,
        status: { $in: ['success', 'failed', 'cancelled'] },
      });
      if (existing) {
        return res.json({
          success: true,
          message: 'Payment outcome already recorded',
          transaction: existing,
          deduped: true,
        });
      }
    }

    application.paymentStatus = 'pending_payment';
    appendApplicationNote(application, reason || 'User closed checkout before paying');
    appendApplicationNote(application, `Payment not completed on ${new Date().toISOString()}`);
    await application.save();

    const pendingTx = normalizedOrderId
      ? await Transaction.findOne({
          application: applicationId,
          razorpayOrderId: normalizedOrderId,
          status: 'pending',
        }).sort({ createdAt: -1 })
      : null;

    if (pendingTx) {
      pendingTx.status = 'cancelled';
      pendingTx.notes = reason || 'Checkout closed before payment';
      await pendingTx.save();
    } else {
      await Transaction.create({
        user: req.user.id,
        application: applicationId,
        razorpayOrderId: normalizedOrderId,
        amount: application.fee || 0,
        status: 'cancelled',
        notes: reason || 'Checkout closed before payment'
      });
    }

    res.json({ success: true, message: 'Payment cancellation recorded' });
  } catch (error) {
    console.error('Error recording payment cancellation:', error);
    res.status(500).json({ success: false, message: 'Server error recording cancellation' });
  }
};

const failPayment = async (req, res) => {
  try {
    const {
      applicationId,
      reason,
      razorpayOrderId,
      razorpayPaymentId,
      source: sourceRaw,
    } = req.body;
    const source = String(sourceRaw || 'gateway').toLowerCase();
    const normalizedOrderId = String(razorpayOrderId || '').trim();

    const application = await Application.findById(applicationId);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (String(application.user) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Not allowed for this application' });
    }

    if (application.paymentStatus === 'completed') {
      return res.json({
        success: true,
        alreadyPaid: true,
        message: 'Application is already paid',
      });
    }

    if (normalizedOrderId) {
      const existing = await Transaction.findOne({
        application: applicationId,
        razorpayOrderId: normalizedOrderId,
        status: { $in: ['success', 'failed', 'cancelled'] },
      });
      if (existing) {
        return res.json({
          success: true,
          message: 'Payment outcome already recorded',
          transaction: existing,
          deduped: true,
        });
      }
    }

    if (source === 'dismiss') {
      application.paymentStatus = 'pending_payment';
      appendApplicationNote(application, reason || 'User closed checkout before paying');
      appendApplicationNote(application, `Payment not completed on ${new Date().toISOString()}`);
    } else {
      application.paymentStatus = 'failed';
      if (razorpayPaymentId) application.transactionId = razorpayPaymentId;
      if (!application.paymentMethod) application.paymentMethod = 'Razorpay';
      appendApplicationNote(application, reason || 'Payment failed');
      if (normalizedOrderId) appendApplicationNote(application, `Failed order: ${normalizedOrderId}`);
      appendApplicationNote(application, `Payment failed on ${new Date().toISOString()}`);
    }
    await application.save();

    const nextTxStatus = source === 'dismiss' ? 'cancelled' : 'failed';
    const pendingTx = normalizedOrderId
      ? await Transaction.findOne({
          application: applicationId,
          razorpayOrderId: normalizedOrderId,
          status: 'pending',
        }).sort({ createdAt: -1 })
      : null;

    let transaction;
    if (pendingTx) {
      pendingTx.status = nextTxStatus;
      pendingTx.razorpayPaymentId = razorpayPaymentId || pendingTx.razorpayPaymentId || '';
      pendingTx.paymentId = razorpayPaymentId || pendingTx.paymentId || '';
      pendingTx.notes = reason || 'Payment failed';
      transaction = await pendingTx.save();
    } else {
      transaction = await Transaction.create({
        user: req.user.id,
        application: applicationId,
        razorpayOrderId: normalizedOrderId,
        razorpayPaymentId: razorpayPaymentId || '',
        paymentId: razorpayPaymentId || '',
        amount: application.fee || 0,
        status: nextTxStatus,
        notes: reason || 'Payment failed',
      });
    }

    res.json({ success: true, message: 'Payment failure recorded', transaction });
  } catch (error) {
    console.error('Error recording payment failure:', error);
    res.status(500).json({ success: false, message: 'Server error recording failed payment' });
  }
};

/**
 * @route   POST /api/coupons/validate
 * @desc    Validate a coupon code for Payment Summary preview
 * @access  Public
 */
const validateCoupon = async (req, res) => {
  try {
    const { code, totalAmount, serviceFee, taxes } = req.body || {};
    const settings = await loadSettingsDocument();
    const result = calculateCouponDiscount({
      config: settings?.paymentSummaryPageConfig,
      code,
      totalAmount,
      serviceFee,
      taxes,
    });
    if (!result.valid) {
      return res.status(400).json({ success: false, message: result.message });
    }
    return res.json({
      success: true,
      coupon: result.coupon,
      discountAmount: result.discountAmount,
      finalAmount: result.finalAmount,
    });
  } catch (error) {
    console.error('Error validating coupon:', error);
    return res.status(500).json({ success: false, message: 'Could not validate coupon code' });
  }
};

const downloadApplicationReceipt = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const rawId = String(req.params.id || '').trim();
    const query = mongoose.Types.ObjectId.isValid(rawId)
      ? { _id: rawId, user: req.user.id }
      : { applicationId: rawId, user: req.user.id };

    const application = await Application.findOne(query);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (application.paymentStatus !== 'completed') {
      return res.status(400).json({ success: false, message: 'Receipt is available only after payment is completed.' });
    }

    const transaction = await Transaction.findOne({
      application: application._id,
      status: 'success',
    }).sort({ createdAt: -1 });

    const pdfBuffer = await buildReceiptPdfBuffer(application, transaction, req.user);
    const filename = `Visa-Voyage-Receipt-${application.applicationId || application._id}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(pdfBuffer);
  } catch (error) {
    console.error('Error generating receipt PDF:', error);
    return res.status(500).json({ success: false, message: 'Could not generate payment receipt.' });
  }
};

const reconcilePayment = async (req, res) => {
  try {
    const { applicationId } = req.body || {};
    if (!applicationId) {
      return res.status(400).json({ success: false, message: 'applicationId is required' });
    }
    const application = await Application.findById(applicationId);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (String(application.user) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Not allowed for this application' });
    }

    const existingSuccessTx = await Transaction.findOne({
      application: applicationId,
      status: 'success',
    }).sort({ createdAt: -1 });

    if (application.paymentStatus === 'completed' || existingSuccessTx) {
      if (application.paymentStatus !== 'completed' && existingSuccessTx) {
        application.paymentStatus = 'completed';
        if (existingSuccessTx.razorpayPaymentId) {
          application.transactionId = existingSuccessTx.razorpayPaymentId;
        }
        await application.save();
      }
      return res.json({
        success: true,
        paid: true,
        reconciled: false,
        transaction: existingSuccessTx || null,
      });
    }

    const instance = await getRazorpayInstance();
    const result = await reconcilePendingOrdersForApplication({
      application,
      instance,
      user: req.user,
    });

    return res.json({
      success: true,
      paid: Boolean(result.reconciled),
      reconciled: Boolean(result.reconciled),
      transaction: result.transaction || null,
    });
  } catch (error) {
    console.error('Error reconciling payment:', error);
    return res.status(500).json({ success: false, message: 'Could not reconcile payment status' });
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  cancelPayment,
  failPayment,
  reconcilePayment,
  getMyTransactions,
  getAllTransactions,
  validateCoupon,
  downloadApplicationReceipt,
};
