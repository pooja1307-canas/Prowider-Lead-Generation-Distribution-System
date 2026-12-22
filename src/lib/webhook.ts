import { createHmac, timingSafeEqual } from "node:crypto";

export function signWebhook(rawBody: string, secret = process.env.WEBHOOK_SECRET ?? "") {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}
export function verifyWebhook(rawBody: string, signature: string, secret = process.env.WEBHOOK_SECRET ?? "") {
  if (!secret || !signature) return false;
  const expected = Buffer.from(signWebhook(rawBody, secret), "hex");
  let received: Buffer;
  try { received = Buffer.from(signature, "hex"); } catch { return false; }
  return received.length === expected.length && timingSafeEqual(received, expected);
}