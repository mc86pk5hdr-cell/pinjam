import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, bookingsTable, paymentsTable } from "@workspace/db";
import {
  createPaymentFormData,
  verifyCallbackSignature,
  getCybersourceConfig,
  getBaseUrl,
} from "../lib/cybersource";
import { processPayment } from "../lib/payment";
import { z } from "zod";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

async function getAuthedUserId(
  authHeader: string | undefined
): Promise<string | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    const r = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: supabaseKey },
    });
    if (!r.ok) return null;
    const u = (await r.json()) as { id?: string };
    return u.id ?? null;
  } catch {
    return null;
  }
}

// ─── POST /payments/pay ───────────────────────────────────────────────────────
// One-click mock payment. No card fields, no verification. Behind processPayment
// so the real CyberSource (Baiduri) gateway can be swapped in later.

const PayBody = z.object({ bookingId: z.string().min(1) });

router.post("/payments/pay", async (req, res): Promise<void> => {
  const parsed = PayBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const authedUserId = await getAuthedUserId(req.headers.authorization);
  if (!authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, parsed.data.bookingId));

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  if (booking.renterId !== authedUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  if (booking.status !== "pending_payment") {
    res
      .status(409)
      .json({ error: `Booking cannot be paid (status: ${booking.status})` });
    return;
  }

  if (new Date() > new Date(booking.expiresAt)) {
    await db
      .update(bookingsTable)
      .set({ status: "expired" })
      .where(eq(bookingsTable.id, booking.id));
    res.status(410).json({
      error: "Booking has expired. Please create a new booking.",
    });
    return;
  }

  const result = await processPayment(booking);
  req.log.info(
    { bookingId: booking.id, paymentId: result.paymentId },
    "Mock payment processed"
  );
  res.json(result);
});

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ─── POST /payments/initiate ─────────────────────────────────────────────────

const InitiatePaymentBody = z.object({
  bookingId: z.string().min(1),
  customerEmail: z.string().email(),
  customerFirstName: z.string().min(1),
  customerLastName: z.string().min(1),
});

router.post("/payments/initiate", async (req, res): Promise<void> => {
  const parsed = InitiatePaymentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { bookingId, customerEmail, customerFirstName, customerLastName } =
    parsed.data;

  const [booking] = await db
    .select()
    .from(bookingsTable)
    .where(eq(bookingsTable.id, bookingId));

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  if (booking.status !== "pending_payment") {
    res.status(409).json({
      error: `Booking cannot be paid (status: ${booking.status})`,
    });
    return;
  }

  if (new Date() > new Date(booking.expiresAt)) {
    await db
      .update(bookingsTable)
      .set({ status: "expired" })
      .where(eq(bookingsTable.id, bookingId));
    res.status(410).json({
      error: "Booking has expired. Please create a new booking.",
    });
    return;
  }

  // Cancel any previous pending payment attempts for this booking
  await db
    .update(paymentsTable)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(paymentsTable.bookingId, bookingId),
        eq(paymentsTable.status, "pending")
      )
    );

  const baseUrl = getBaseUrl();
  const paymentId = generateId();

  const formData = createPaymentFormData({
    bookingId,
    amount: String(booking.totalAmount),
    currency: booking.currency,
    customerEmail,
    customerFirstName,
    customerLastName,
    successUrl: `${baseUrl}/api/payments/receipt`,
    cancelUrl: `${baseUrl}/api/payments/cancel-page`,
    callbackUrl: `${baseUrl}/api/payments/callback`,
  });

  // Persist form fields so the redirect page can serve them
  await db.insert(paymentsTable).values({
    id: paymentId,
    bookingId,
    merchantReference: formData.merchantReference,
    transactionUuid: formData.transactionUuid,
    amount: String(booking.totalAmount),
    currency: booking.currency,
    status: "pending",
    formFieldsJson: JSON.stringify({
      endpoint: formData.endpoint,
      fields: formData.fields,
    }),
  });

  const redirectUrl = `${baseUrl}/api/payments/redirect/${paymentId}`;

  req.log.info({ paymentId, bookingId }, "Payment session created");
  res.json({ paymentId, redirectUrl });
});

// ─── GET /payments/redirect/:paymentId ───────────────────────────────────────
// Serves a self-submitting HTML form that POSTs to Cybersource

router.get(
  "/payments/redirect/:paymentId",
  async (req, res): Promise<void> => {
    const paymentId = Array.isArray(req.params.paymentId)
      ? req.params.paymentId[0]
      : req.params.paymentId;

    const [payment] = await db
      .select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, paymentId));

    if (!payment || !payment.formFieldsJson) {
      res
        .status(404)
        .send(
          "<h2 style='font-family:sans-serif;text-align:center;margin-top:40px'>Payment session not found or expired.</h2>"
        );
      return;
    }

    if (payment.status !== "pending") {
      res
        .status(409)
        .send(
          "<h2 style='font-family:sans-serif;text-align:center;margin-top:40px'>This payment session is no longer active.</h2>"
        );
      return;
    }

    const { endpoint, fields } = JSON.parse(payment.formFieldsJson) as {
      endpoint: string;
      fields: Record<string, string>;
    };

    const hiddenInputs = Object.entries(fields)
      .map(
        ([name, value]) =>
          `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`
      )
      .join("\n    ");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Redirecting to secure payment...</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #f8fafc; }
    .card { background: white; border-radius: 20px; padding: 48px 32px; text-align: center; box-shadow: 0 4px 24px rgba(0,0,0,0.08); max-width: 380px; width: 90%; }
    .spinner { width: 48px; height: 48px; border: 3px solid #e2e8f0; border-top-color: #1A56DB; border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto 24px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    h2 { font-size: 18px; color: #0f172a; margin-bottom: 8px; font-weight: 600; }
    p { color: #64748b; font-size: 14px; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="card">
    <div class="spinner"></div>
    <h2>Connecting to secure payment...</h2>
    <p>Please wait. You will be redirected to Visa/Mastercard secure checkout shortly.</p>
    <form id="csForm" method="POST" action="${escapeHtml(endpoint)}">
      ${hiddenInputs}
    </form>
  </div>
  <script>
    document.getElementById('csForm').submit();
  </script>
</body>
</html>`;

    res.setHeader("Content-Type", "text/html");
    res.send(html);
  }
);

// ─── POST /payments/callback ──────────────────────────────────────────────────
// Cybersource server-to-server notification (backoffice post)

router.post("/payments/callback", async (req, res): Promise<void> => {
  const data = req.body as Record<string, string>;

  req.log.info(
    { decision: data.decision, reference: data.req_reference_number },
    "Cybersource callback received"
  );

  // Verify HMAC signature to ensure request is from Cybersource
  try {
    const config = getCybersourceConfig();
    if (!verifyCallbackSignature(data, config.secretKey)) {
      req.log.warn(
        { reference: data.req_reference_number },
        "Cybersource callback signature verification FAILED"
      );
      res.status(400).json({ error: "Invalid signature" });
      return;
    }
  } catch (err) {
    req.log.error({ err }, "Cybersource config error during callback");
    // Still respond 200 so Cybersource doesn't retry indefinitely
    res.status(200).send("CONFIG_ERROR");
    return;
  }

  const bookingId = data.req_merchant_defined_data1;
  const decision = (data.decision ?? "").toUpperCase();
  const transactionId = data.transaction_id;
  const transactionUuid = data.req_transaction_uuid ?? "";

  if (!bookingId) {
    req.log.warn("Cybersource callback missing bookingId");
    res.status(200).send("OK");
    return;
  }

  // Find the matching payment record by transaction UUID (idempotency guard)
  const [payment] = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.transactionUuid, transactionUuid));

  const newPaymentStatus =
    decision === "ACCEPT"
      ? "accepted"
      : decision === "REVIEW"
        ? "review"
        : decision === "CANCEL"
          ? "cancelled"
          : "declined";

  if (payment) {
    // Guard against duplicate callbacks
    if (payment.status !== "pending") {
      req.log.info(
        { paymentId: payment.id, status: payment.status },
        "Duplicate Cybersource callback ignored"
      );
      res.status(200).send("OK");
      return;
    }

    await db
      .update(paymentsTable)
      .set({
        cybersourceTransactionId: transactionId,
        decision,
        reasonCode: data.reason_code,
        authCode: data.auth_code,
        status: newPaymentStatus,
        callbackPayload: JSON.stringify(data),
      })
      .where(eq(paymentsTable.id, payment.id));
  }

  if (decision === "ACCEPT" || decision === "REVIEW") {
    await db
      .update(bookingsTable)
      .set({ status: "confirmed", paymentReference: transactionId })
      .where(eq(bookingsTable.id, bookingId));
    req.log.info({ bookingId, transactionId }, "Booking confirmed via payment");
  } else {
    // Only cancel if still pending — avoid overwriting a confirmed booking
    await db
      .update(bookingsTable)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(bookingsTable.id, bookingId),
          eq(bookingsTable.status, "pending_payment")
        )
      );
    req.log.info(
      { bookingId, decision },
      "Booking cancelled after payment failure"
    );
  }

  res.status(200).send("OK");
});

// ─── POST /payments/receipt ───────────────────────────────────────────────────
// Cybersource redirects the customer's browser here after successful payment

router.post("/payments/receipt", async (req, res): Promise<void> => {
  const data = req.body as Record<string, string>;
  const bookingId = data.req_merchant_defined_data1 ?? "";
  const decision = (data.decision ?? "").toUpperCase();
  const isSuccess = decision === "ACCEPT" || decision === "REVIEW";

  res.setHeader("Content-Type", "text/html");
  res.send(
    buildResultPage({
      success: isSuccess,
      title: isSuccess ? "Payment Successful!" : "Payment Declined",
      message: isSuccess
        ? "Your booking is confirmed. Tap below to return to the app."
        : `Your payment was declined (${data.reason_code ?? "unknown"}). Please try again.`,
      deepLink: `mobile://payment/result?status=${isSuccess ? "success" : "declined"}&bookingId=${encodeURIComponent(bookingId)}`,
    })
  );
});

// GET fallback — some configurations use GET redirects
router.get("/payments/receipt", async (req, res): Promise<void> => {
  const bookingId = (req.query.bookingId as string) ?? "";
  res.setHeader("Content-Type", "text/html");
  res.send(
    buildResultPage({
      success: true,
      title: "Payment Successful!",
      message: "Your booking is confirmed. Tap below to return to the app.",
      deepLink: `mobile://payment/result?status=success&bookingId=${encodeURIComponent(bookingId)}`,
    })
  );
});

// ─── POST /payments/cancel-page ───────────────────────────────────────────────
// Cybersource redirects here when the customer cancels

router.post("/payments/cancel-page", async (req, res): Promise<void> => {
  const data = req.body as Record<string, string>;
  const bookingId = data.req_merchant_defined_data1 ?? "";

  res.setHeader("Content-Type", "text/html");
  res.send(
    buildResultPage({
      success: false,
      title: "Payment Cancelled",
      message:
        "You cancelled the payment. Your booking has not been confirmed.",
      deepLink: `mobile://payment/result?status=cancelled&bookingId=${encodeURIComponent(bookingId)}`,
    })
  );
});

router.get("/payments/cancel-page", async (req, res): Promise<void> => {
  const bookingId = (req.query.bookingId as string) ?? "";
  res.setHeader("Content-Type", "text/html");
  res.send(
    buildResultPage({
      success: false,
      title: "Payment Cancelled",
      message:
        "You cancelled the payment. Your booking has not been confirmed.",
      deepLink: `mobile://payment/result?status=cancelled&bookingId=${encodeURIComponent(bookingId)}`,
    })
  );
});

// ─── HTML helpers ─────────────────────────────────────────────────────────────

interface ResultPageOptions {
  success: boolean;
  title: string;
  message: string;
  deepLink: string;
}

function buildResultPage(opts: ResultPageOptions): string {
  const color = opts.success ? "#10B981" : "#EF4444";
  const bgColor = opts.success ? "#ECFDF5" : "#FEF2F2";
  const icon = opts.success ? "✓" : "✗";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(opts.title)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #f8fafc; padding: 20px; }
    .card { background: white; border-radius: 20px; padding: 48px 32px; text-align: center; box-shadow: 0 4px 24px rgba(0,0,0,0.08); max-width: 380px; width: 100%; }
    .icon { width: 80px; height: 80px; border-radius: 40px; background: ${bgColor}; display: flex; align-items: center; justify-content: center; margin: 0 auto 28px; font-size: 36px; color: ${color}; }
    h2 { font-size: 22px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }
    p { color: #64748b; font-size: 15px; line-height: 1.6; margin-bottom: 32px; }
    .btn { display: inline-block; background: ${color}; color: white; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-size: 16px; font-weight: 600; cursor: pointer; }
    .btn:hover { opacity: 0.9; }
    .countdown { font-size: 12px; color: #94a3b8; margin-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${icon}</div>
    <h2>${escapeHtml(opts.title)}</h2>
    <p>${escapeHtml(opts.message)}</p>
    <a href="${escapeHtml(opts.deepLink)}" class="btn">Return to App</a>
    <p class="countdown" id="cd">Returning automatically in 3 seconds...</p>
  </div>
  <script>
    let secs = 3;
    const cd = document.getElementById('cd');
    const interval = setInterval(() => {
      secs--;
      if (cd) cd.textContent = 'Returning automatically in ' + secs + ' second' + (secs !== 1 ? 's' : '') + '...';
      if (secs <= 0) {
        clearInterval(interval);
        window.location.href = ${JSON.stringify(opts.deepLink)};
      }
    }, 1000);
  </script>
</body>
</html>`;
}

export default router;
