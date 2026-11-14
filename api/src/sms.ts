// Ujumbe SMS. Primary path is the ujumbe-sms-client package. It is built on
// axios; inside the WASM runtime there is no XHR or Node http, so axios can
// only use its fetch adapter. If the package fails before Ujumbe answers
// (a network/adapter error, no HTTP status), we post the same payload with a
// plain fetch. An error that carries an HTTP status came from Ujumbe itself and
// is returned as-is, so a message is never sent twice.
//
// SMS_CLIENT=fetch skips the package entirely.
// Outbound host must be in locci-functions.toml [network] allowed_hosts.

import { UjumbeSmsClient } from "ujumbe-sms-client";
import { cfg } from "./cfg";

export type SmsResult = { ok: boolean; via: "package" | "fetch"; response: unknown; error?: string };

// Accept both UJUMBE_* and UJUMBESMS_* names.
const apiKey = () => cfg("UJUMBE_API_KEY") || cfg("UJUMBESMS_API_KEY");
const account = () => cfg("UJUMBE_EMAIL") || cfg("UJUMBESMS_EMAIL");

export function smsConfigured(): boolean {
  return Boolean(apiKey() && account());
}

async function viaFetch(numbers: string, message: string, sender: string): Promise<SmsResult> {
  const base = cfg("UJUMBE_BASE_URL", "https://ujumbesms.co.ke").replace(/\/+$/, "");
  const res = await fetch(`${base}/api/messaging`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Authorization": apiKey(),
      email: account(),
    },
    body: JSON.stringify({ data: [{ message_bag: { numbers, message, sender } }] }),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* keep raw text */
  }
  return { ok: res.ok, via: "fetch", response: body, error: res.ok ? undefined : `HTTP ${res.status}` };
}

// Ujumbe answers HTTP 200 even when it refuses a message, e.g.
// {"status":{"code":"1004","type":"error","description":"Authentication error."}}
function ujumbeError(body: unknown): string | null {
  const st = (body as { status?: { type?: string; code?: string; description?: string } } | null)?.status;
  if (st && String(st.type).toLowerCase() === "error") return `${st.code ?? ""} ${st.description ?? "Ujumbe error"}`.trim();
  return null;
}

export async function sendSms(numbers: string[], message: string): Promise<SmsResult> {
  const r = await sendRaw(numbers, message);
  const apiErr = r.ok ? ujumbeError(r.response) : null;
  return apiErr ? { ...r, ok: false, error: apiErr } : r;
}

async function sendRaw(numbers: string[], message: string): Promise<SmsResult> {
  const sender = cfg("UJUMBE_SENDER", "UjumbeSMS");
  const csv = numbers.join(",");
  if (cfg("SMS_CLIENT") === "fetch") return viaFetch(csv, message, sender);

  try {
    const client = new UjumbeSmsClient({
      apiKey: apiKey(),
      email: account(),
      baseUrl: cfg("UJUMBE_BASE_URL", "https://ujumbesms.co.ke"),
    });
    const response = await client.sendSingleMessage(csv, message, sender);
    return { ok: true, via: "package", response };
  } catch (e) {
    const err = e as { message?: string; statusCode?: number };
    if (err && typeof err.statusCode === "number") {
      return { ok: false, via: "package", response: null, error: `${err.statusCode}: ${err.message}` };
    }
    console.log(`ujumbe-sms-client failed before reaching Ujumbe (${err?.message}); retrying with fetch`);
    const r = await viaFetch(csv, message, sender);
    const apiErr = ujumbeError(r.response);
    return {
      ...r,
      ok: r.ok && !apiErr,
      error: r.error ?? apiErr ?? undefined,
      response: { packageError: err?.message ?? String(e), result: r.response },
    };
  }
}
