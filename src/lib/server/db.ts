import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { env } from "./env";

declare global {
  var __mmpDb: Database.Database | undefined;
}

function open(): Database.Database {
  const file = path.resolve(env.databasePath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id               TEXT PRIMARY KEY,
      provider_key     TEXT NOT NULL,
      provider_code    TEXT NOT NULL,
      provider_name    TEXT NOT NULL,
      account_number   TEXT NOT NULL,
      amount_cents     INTEGER NOT NULL,
      fee_cents        INTEGER NOT NULL,
      total_cents      INTEGER NOT NULL,
      customer_mobile  TEXT NOT NULL,
      customer_name    TEXT,
      customer_email   TEXT,
      status           TEXT NOT NULL,
      checkout_id      TEXT,
      payment_id       TEXT,
      zreload_ref      TEXT,
      zreload_code     INTEGER,
      zreload_message  TEXT,
      zreload_raw      TEXT,
      attempts         INTEGER NOT NULL DEFAULT 0,
      note             TEXT,
      client_ip        TEXT,
      created_at       TEXT NOT NULL,
      updated_at       TEXT NOT NULL,
      paid_at          TEXT,
      completed_at     TEXT
    );
    CREATE INDEX IF NOT EXISTS orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS orders_mobile ON orders(customer_mobile);
  `);
  return db;
}

export function db(): Database.Database {
  if (!globalThis.__mmpDb) globalThis.__mmpDb = open();
  return globalThis.__mmpDb;
}
