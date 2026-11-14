// Drizzle over the Locci SQL host (same approach as ../todos-api), plus a
// param adapter for what the host can carry.
//
// The host binds every param as TEXT and has no null param. Postgres will not
// implicitly turn text into integer, so `price = $1` or `INSERT ... (stock)`
// would fail. prepare() rewrites each placeholder by the JS type of its value:
//   integer -> $n::int8   (int8 -> int4 is an assignment cast; compares fine)
//   float   -> $n::float8
//   boolean -> $n::boolean
//   null    -> NULL literal (param dropped, later ones renumbered)
//   string  -> $n         (text)
// Rows come back as objects; pg-proxy wants positional arrays, so we map with
// Object.values(). That relies on column order, so never select two columns
// with the same name in one query.

import { drizzle } from "drizzle-orm/pg-proxy";
import { sql as locciSql } from "@locci/functions";
import * as schema from "./schema";

const DB = "primary"; // must match [[databases]] name in locci-functions.toml

export function prepare(sqlText: string, params: unknown[]): { text: string; args: string[] } {
  const args: string[] = [];
  const map = new Map<number, string>();
  params.forEach((p, i) => {
    if (p === null || p === undefined) {
      map.set(i + 1, "NULL");
      return;
    }
    let value: string;
    let cast = "";
    if (typeof p === "number") {
      value = String(p);
      cast = Number.isInteger(p) ? "::int8" : "::float8";
    } else if (typeof p === "boolean") {
      value = p ? "true" : "false";
      cast = "::boolean";
    } else if (typeof p === "object") {
      value = JSON.stringify(p);
    } else {
      value = String(p);
    }
    args.push(value);
    map.set(i + 1, `$${args.length}${cast}`);
  });
  const text = sqlText.replace(/\$(\d+)(?!\d)/g, (m, n) => map.get(Number(n)) ?? m);
  return { text, args };
}

export const db = drizzle(
  async (sqlText, params, _method) => {
    const { text, args } = prepare(sqlText, params);
    const rows = await locciSql.query(DB, text, args);
    return {
      rows: (rows as Record<string, unknown>[]).map((r) => Object.values(r)),
    };
  },
  { schema },
);
