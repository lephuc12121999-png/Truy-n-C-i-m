import "dotenv/config";
import express from "express";
import helmet from "helmet";
import crypto from "node:crypto";
import { pool } from "./db.js";
import { verifySePaySignature, processSePayTransaction, getPlanPrice } from "./sepay.js";

const app = express();
app.use(helmet());
app.use(express.static("public"));

// SePay HMAC signs the exact raw request body. Do not put express.json() before this route.
app.post("/webhook/sepay", express.raw({ type: "application/json" }), async (req, res) => {
  if (!verifySePaySignature(req)) {
    return res.status(401).json({ success: false, message: "Invalid signature" });
  }

  let payload;
  try {
    payload = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.status(400).json({ success: false, message: "Invalid JSON" });
  }

  try {
    const result = await processSePayTransaction(payload);
    return res.status(200).json({ success: true, result });
  } catch (error) {
    console.error("SePay webhook processing failed:", error);
    // Non-2xx lets SePay retry; inspect logs before replay/reconciliation.
    return res.status(500).json({ success: false });
  }
});

app.use(express.json({ limit: "1mb" }));

// Development scaffold only: protect this endpoint with real user authentication
// before exposing it to customers.
app.post("/api/orders", async (req, res) => {
  const userId = Number(req.body.userId);
  const planCode = String(req.body.planCode || "");
  const amount = getPlanPrice(planCode);

  if (!Number.isSafeInteger(userId) || userId <= 0 || !amount) {
    return res.status(400).json({ error: "Invalid user or plan" });
  }

  const paymentCode = `COIAM${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
  const orderCode = `CA-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  try {
    const [result] = await pool.execute(
      `INSERT INTO orders (user_id, order_code, payment_code, plan_code, amount)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, orderCode, paymentCode, planCode, amount]
    );

    const bank = process.env.PAYMENT_BANK_CODE;
    const account = process.env.PAYMENT_ACCOUNT_NUMBER;
    const accountName = process.env.PAYMENT_ACCOUNT_NAME;
    if (!bank || !account) {
      return res.status(503).json({ error: "Payment bank details are not configured" });
    }

    const qrUrl = new URL("https://vietqr.app/img");
    qrUrl.searchParams.set("acc", account);
    qrUrl.searchParams.set("bank", bank);
    qrUrl.searchParams.set("amount", String(amount));
    qrUrl.searchParams.set("des", paymentCode);
    if (accountName) qrUrl.searchParams.set("name", accountName);

    return res.status(201).json({
      orderId: result.insertId,
      orderCode,
      paymentCode,
      amount,
      qrUrl: qrUrl.toString(),
      status: "pending"
    });
  } catch (error) {
    console.error("Create order failed:", error);
    return res.status(500).json({ error: "Could not create order" });
  }
});

app.get("/health", (_req, res) => res.json({ ok: true }));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Truyen Coi Am server listening on ${port}`));
