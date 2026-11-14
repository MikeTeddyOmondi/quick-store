// Small crypto helpers built on Web Crypto (crypto.subtle), which the
// StarlingMonkey runtime provides inside the WASM component.

const enc = new TextEncoder();

export function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compare two strings without an early exit on the first mismatch. */
export function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(input)));
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

// Demo-grade password hashing: salted SHA-256, stretched. Format: s1$<salt>$<hex>.
// Kept low on purpose: the function runs under a fuel budget per request.
const ROUNDS = 200;

async function stretch(salt: string, password: string): Promise<string> {
  let h = await sha256Hex(`${salt}:${password}`);
  for (let i = 1; i < ROUNDS; i++) h = await sha256Hex(`${salt}:${h}`);
  return h;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomUUID().replace(/-/g, "");
  return `s1$${salt}$${await stretch(salt, password)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [v, salt, hash] = stored.split("$");
  if (v !== "s1" || !salt || !hash) return false;
  return safeEqual(await stretch(salt, password), hash);
}

/** Decode `Authorization: Basic base64(user:pass)`. */
export function parseBasic(header: string | undefined | null): { user: string; pass: string } | null {
  if (!header || !header.startsWith("Basic ")) return null;
  try {
    const raw = atob(header.slice(6).trim());
    const i = raw.indexOf(":");
    if (i < 0) return null;
    return { user: raw.slice(0, i), pass: raw.slice(i + 1) };
  } catch {
    return null;
  }
}

/**
 * Kenyan mobile numbers to the 2547XXXXXXXX / 2541XXXXXXXX form Ujumbe wants.
 * Accepts 07.., 01.., 7.., 1.., +254.., 254... Returns null when not valid.
 */
export function normaliseKePhone(input: string): string | null {
  let d = (input || "").replace(/[^\d]/g, "");
  if (d.startsWith("254")) d = d.slice(3);
  else if (d.startsWith("0")) d = d.slice(1);
  if (!/^[17]\d{8}$/.test(d)) return null;
  return `254${d}`;
}
