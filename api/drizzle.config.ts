import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";

config({ path: ".locci-functions.env" });

// `bun run db:generate` writes SQL migrations from src/schema.ts into
// ./migrations; `bun run db:migrate` applies them to DATABASE_URL. For the
// managed database use its external (Ingress) URL with ?sslmode=require.
export default defineConfig({
  schema: "./src/schema.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? process.env.LOCCI_FUNCTIONS_DB_PRIMARY_URL!,
  },
});
