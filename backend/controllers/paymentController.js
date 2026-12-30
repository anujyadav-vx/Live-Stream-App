const Stripe = require("stripe");
const Payment = require("../models/Payment");

const getStripe = () => {
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

const getConfig = (req, res) => {
  res.json({
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || "",
  });
};

const createCheckoutSession = async (req, res) => {
  try {
    const { amount, description, streamId } = req.body;
    const numericAmount = Number(amount);

    if (!numericAmount || numericAmount < 0.5) {
      return res.status(400).json({ message: "Amount must be at least $0.50" });
    }

    if (!process.env.STRIPE_SECRET_KEY) {
      return res.status(400).json({ message: "Stripe secret key is missing in .env" });
    }

    const payment = await Payment.create({
      user: req.user._id,
      stream: streamId || null,
      amount: numericAmount,
      currency: "usd",
      description: description || "Support Live Stream",
      status: "pending",
    });

    const stripe = getStripe();
    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

    // stripe takes amount in cents
    const amountInCents = Math.round(numericAmount * 100);

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: req.user.email,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: payment.description,
            },
            unit_amount: amountInCents,
          },
          quantity: 1,
        },
      ],
      metadata: {
        paymentId: payment._id.toString(),
        userId: req.user._id.toString(),
      },
      success_url:
        clientUrl + "/payment-success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url:
        clientUrl + "/payment-cancel?session_id={CHECKOUT_SESSION_ID}",
    });

    payment.stripeSessionId = session.id;
    await payment.save();

    res.json({
      url: session.url,
      sessionId: session.id,
      paymentId: payment._id,
    });
  } catch (err) {
    console.log("Stripe session error:", err.message);
    res.status(500).json({ message: err.message || "Payment setup failed" });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const payment = await Payment.findOne({ stripeSessionId: sessionId }).populate(
      "stream",
      "title"
    );

    if (!payment) {
      return res.status(404).json({ message: "Payment record not found" });
    }

    if (payment.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not allowed to view this payment" });
    }

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status === "paid") {
      payment.status = "paid";
      payment.stripePaymentIntentId = session.payment_intent || "";
      await payment.save();
    } else if (session.status === "expired" && payment.status === "pending") {
      payment.status = "canceled";
      await payment.save();
    }

    res.json({
      payment,
      stripeStatus: session.payment_status,
      sessionStatus: session.status,
    });
  } catch (err) {
    console.log("Verify payment error:", err.message);
    res.status(500).json({ message: "Could not verify payment" });
  }
};

const cancelPayment = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const payment = await Payment.findOne({ stripeSessionId: sessionId });

    if (!payment) {
      return res.status(404).json({ message: "Payment record not found" });
    }

    if (payment.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not allowed to update this payment" });
    }

    if (payment.status === "pending") {
      payment.status = "canceled";
      await payment.save();
    }

    res.json({ message: "Payment marked as canceled", payment });
  } catch (err) {
    console.log("Cancel payment error:", err.message);
    res.status(500).json({ message: "Could not cancel payment" });
  }
};

const getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ user: req.user._id })
      .populate("stream", "title")
      .sort({ createdAt: -1 });

    res.json({ payments });
  } catch (err) {
    console.log("Get payments error:", err.message);
    res.status(500).json({ message: "Could not load payments" });
  }
};

const handleWebhook = async (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers["stripe-signature"];

  if (!webhookSecret) {
    console.log("STRIPE_WEBHOOK_SECRET is not set in backend/.env");
    return res.status(400).send("Webhook secret not configured");
  }

  let event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.log("Webhook signature failed:", err.message);
    return res.status(400).send("Webhook Error: " + err.message);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const payment = await Payment.findOne({
        $or: [
          { stripeSessionId: session.id },
          ...(session.metadata?.paymentId
            ? [{ _id: session.metadata.paymentId }]
            : []),
        ],
      });

      if (payment) {
        payment.status = session.payment_status === "paid" ? "paid" : "pending";
        payment.stripePaymentIntentId = session.payment_intent || "";
        await payment.save();
      }
    } else if (event.type === "checkout.session.expired") {
      const session = event.data.object;
      await Payment.findOneAndUpdate(
        { stripeSessionId: session.id, status: "pending" },
        { status: "canceled" }
      );
    } else if (event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object;
      await Payment.findOneAndUpdate(
        { stripeSessionId: session.id },
        { status: "failed" }
      );
    } else if (event.type === "payment_intent.payment_failed") {
      const intent = event.data.object;
      await Payment.findOneAndUpdate(
        { stripePaymentIntentId: intent.id },
        { status: "failed" }
      );
    }

    res.json({ received: true });
  } catch (err) {
    console.log("Webhook update error:", err.message);
    res.status(500).json({ message: "Webhook handler error" });
  }
};

module.exports = {
  getConfig,
  createCheckoutSession,
  verifyPayment,
  cancelPayment,
  getMyPayments,
  handleWebhook,
};
