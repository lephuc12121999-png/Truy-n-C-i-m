import crypto from "node:crypto";
import { pool } from "./db.js";

const MONTHLY_PRICE = 39000;
const YEARLY_PRICE = 299000;

function safeEqual(a, b) {
  const aa = Buffer.from(a || "", "utf8");
  const bb = Buffer.from(b || "", "utf8");
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

export function verifySePaySignature(req) {
  const secret = process.env.SEPAY_WEBHOOK_SECRET;
  const signature = req.get("X-SePay-Signature") || "";
  const timestamp = req.get("X-SePay-Timestamp") || "";

  if (!secret || !signature || !timestamp) return false;

  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;

  // Reject old/future signed requests to reduce replay risk.
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > 300) return false;

  const digest = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.`)
    .update(req.body)
    .digest("hex");

  return safeEqual(signature, `sha256=${digest}`);
}

export async function processSePayTransaction(payload) {
  const sepayId = Number(payload.id);
  if (!Number.isSafeInteger(sepayId) || sepayId <= 0) {
    throw new Error("Invalid SePay transaction id");
  }

  const transferType = String(payload.transferType || "").toLowerCase();
  const amount = Number(payload.transferAmount || 0);
  const content = String(payload.content || "");
  const accountNumber = String(payload.accountNumber || "");

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Unique sepay_id makes repeated webhook deliveries idempotent.
    const [insert] = await conn.execute(
      `INSERT IGNORE INTO sepay_transactions
       (sepay_id, transfer_type, transfer_amount, account_number, content,
        reference_code, processing_status, raw_payload)
       VALUES (?, ?, ?, ?, ?, ?, 'ignored', ?)`,
      [
        sepayId, transferType, amount, accountNumber, content,
        payload.referenceCode || null, JSON.stringify(payload)
      ]
    );

    if (insert.affectedRows === 0) {
      await conn.commit();
      return { duplicate: true };
    }

    if (transferType !== "in" || amount <= 0) {
      await conn.commit();
      return { ignored: true };
    }

    // Payment code is random per order; match exact code as a token in bank content.
    const [orders] = await conn.execute(
      `SELECT * FROM orders
       WHERE status = 'pending' AND ? LIKE CONCAT('%', payment_code, '%')
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [content]
    );

    if (!orders.length) {
      await conn.execute(
        `UPDATE sepay_transactions SET processing_status='unmatched'
         WHERE sepay_id=?`,
        [sepayId]
      );
      await conn.commit();
      return { unmatched: true };
    }

    const order = orders[0];
    if (amount !== Number(order.amount)) {
      await conn.execute(
        `UPDATE sepay_transactions
         SET order_id=?, processing_status='amount_mismatch'
         WHERE sepay_id=?`,
        [order.id, sepayId]
      );
      await conn.execute(
        `UPDATE orders SET status='review' WHERE id=?`,
        [order.id]
      );
      await conn.commit();
      return { amountMismatch: true };
    }

    const days = order.plan_code === "vip_year" ? 365 : 30;

    // Extend from the later of now or the user's current VIP expiry.
    await conn.execute(
      `UPDATE users
       SET vip_expires_at = DATE_ADD(
         GREATEST(COALESCE(vip_expires_at, UTC_TIMESTAMP()), UTC_TIMESTAMP()),
         INTERVAL ? DAY
       )
       WHERE id=?`,
      [days, order.user_id]
    );

    await conn.execute(
      `UPDATE orders
       SET status='paid', paid_at=UTC_TIMESTAMP(),
           expires_at=DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? DAY)
       WHERE id=? AND status='pending'`,
      [days, order.id]
    );

    await conn.execute(
      `UPDATE sepay_transactions
       SET order_id=?, processing_status='matched'
       WHERE sepay_id=?`,
      [order.id, sepayId]
    );

    await conn.commit();
    return { paid: true, orderCode: order.order_code };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export function getPlanPrice(planCode) {
  if (planCode === "vip_month") return MONTHLY_PRICE;
  if (planCode === "vip_year") return YEARLY_PRICE;
  return null;
}
