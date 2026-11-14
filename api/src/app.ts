import { serve } from "@locci/functions/hono";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { cfg } from "./cfg";
import { adminRoutes } from "./routes/admin";
import { customerRoutes } from "./routes/customer";
import { publicRoutes } from "./routes/public";
import { webhookRoutes } from "./promo";
import { storageRoutes } from "./storage";

// REQUIRED: the component build resolves this symbol against the WIT world.
export { incomingHandler } from "@locci/functions/hono";

const app = new Hono();

app.use("*", logger());

// The jco Hono adapter aborts on a body-less Response ("unexpectedly missing
// resp.body"), and a CORS preflight is exactly that. Give every body-less
// reply an empty body; 204/304 become 200 because a 204 cannot carry one.
// Registered before cors() so it wraps it.
app.use("*", async (c, next) => {
  await next();
  if (c.res.body === null) {
    const status = c.res.status === 204 || c.res.status === 304 ? 200 : c.res.status;
    c.res = new Response("", { status, headers: c.res.headers });
  }
});

// The SPA is deployed separately from the function, so CORS is required.
// ALLOWED_ORIGINS is a comma-separated list; "*" (the default) allows any.
// Auth travels in the Authorization header, never cookies, so no credentials mode.
app.use(
  "*",
  cors({
    origin: (origin) => {
      const allowed = cfg("ALLOWED_ORIGINS", "*")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (allowed.includes("*")) return origin || "*";
      return allowed.includes(origin) ? origin : null;
    },
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type", "x-locci-storage-project-token", "X-Webhook-Secret"],
    maxAge: 600,
  }),
);

app.get("/", (c) => c.json({ name: "Quick Store API", runtime: "Locci Functions (WASM)", health: "/health" }));
app.get("/health", (c) => c.json({ ok: true }));

app.route("/", publicRoutes);
app.route("/", customerRoutes);
app.route("/", storageRoutes);
app.route("/", adminRoutes);
app.route("/", webhookRoutes);

app.notFound((c) => c.json({ error: "not found", path: c.req.path }, 404));
app.onError((err, c) => {
  // Drizzle wraps SQL host failures; the useful reason is on err.cause.
  const cause = (err as Error & { cause?: unknown }).cause;
  const reason = cause instanceof Error ? cause.message : cause ? String(cause) : "";
  console.error(`${c.req.method} ${c.req.path}: ${err.message.split("\n")[0]}${reason ? ` | cause: ${reason}` : ""}`);
  return c.json({ error: reason || err.message }, 500);
});

serve(app);
