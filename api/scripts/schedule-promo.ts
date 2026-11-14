// Weekly promo SMS cron on Locci Scheduler (the console works too, see README).
//   bun run promo:schedule              create (or reuse) the task
//   bun run promo:schedule --trigger    fire it now, outside the schedule
//   bun run promo:schedule --history    show past executions
//   bun run promo:schedule --delete     remove it
// Env (.locci-functions.prod.env, then .locci-functions.env): LOCCI_TOKEN, LOCCI_SCHEDULER_URL,
// PROMO_WEBHOOK_URL, WEBHOOK_SECRET, WEBHOOK_BASIC_USER, WEBHOOK_BASIC_PASS,
// PROMO_AUTH=hmac|basic|header (default hmac).
import { config } from "dotenv";
import { LocciScheduler } from "@locci/scheduler";

// The task targets the deployed function, so its production secrets win:
// .locci-functions.prod.env first (WEBHOOK_SECRET, PROMO_WEBHOOK_URL, ...),
// then .locci-functions.env for anything else (dotenv never overwrites).
config({ path: ".locci-functions.prod.env" });
config({ path: ".locci-functions.env" });
const env = process.env;
const NAME = "quick-store-weekly-promo-sms";
const need = (k: string) => {
  if (!env[k]) throw new Error(`${k} is not set in .locci-functions.env`);
  return env[k]!;
};

const scheduler = new LocciScheduler({
  baseUrl: env.LOCCI_SCHEDULER_URL || "https://scheduler.locci.cloud",
  apiToken: need("LOCCI_TOKEN"),
});

async function findTask() {
  const tasks = (await scheduler.listTasks()) as unknown as { id: string; name: string }[] | { tasks: { id: string; name: string }[] };
  const list = Array.isArray(tasks) ? tasks : (tasks.tasks ?? []);
  return list.find((t) => t.name === NAME) ?? null;
}

const arg = process.argv[2] ?? "";
const existing = await findTask();

if (arg === "--trigger" || arg === "--history" || arg === "--delete") {
  if (!existing) throw new Error(`no task named ${NAME}; run without flags first`);
  if (arg === "--trigger") {
    await scheduler.triggerTask(existing.id);
    console.log(`triggered ${existing.id}. Check the admin Promo SMS tab or --history.`);
  } else if (arg === "--history") {
    console.log(JSON.stringify(await scheduler.getTaskHistory(existing.id), null, 2));
  } else {
    await scheduler.deleteTask(existing.id);
    console.log(`deleted ${existing.id}`);
  }
  process.exit(0);
}

if (existing) {
  console.log(`task already exists: ${existing.id} (${NAME}). Use --trigger, --history or --delete.`);
  process.exit(0);
}

// How the scheduler proves itself to the webhook. All three are accepted by
// api/src/promo.ts; hmac is the strongest (body is signed, nothing reusable
// travels in the request).
const mode = env.PROMO_AUTH || "hmac";
const auth =
  mode === "basic"
    ? {
        authentication: {
          type: "basicAuth" as const,
          basicAuth: { username: need("WEBHOOK_BASIC_USER"), password: need("WEBHOOK_BASIC_PASS") },
        },
      }
    : mode === "header"
      ? { headers: { "X-Webhook-Secret": need("WEBHOOK_SECRET") } }
      : { webhookSecret: need("WEBHOOK_SECRET") };

const task = await scheduler.scheduleRecurring({
  name: NAME,
  description: "Texts this week's Quick Store promo prices to opted-in customers",
  webhook: {
    url: need("PROMO_WEBHOOK_URL"),
    method: "POST",
    payload: { source: "locci-scheduler", job: "weekly-promo-sms" },
    timeoutSeconds: 60,
    ...auth,
  },
  // Mondays 09:00 Nairobi time
  cronExpression: "0 9 * * 1",
  timezone: "Africa/Nairobi",
});
console.log(`created ${(task as { id: string }).id} (${NAME}), auth=${mode}, cron "0 9 * * 1" Africa/Nairobi`);
