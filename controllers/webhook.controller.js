const crypto = require("crypto");
const PendingTopup = require("../models/pendingTopup.model");
const WalletTransaction = require("../models/walletTransaction.model");
const User = require("../models/user.model");
const Wallet = require("../models/wallet.model");

exports.handlePaystackWebhook = async (req, res) => {
  const paystackSignature = req.headers["x-paystack-signature"];
  const secret = process.env.PAYSTACK_SECRET_KEY;

  const hash = crypto.createHmac("sha512", secret)
    .update(JSON.stringify(req.body))
    .digest("hex");

  if (hash !== paystackSignature) {
    return res.status(401).send("Invalid signature");
  }

  const event = req.body;

  if (event.event === "charge.success") {
    const data = event.data;
    const reference = data.reference;

    try {
      const topup = await PendingTopup.findOne({ reference, status: "pending" });
      if (!topup) return res.status(404).send("Topup already handled or not found");

      const user = await User.findById(topup.userId);
      if (!user) return res.status(404).send("User not found");

      // Optional: Update user.wallet if you still use it
user.wallet = (user.wallet || 0) + topup.amount;
await user.save();

// ✅ Update actual Wallet collection too
let wallet = await Wallet.findOne({ user: user._id });
if (!wallet) {
  wallet = await Wallet.create({ user: user._id, balance: topup.amount });
} else {
  wallet.balance += topup.amount;
  await wallet.save();
}


      await WalletTransaction.create({
        userId: user._id,
        amount: topup.amount,
        type: "credit",
        reference,
        gateway: "paystack",
        meta: {
          channel: data.channel,
          currency: data.currency,
          paid_at: data.paid_at,
          customer_email: data.customer.email,
        }
      });

      const {
  sendWalletTopupSuccessEmail,
} = require("../services/notification.service");

// ... inside the success block, AFTER wallet has been credited:

await sendWalletTopupSuccessEmail({
  userId: pendingTopup.userId,
  amount: pendingTopup.amount,
  reference: pendingTopup.reference,
});


      topup.status = "successful";
      await topup.save();

      return res.sendStatus(200);
    } catch (err) {
      console.error("Webhook error:", err.message);
      return res.sendStatus(500);
    }
  }

  return res.sendStatus(200);
};

