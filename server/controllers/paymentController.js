const Razorpay = require('razorpay');
const crypto = require('crypto');
const Settings = require('../models/Settings');
const Transaction = require('../models/Transaction');
const Application = require('../models/Application');
const { loadSettingsDocument } = require('../utils/settingsDocument');
const { calculateCouponDiscount } = require('../utils/couponUtils');
const { signReceiptDownloadToken, buildReceiptPdfBuffer, sendPaymentReceiptEmail } = require('../utils/paymentReceipt');

const resolveRequestApiOrigin = (req) =>
  String(
    process.env.PUBLIC_API_URL ||
      process.env.BACKEND_URL ||
      (req ? `${req.protocol}://${req.get('host')}` : '')
  ).replace(/\/+$/, '');
const sendEmail = require('../utils/sendEmail');
const { invalidateCache } = require('../middleware/cache');
const { emitCollabActivitySignal } = require('../utils/adminCollabHub');

const appendApplicationNote = (application, message) => {
  const line = String(message || '').trim();
  if (!line) return;
  const current = String(application.notes || '').trim();
  if (current.includes(line)) return;
  application.notes = current ? `${current}\n${line}` : line;
};

const dispatchPaymentAttemptEmail = async ({
  application,
  req,
  outcome = 'failed',
  reason = '',
  orderId = '',
  paymentId = '',
}) => {
  const recipientEmail = String(application?.email || application?.user?.email || '').trim();
  if (!recipientEmail) return false;

  const { buildPaymentAttemptFailedEmail } = require('../utils/visaResultEmail');
  const { serializeApplicationWithPricing } = require('./applicationController');
  const { getBrandLogoEmailAttachment } = require('../utils/siteLogoResolver');

  const emailApplication = await serializeApplicationWithPricing(application).catch(() => application);
  const clientOrigin = process.env.CLIENT_URL || process.env.FRONTEND_URL || 'https://visavo.in';

  const attachments = [];
  const { attachment: logoAttachment, logoSrc } = await getBrandLogoEmailAttachment();
  if (logoAttachment) attachments.push(logoAttachment);

  const { subject, html, text } = buildPaymentAttemptFailedEmail({
    application: emailApplication,
    clientOrigin,
    logoSrc,
    outcome,
    reason,
    orderId,
    paymentId,
  });

  await sendEmail({
    email: recipientEmail,
    subject,
    message: text,
    html,
    fromName: 'Visa & Voyage',
    attachments,
  });
  return true;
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
  apiOrigin = '',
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
  application.lastPaymentAttempt = {
    status: '',
    reason: '',
    orderId: '',
    paymentId: '',
    attemptedAt: null,
  };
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
      apiOrigin,
    }).catch((mailErr) => {
      console.error('Failed to send payment receipt email:', mailErr?.message || mailErr);
    });
  }

  emitCollabActivitySignal({
    kind: 'payment_updated',
    targetId: String(application.applicationId || application._id),
    summary: `Payment completed for #${application.applicationId || application._id}`,
    requiredPermissions: ['applications.view', 'applications.manage', 'applications.refund', 'analytics.view'],
    invalidateNamespaces: ['adminApps', 'adminTx', 'adminAnalytics', 'adminUsers', 'userApps', 'userTx', 'userNotifFeed'],
  });

  return { alreadyVerified: false, transaction };
};

const reconcilePendingOrdersForApplication = async ({ application, instance, user, apiOrigin = '' }) => {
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
          apiOrigin,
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
      apiOrigin: resolveRequestApiOrigin(req),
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

    const application = await Application.findById(applicationId).populate('user', 'name email');
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (String(application.user?._id || application.user) !== String(req.user.id)) {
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
      apiOrigin: resolveRequestApiOrigin(req),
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

    const application = await Application.findById(applicationId).populate('user', 'name email');
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (String(application.user?._id || application.user) !== String(req.user.id)) {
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

    const cancelReason = String(reason || 'Checkout closed before payment').trim();
    const prevAttemptAt = application.lastPaymentAttempt?.attemptedAt
      ? new Date(application.lastPaymentAttempt.attemptedAt).getTime()
      : 0;
    const isRecentSameOutcome =
      !normalizedOrderId &&
      application.lastPaymentAttempt?.status === 'cancelled' &&
      Date.now() - prevAttemptAt < 120000;

    application.paymentStatus = 'pending_payment';
    application.lastPaymentAttempt = {
      status: 'cancelled',
      reason: cancelReason,
      orderId: normalizedOrderId,
      paymentId: '',
      attemptedAt: new Date(),
    };
    appendApplicationNote(application, cancelReason);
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
      pendingTx.notes = cancelReason;
      await pendingTx.save();
    } else {
      await Transaction.create({
        user: req.user.id,
        application: applicationId,
        razorpayOrderId: normalizedOrderId,
        amount: application.fee || 0,
        status: 'cancelled',
        notes: cancelReason,
      });
    }

    await invalidateCache('userApps', 'userTx', 'userNotifFeed', 'adminApps', 'adminTx', 'adminAnalytics').catch(() => {});

    emitCollabActivitySignal({
      kind: 'payment_updated',
      targetId: String(application.applicationId || application._id),
      summary: `Payment cancelled for #${application.applicationId || application._id}`,
      requiredPermissions: ['applications.view', 'applications.manage', 'analytics.view'],
      invalidateNamespaces: ['adminApps', 'adminTx', 'adminAnalytics'],
    });

    if (!isRecentSameOutcome) {
      dispatchPaymentAttemptEmail({
        application,
        req,
        outcome: 'cancelled',
        reason: cancelReason,
        orderId: normalizedOrderId,
      }).catch((err) => console.error('Cancelled payment email failed:', err?.message || err));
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

    const application = await Application.findById(applicationId).populate('user', 'name email');
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (String(application.user?._id || application.user) !== String(req.user.id)) {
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

    const outcome = source === 'dismiss' ? 'cancelled' : 'failed';
    const attemptReason = String(
      reason || (outcome === 'cancelled' ? 'User closed checkout before paying' : 'Payment failed')
    ).trim();
    const prevAttemptAt = application.lastPaymentAttempt?.attemptedAt
      ? new Date(application.lastPaymentAttempt.attemptedAt).getTime()
      : 0;
    const isRecentSameOutcome =
      !normalizedOrderId &&
      application.lastPaymentAttempt?.status === outcome &&
      Date.now() - prevAttemptAt < 120000;

    if (source === 'dismiss') {
      application.paymentStatus = 'pending_payment';
      appendApplicationNote(application, attemptReason);
      appendApplicationNote(application, `Payment not completed on ${new Date().toISOString()}`);
    } else {
      application.paymentStatus = 'failed';
      if (razorpayPaymentId) application.transactionId = razorpayPaymentId;
      if (!application.paymentMethod) application.paymentMethod = 'Razorpay';
      appendApplicationNote(application, attemptReason);
      if (normalizedOrderId) appendApplicationNote(application, `Failed order: ${normalizedOrderId}`);
      appendApplicationNote(application, `Payment failed on ${new Date().toISOString()}`);
    }
    application.lastPaymentAttempt = {
      status: outcome,
      reason: attemptReason,
      orderId: normalizedOrderId,
      paymentId: String(razorpayPaymentId || '').trim(),
      attemptedAt: new Date(),
    };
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
      pendingTx.notes = attemptReason;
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
        notes: attemptReason,
      });
    }

    await invalidateCache('userApps', 'userTx', 'userNotifFeed', 'adminApps', 'adminTx', 'adminAnalytics').catch(() => {});

    emitCollabActivitySignal({
      kind: 'payment_updated',
      targetId: String(application.applicationId || application._id),
      summary: `Payment ${outcome} for #${application.applicationId || application._id}`,
      requiredPermissions: ['applications.view', 'applications.manage', 'analytics.view'],
      invalidateNamespaces: ['adminApps', 'adminTx', 'adminAnalytics'],
    });

    if (!isRecentSameOutcome) {
      dispatchPaymentAttemptEmail({
        application,
        req,
        outcome,
        reason: attemptReason,
        orderId: normalizedOrderId,
        paymentId: razorpayPaymentId || '',
      }).catch((err) => console.error('Failed payment email failed:', err?.message || err));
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

const sendApplicationReceiptPdf = async (res, application, user) => {
  const transaction = await Transaction.findOne({
    application: application._id,
    status: { $in: ['success', 'partial_refund', 'refunded'] },
  }).sort({ createdAt: -1 });

  const { serializeApplicationWithPricing } = require('./applicationController');
  const serializedApp = await serializeApplicationWithPricing(application, { stripAdminInternal: true }).catch(() => application);
  const pdfBuffer = await buildReceiptPdfBuffer(serializedApp, transaction, user);
  const filename = `Visa-Voyage-Receipt-${application.applicationId || application._id}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(pdfBuffer);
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
    if (!['completed', 'partial_refund', 'refunded'].includes(application.paymentStatus)) {
      return res.status(400).json({ success: false, message: 'Receipt is available only after payment is completed.' });
    }

    return await sendApplicationReceiptPdf(res, application, req.user);
  } catch (error) {
    console.error('Error generating receipt PDF:', error);
    return res.status(500).json({ success: false, message: 'Could not generate payment receipt.' });
  }
};

/**
 * @route   GET /api/users/applications/:id/receipt-download
 * @desc    Direct PDF receipt download from email link (HMAC signature verified)
 * @access  Public (HMAC signature verified)
 */
const downloadSignedApplicationReceipt = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const crypto = require('crypto');
    const rawId = String(req.params.id || '').trim();
    const query = mongoose.Types.ObjectId.isValid(rawId)
      ? { _id: rawId }
      : { applicationId: rawId };

    const application = await Application.findOne(query).populate('user', 'name email phone');
    if (!application) {
      return res.status(404).send('Application not found');
    }

    const expectedSig = signReceiptDownloadToken(application._id);
    const providedSig = String(req.query.sig || '').trim();
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    const providedBuf = Buffer.from(providedSig, 'utf8');
    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return res.status(403).send('Invalid or expired receipt download link');
    }

    if (!['completed', 'partial_refund', 'refunded'].includes(application.paymentStatus)) {
      return res.status(400).send('Receipt is available only after payment is completed.');
    }

    return await sendApplicationReceiptPdf(res, application, application.user || null);
  } catch (error) {
    console.error('Error generating signed receipt PDF:', error);
    return res.status(500).send('Could not generate payment receipt.');
  }
};

const reconcilePayment = async (req, res) => {
  try {
    const { applicationId } = req.body || {};
    if (!applicationId) {
      return res.status(400).json({ success: false, message: 'applicationId is required' });
    }
    const application = await Application.findById(applicationId).populate('user', 'name email');
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    if (String(application.user?._id || application.user) !== String(req.user.id)) {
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
      apiOrigin: resolveRequestApiOrigin(req),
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

/**
 * @route   POST /api/admin/applications/:id/cancel-refund
 * @desc    Cancel/Reject visa (all or specific travelers) and/or issue full/partial Razorpay or manual refund + optional email (Admin)
 * @access  Private (Admin)
 */
const classifyRazorpayRefundError = (rzpErr, requestedAmount) => {
  const reason = String(
    rzpErr?.error?.description ||
    rzpErr?.message ||
    'Razorpay refund failed'
  ).trim();
  const code = String(rzpErr?.error?.code || rzpErr?.statusCode || 'RAZORPAY_REFUND_FAILED');
  const lower = `${reason} ${code}`.toLowerCase();

  let title = 'Refund Failed at Razorpay';
  let hint = 'You can retry shortly or switch Refund Mode to Manual / Bank Transfer.';

  if (/balance|insufficient|low|fund|settlement/.test(lower)) {
    title = 'Low / Insufficient Balance in Razorpay';
    hint = 'Your Razorpay account balance is insufficient for this refund. Add funds / wait for settlements, or switch to Manual / Bank Transfer.';
  } else if (/already.*refund|fully refunded/.test(lower)) {
    title = 'Payment Already Refunded on Razorpay';
    hint = 'This Razorpay payment was already refunded. Check your Razorpay Dashboard or record it manually.';
  } else if (/key|auth|unauthorized|does not exist|invalid.*id/.test(lower)) {
    title = 'Razorpay Key / Payment ID Mismatch';
    hint = 'Ensure Live/Test Razorpay keys in Admin Settings match this payment ID, or use Manual / Bank Transfer.';
  } else if (/cancel|abort|timeout|network/.test(lower)) {
    title = 'Refund Cancelled / Gateway Timeout';
    hint = 'The gateway cancelled or timed out the refund request. Verify on Razorpay Dashboard before retrying.';
  } else if (/bad_request_error|invalid request/.test(lower)) {
    title = 'Refund Rejected by Razorpay (Invalid Request)';
    hint = 'Razorpay rejected this refund (common on older/settled test payments or expired refund windows). Check this payment in Razorpay Dashboard, or switch Refund Mode to Manual / Bank Transfer.';
  }

  return {
    title,
    reason,
    code,
    hint,
    attemptedAmount: Number(requestedAmount || 0),
    timestamp: new Date().toISOString(),
  };
};

const refundAndCancelApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      statusAction, // 'none' | 'cancelled' | 'rejected'
      cancelVisa, // legacy boolean fallback
      issueRefund = false,
      scope = 'all', // 'all' | 'specific'
      travelerNos = [],
      amount,
      reason = '',
      refundMode = 'auto', // 'auto' (Razorpay) | 'manual'
      refundComponents = null, // { govtFee, serviceFee, gst }
      sendEmailNotification = true,
      emailOnly = false,
    } = req.body || {};

    const resolvedAction =
      ['none', 'cancelled', 'rejected'].includes(statusAction)
        ? statusAction
        : cancelVisa === true
        ? 'cancelled'
        : 'none';

    if (!emailOnly && resolvedAction === 'none' && !issueRefund) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one action: Issue Refund, Cancel Visa, or Reject Visa.',
      });
    }

    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(id)
      ? { $or: [{ _id: id }, { applicationId: id }] }
      : { applicationId: id };

    const application = await Application.findOne(query).populate('user', 'name email');
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const cleanReason = String(reason || '').trim();
    const totalCount = Math.max(
      1,
      Number(application.travellerCount || application.travellerDocuments?.length || 1)
    );
    const normalizedTravelerNos = Array.isArray(travelerNos)
      ? [...new Set(travelerNos.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= totalCount))]
      : [];

    if (!emailOnly && scope === 'specific' && normalizedTravelerNos.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one traveler for specific-traveler action.',
      });
    }

    const targetTravelerNos =
      scope === 'specific'
        ? normalizedTravelerNos
        : Array.from({ length: totalCount }, (_, i) => i + 1);

    const ensureTravelerDocEntry = (tNo) => {
      if (!Array.isArray(application.travellerDocuments)) {
        application.travellerDocuments = [];
      }
      let entry = application.travellerDocuments.find((t) => Number(t.travelerNo) === Number(tNo));
      if (!entry) {
        const nameFromArr = Array.isArray(application.travelerNames)
          ? application.travelerNames[tNo - 1] || ''
          : '';
        application.travellerDocuments.push({
          travelerNo: Number(tNo),
          travelerName: nameFromArr,
          status: 'pending',
        });
        entry = application.travellerDocuments[application.travellerDocuments.length - 1];
      }
      return entry;
    };

    const getTravelerDisplayLabel = (tNo) => {
      const docEntry = (application.travellerDocuments || []).find((t) => Number(t.travelerNo) === Number(tNo));
      const name =
        String(docEntry?.travelerName || '').trim() ||
        (Array.isArray(application.travelerNames) ? String(application.travelerNames[tNo - 1] || '').trim() : '') ||
        (tNo === 1 ? `${application.firstName || ''} ${application.lastName || ''}`.trim() : '');
      return name ? `Traveler ${tNo} (${name})` : `Traveler ${tNo}`;
    };

    let updatedTx = null;
    let resolvedRefundId = application.refundId || '';
    let thisRefundAmount = 0;
    let resolvedRefundMethod = application.refundMethod || '';
    let newPaymentStatus = application.paymentStatus;

    if (!emailOnly && issueRefund) {
      if (application.paymentStatus === 'refunded') {
        return res.status(400).json({
          success: false,
          message: 'This application has already been fully refunded.',
        });
      }

      if (scope === 'specific') {
        const alreadyRefundedSelected = targetTravelerNos.filter((tNo) => {
          const entry = (application.travellerDocuments || []).find(
            (t) => Number(t.travelerNo) === Number(tNo)
          );
          return Number(entry?.refundAmount || 0) > 0;
        });
        if (alreadyRefundedSelected.length > 0) {
          return res.status(400).json({
            success: false,
            message: `${alreadyRefundedSelected.map(getTravelerDisplayLabel).join(', ')} already refunded and cannot be selected again.`,
          });
        }
      }

      const paidAmount = Number(application.fee || 0);
      const alreadyRefunded = Number(application.refundAmount || 0);
      const remainingRefundable = Math.max(0, paidAmount - alreadyRefunded);

      const requestedAmount =
        amount !== undefined && amount !== null && String(amount).trim() !== ''
          ? Number(amount)
          : scope === 'specific'
          ? Math.round((paidAmount / totalCount) * targetTravelerNos.length)
          : remainingRefundable || paidAmount;

      if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Refund amount must be greater than ₹0.',
        });
      }
      if (paidAmount > 0 && requestedAmount > remainingRefundable + 0.01) {
        return res.status(400).json({
          success: false,
          message: `Refund amount (₹${requestedAmount}) exceeds remaining refundable balance (₹${remainingRefundable}).`,
        });
      }

      const successTx = await Transaction.findOne({
        application: application._id,
        status: { $in: ['success', 'partial_refund'] },
      }).sort({ createdAt: -1 });

      const paymentId = String(
        successTx?.razorpayPaymentId || successTx?.paymentId || application.transactionId || ''
      ).trim();

      const isPaid =
        ['completed', 'partial_refund'].includes(application.paymentStatus) || Boolean(successTx);
      if (!isPaid) {
        return res.status(400).json({
          success: false,
          message: 'Cannot refund an unpaid application.',
        });
      }

      const useRazorpay = refundMode !== 'manual' && paymentId.startsWith('pay_');

      if (useRazorpay) {
        try {
          const instance = await getRazorpayInstance();
          const refundRes = await instance.payments.refund(paymentId, {
            amount: Math.round(requestedAmount * 100),
            notes: {
              reason: cleanReason || 'Admin refund',
              scope: scope === 'specific' ? `Travelers: ${targetTravelerNos.join(',')}` : 'All travelers',
              applicationId: String(application.applicationId || application._id),
            },
          });
          resolvedRefundId = refundRes?.id || `rfnd_${Date.now()}`;
          resolvedRefundMethod = 'razorpay';
        } catch (rzpErr) {
          const refundError = classifyRazorpayRefundError(rzpErr, requestedAmount);
          try {
            application.auditLog = Array.isArray(application.auditLog) ? application.auditLog : [];
            application.auditLog.push({
              action: 'REFUND_FAILED',
              adminName: req.user?.email || 'Admin',
              previousStatus: application.paymentStatus || 'completed',
              newStatus: application.paymentStatus || 'completed',
              fieldName: 'Razorpay Refund',
              previousValue: `₹${requestedAmount}`,
              newValue: refundError.code,
              remark: `${refundError.title}: ${refundError.reason}`,
            });
            await application.save();
          } catch {
            /* non-blocking audit log save */
          }
          const { serializeApplicationWithPricing } = require('./applicationController');
          const serializedOnFailure = await serializeApplicationWithPricing(application).catch(() => application);
          return res.status(400).json({
            success: false,
            message: `${refundError.title}: ${refundError.reason}`,
            refundError,
            application: serializedOnFailure,
          });
        }
      } else {
        resolvedRefundId = `MANUAL-${Date.now()}`;
        resolvedRefundMethod = 'manual';
      }

      thisRefundAmount = requestedAmount;
      const cumulativeRefunded = alreadyRefunded + requestedAmount;
      const isFullNow = paidAmount > 0 ? cumulativeRefunded >= paidAmount - 0.5 : true;
      newPaymentStatus = isFullNow ? 'refunded' : 'partial_refund';

      const scopeSummary =
        scope === 'specific'
          ? targetTravelerNos.map(getTravelerDisplayLabel).join(', ')
          : 'All Travelers';
      const componentParts = [];
      if (refundComponents && typeof refundComponents === 'object') {
        if (refundComponents.govtFee) componentParts.push('Govt Fee');
        if (refundComponents.serviceFee) componentParts.push('Service Fee');
        if (refundComponents.gst) componentParts.push('GST');
      }
      const componentLabel = componentParts.length > 0 ? componentParts.join(' + ') : '';
      const refundNote = `${
        resolvedRefundMethod === 'razorpay' ? 'Razorpay' : 'Manual'
      } refund of ₹${requestedAmount} (${resolvedRefundId}) [${scopeSummary}${
        componentLabel ? ` · ${componentLabel}` : ''
      }]${
        cleanReason ? ` — ${cleanReason}` : ''
      }`;

      if (successTx) {
        successTx.status = newPaymentStatus;
        successTx.refundId = resolvedRefundId;
        successTx.notes = refundNote;
        await successTx.save();
        updatedTx = successTx;
      } else {
        updatedTx = await Transaction.create({
          user: application.user?._id || application.user,
          application: application._id,
          razorpayPaymentId: paymentId,
          paymentId,
          amount: requestedAmount,
          status: newPaymentStatus,
          refundId: resolvedRefundId,
          notes: refundNote,
        });
      }

      const refundCreditTargets =
        scope === 'all'
          ? targetTravelerNos.filter((tNo) => {
              const e = (application.travellerDocuments || []).find(
                (t) => Number(t.travelerNo) === Number(tNo)
              );
              return Number(e?.refundAmount || 0) <= 0;
            })
          : targetTravelerNos;
      const effectiveCreditTargets =
        refundCreditTargets.length > 0 ? refundCreditTargets : targetTravelerNos;
      const perSelectedShare =
        effectiveCreditTargets.length > 0
          ? Math.round((requestedAmount / effectiveCreditTargets.length) * 100) / 100
          : requestedAmount;
      effectiveCreditTargets.forEach((tNo) => {
        const entry = ensureTravelerDocEntry(tNo);
        entry.refundAmount = Number(entry.refundAmount || 0) + perSelectedShare;
        entry.refundId = resolvedRefundId;
        entry.refundReason = cleanReason;
        entry.refundedAt = new Date();
      });

      application.paymentStatus = newPaymentStatus;
      application.refundId = resolvedRefundId;
      application.refundAmount = cumulativeRefunded;
      application.refundReason = cleanReason;
      application.refundMethod = resolvedRefundMethod;
      if (refundComponents && typeof refundComponents === 'object') {
        const prev = alreadyRefunded > 0 && application.refundComponents?.label ? application.refundComponents : null;
        const nextGovt = Boolean(refundComponents.govtFee);
        const nextService = Boolean(refundComponents.serviceFee);
        const nextGst = Boolean(refundComponents.gst);
        const mergedGovt = prev ? Boolean(prev.govtFee) || nextGovt : nextGovt;
        const mergedService = prev ? Boolean(prev.serviceFee) || nextService : nextService;
        const mergedGst = prev ? Boolean(prev.gst) || nextGst : nextGst;
        const nextGovtAmt = Number(refundComponents.govtFeeAmount || 0);
        const nextServiceAmt = Number(refundComponents.serviceFeeAmount || 0);
        const nextGstAmt = Number(refundComponents.gstAmount || 0);
        const parts = [];
        if (mergedGovt) parts.push('Govt Fee');
        if (mergedService) parts.push('Service Fee');
        if (mergedGst) parts.push('GST');
        application.refundComponents = {
          govtFee: mergedGovt,
          serviceFee: mergedService,
          gst: mergedGst,
          govtFeeAmount: Math.round(((prev ? Number(prev.govtFeeAmount || 0) : 0) + nextGovtAmt) * 100) / 100,
          serviceFeeAmount: Math.round(((prev ? Number(prev.serviceFeeAmount || 0) : 0) + nextServiceAmt) * 100) / 100,
          gstAmount: Math.round(((prev ? Number(prev.gstAmount || 0) : 0) + nextGstAmt) * 100) / 100,
          label: parts.join(' + '),
        };
        application.markModified('refundComponents');
      }
      application.auditLog = Array.isArray(application.auditLog) ? application.auditLog : [];
      application.auditLog.push({
        action: 'REFUND_PROCESSED',
        adminName: req.user?.email || 'Admin',
        previousStatus: alreadyRefunded > 0 ? 'partial_refund' : 'completed',
        newStatus: newPaymentStatus,
        fieldName: resolvedRefundMethod === 'razorpay' ? 'Razorpay Refund' : 'Manual Refund',
        newValue: `₹${requestedAmount} (${resolvedRefundId})`,
        remark: [componentLabel ? `Refunded: ${componentLabel}` : '', cleanReason].filter(Boolean).join(' — ') || undefined,
      });
      application.refundedAt = new Date();
      appendApplicationNote(application, refundNote);
    }

    if (!emailOnly && resolvedAction !== 'none') {
      targetTravelerNos.forEach((tNo) => {
        const entry = ensureTravelerDocEntry(tNo);
        entry.status = resolvedAction;
      });

      if (scope === 'all' || targetTravelerNos.length >= totalCount) {
        application.status = resolvedAction;
        if (resolvedAction === 'cancelled') application.cancelledAt = new Date();
        if (resolvedAction === 'rejected' && cleanReason) application.rejectReason = cleanReason;
      } else {
        // Check if ALL travelers are now cancelled or rejected
        const allStatuses = Array.from({ length: totalCount }, (_, i) => {
          const e = (application.travellerDocuments || []).find((t) => Number(t.travelerNo) === i + 1);
          return e?.status || 'pending';
        });
        if (allStatuses.every((st) => st === 'cancelled')) {
          application.status = 'cancelled';
          application.cancelledAt = new Date();
        } else if (allStatuses.every((st) => st === 'rejected' || st === 'cancelled')) {
          application.status = 'rejected';
        }
      }

      if (cleanReason) {
        application.adminRemark = cleanReason;
      }
      const actionText = resolvedAction === 'rejected' ? 'rejected' : 'cancelled';
      const scopeLabel =
        scope === 'specific'
          ? targetTravelerNos.map(getTravelerDisplayLabel).join(', ')
          : 'Entire Application';
      appendApplicationNote(
        application,
        `${scopeLabel} ${actionText} by Admin on ${new Date().toISOString()}${cleanReason ? `: ${cleanReason}` : ''}`
      );
    }

    if (!emailOnly) {
      application.markModified('travellerDocuments');
      await application.save();
      await invalidateCache('userApps', 'userTx', 'userNotifFeed').catch(() => {});
    }

    const { serializeApplicationWithPricing } = require('./applicationController');
    const serializedApp = await serializeApplicationWithPricing(application).catch(() => application);

    const shouldSendMail = emailOnly || sendEmailNotification;
    const recipientEmail = String(application.email || application.user?.email || '').trim();
    if (shouldSendMail && recipientEmail) {
      const { buildRefundStatusEmail } = require('../utils/visaResultEmail');
      const { getBrandLogoEmailAttachment } = require('../utils/siteLogoResolver');

      const siteSettings = await Settings.findOne({ singleton: 'global' }).lean().catch(() => null);
      const clientOrigin = process.env.CLIENT_URL || process.env.FRONTEND_URL || 'https://visavo.in';
      const apiOrigin =
        process.env.PUBLIC_API_URL ||
        process.env.BACKEND_URL ||
        `${req.protocol}://${req.get('host')}`;

      const attachments = [];
      const { attachment: logoAttachment, logoSrc } = await getBrandLogoEmailAttachment(siteSettings);
      if (logoAttachment) attachments.push(logoAttachment);

      const mailRefundAmount = emailOnly
        ? Number(application.refundAmount || amount || 0)
        : thisRefundAmount;
      const mailAction = emailOnly
        ? application.status === 'rejected'
          ? 'rejected'
          : application.status === 'cancelled'
          ? 'cancelled'
          : 'none'
        : resolvedAction;

      const { subject, html, text } = buildRefundStatusEmail({
        application: serializedApp,
        clientOrigin,
        apiOrigin,
        logoSrc,
        customNote: cleanReason || application.refundReason || application.adminRemark || '',
        uploadSettings: {
          enableFileUpload: siteSettings?.enableFileUpload !== false,
          enableGDriveUpload: siteSettings?.enableGDriveUpload !== false,
        },
        refundAmount: mailRefundAmount,
        refundAction: mailAction,
        scope,
        targetTravelerNos,
      });

      sendEmail({
        email: recipientEmail,
        subject,
        message: text,
        html,
        fromName: 'Visa & Voyage',
        attachments,
      }).catch((err) =>
        console.error('Refund/Status notification email failed:', err?.message || err)
      );
    }

    const appRef = String(serializedApp?.applicationId || application?.applicationId || id);
    res.locals.auditMeta = {
      module: 'refunds',
      sectionKey: 'applications',
      sectionLabel: 'Activity Center → Applications (Refund)',
      action: emailOnly ? 'application.refund_email_sent' : 'application.refund',
      summary: emailOnly
        ? `Sent refund/status email for Application #${appRef}`
        : `Processed refund / update on Application #${appRef}${application?.countryName ? ` (${application.countryName})` : ''}`,
      targetType: 'Application',
      targetId: appRef,
      severity: emailOnly ? 'info' : 'critical',
      changes: [
        ...(issueRefund && !emailOnly ? [{ field: 'Refund', from: 'Paid', to: `₹${thisRefundAmount}` }] : []),
        ...(resolvedAction && resolvedAction !== 'none' ? [{ field: 'Status', from: 'Previous', to: resolvedAction }] : []),
      ],
    };

    return res.json({
      success: true,
      message: emailOnly
        ? `Refund / status email sent to ${recipientEmail || 'applicant'}.`
        : issueRefund && resolvedAction !== 'none'
        ? `${resolvedAction === 'rejected' ? 'Rejected' : 'Cancelled'} & ₹${thisRefundAmount} refund processed (${resolvedRefundId}).`
        : issueRefund
        ? `Refund of ₹${thisRefundAmount} processed (${resolvedRefundId}).`
        : `Marked as ${resolvedAction}.`,
      application: serializedApp,
      transaction: updatedTx,
    });
  } catch (error) {
    console.error('Error in refundAndCancelApplication:', error);
    return res.status(500).json({ success: false, message: 'Server error processing refund/cancellation' });
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  cancelPayment,
  failPayment,
  reconcilePayment,
  refundAndCancelApplication,
  getMyTransactions,
  getAllTransactions,
  validateCoupon,
  downloadApplicationReceipt,
  downloadSignedApplicationReceipt,
};
