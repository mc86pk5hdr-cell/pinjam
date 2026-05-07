import { createHmac } from "crypto";

export interface CybersourceConfig {
  merchantId: string;
  accessKey: string;
  profileId: string;
  secretKey: string;
  environment: "test" | "live";
}

export function getCybersourceConfig(): CybersourceConfig {
  const {
    CYBERSOURCE_MERCHANT_ID,
    CYBERSOURCE_ACCESS_KEY,
    CYBERSOURCE_PROFILE_ID,
    CYBERSOURCE_SECRET_KEY,
    CYBERSOURCE_ENVIRONMENT,
  } = process.env;

  if (
    !CYBERSOURCE_MERCHANT_ID ||
    !CYBERSOURCE_ACCESS_KEY ||
    !CYBERSOURCE_PROFILE_ID ||
    !CYBERSOURCE_SECRET_KEY
  ) {
    throw new Error(
      "Missing Cybersource credentials. Ensure CYBERSOURCE_MERCHANT_ID, " +
        "CYBERSOURCE_ACCESS_KEY, CYBERSOURCE_PROFILE_ID, and CYBERSOURCE_SECRET_KEY are set."
    );
  }

  return {
    merchantId: CYBERSOURCE_MERCHANT_ID,
    accessKey: CYBERSOURCE_ACCESS_KEY,
    profileId: CYBERSOURCE_PROFILE_ID,
    secretKey: CYBERSOURCE_SECRET_KEY,
    environment: CYBERSOURCE_ENVIRONMENT === "live" ? "live" : "test",
  };
}

export function getCybersourceEndpoint(environment: "test" | "live"): string {
  return environment === "live"
    ? "https://secureacceptance.cybersource.com/pay"
    : "https://testsecureacceptance.cybersource.com/pay";
}

export function getBaseUrl(): string {
  const domain =
    process.env.CYBERSOURCE_CALLBACK_BASE_URL || process.env.REPLIT_DEV_DOMAIN;
  if (!domain) {
    throw new Error(
      "Cannot determine callback base URL. Set CYBERSOURCE_CALLBACK_BASE_URL."
    );
  }
  return domain.startsWith("http") ? domain : `https://${domain}`;
}

function generateTransactionUuid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 11);
}

function signFields(
  fields: Record<string, string>,
  secretKey: string
): string {
  const signedNames = fields.signed_field_names.split(",");
  const dataToSign = signedNames
    .map((f) => `${f}=${fields[f] ?? ""}`)
    .join(",");
  return createHmac("sha256", secretKey).update(dataToSign).digest("base64");
}

export function verifyCallbackSignature(
  data: Record<string, string>,
  secretKey: string
): boolean {
  if (!data.signature || !data.signed_field_names) return false;
  const signedNames = data.signed_field_names.split(",");
  const dataToSign = signedNames
    .map((f) => `${f}=${data[f] ?? ""}`)
    .join(",");
  const expected = createHmac("sha256", secretKey)
    .update(dataToSign)
    .digest("base64");
  // Constant-time comparison to prevent timing attacks
  const a = Buffer.from(expected);
  const b = Buffer.from(data.signature);
  if (a.length !== b.length) return false;
  return Buffer.compare(a, b) === 0;
}

export interface PaymentFormData {
  endpoint: string;
  fields: Record<string, string>;
  transactionUuid: string;
  merchantReference: string;
}

export interface CreatePaymentParams {
  bookingId: string;
  amount: string; // e.g. "100.00"
  currency: string;
  customerEmail: string;
  customerFirstName: string;
  customerLastName: string;
  successUrl: string;
  cancelUrl: string;
  callbackUrl: string;
}

export function createPaymentFormData(
  params: CreatePaymentParams
): PaymentFormData {
  const config = getCybersourceConfig();
  const endpoint = getCybersourceEndpoint(config.environment);

  const transactionUuid = generateTransactionUuid();
  const merchantReference = `${params.bookingId}-${Date.now()}`;
  const signedDateTime = new Date().toISOString().slice(0, 19) + "Z";

  const signedFieldNames = [
    "access_key",
    "profile_id",
    "transaction_uuid",
    "signed_date_time",
    "locale",
    "transaction_type",
    "reference_number",
    "amount",
    "currency",
    "payment_method",
    "bill_to_email",
    "bill_to_forename",
    "bill_to_surname",
    "bill_to_phone",
    "bill_to_address_line1",
    "bill_to_address_city",
    "bill_to_address_country",
    "bill_to_address_state",
    "bill_to_address_postal_code",
    "override_custom_receipt_page",
    "override_custom_cancel_page",
    "override_backoffice_post_url",
    "merchant_defined_data1",
    "signed_field_names",
  ];

  const fields: Record<string, string> = {
    access_key: config.accessKey,
    profile_id: config.profileId,
    transaction_uuid: transactionUuid,
    signed_date_time: signedDateTime,
    locale: "en",
    transaction_type: "sale",
    reference_number: merchantReference,
    amount: params.amount,
    currency: params.currency,
    payment_method: "card",
    bill_to_email: params.customerEmail,
    bill_to_forename: params.customerFirstName,
    bill_to_surname: params.customerLastName,
    bill_to_phone: "0000000000",
    bill_to_address_line1: "N/A",
    bill_to_address_city: "N/A",
    bill_to_address_country: "US",
    bill_to_address_state: "CA",
    bill_to_address_postal_code: "00000",
    override_custom_receipt_page: params.successUrl,
    override_custom_cancel_page: params.cancelUrl,
    override_backoffice_post_url: params.callbackUrl,
    merchant_defined_data1: params.bookingId,
    signed_field_names: signedFieldNames.join(","),
    unsigned_field_names: "",
  };

  fields.signature = signFields(fields, config.secretKey);

  return { endpoint, fields, transactionUuid, merchantReference };
}
