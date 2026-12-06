// Creates .env.local with safe test settings, so the site runs on your computer.
// Usage: npm run setup
import fs from "node:fs";
import crypto from "node:crypto";

const file = ".env.local";
if (fs.existsSync(file)) {
  console.log("\n.env.local already exists, nothing changed.");
  console.log("To start again, delete .env.local and run: npm run setup\n");
  process.exit(0);
}

const adminPassword = "Admin-" + crypto.randomBytes(4).toString("hex");
const content = `# Test settings for running on your own computer. Created by "npm run setup".
SITE_URL=http://localhost:3000

# Put your Payments.lk sandbox key here (Payments.lk dashboard > Developers).
# Without it, every page works but the Pay button can't open the card page.
PAYMENTS_LK_SECRET_KEY=sk_test_PUT_YOUR_KEY_HERE
PAYMENTS_LK_WEBHOOK_SECRET=whsec_not_needed_on_your_computer

# Test mode: no real reloads are sent.
ZRELOAD_USERNAME=test
ZRELOAD_API_KEY=test
ZRELOAD_MOCK=true

SERVICE_FEE_LKR=0
# Your local PostgreSQL. Create the database first (createdb mymiraclepay), put your password here,
# then run: pnpm db:migrate
DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/mymiraclepay

# etabets connector. Use the same secret in etabets' MMP_API_SECRET.
ETABETS_API_SECRET=${crypto.randomBytes(32).toString("hex")}
ETABETS_NOTIFY_URL=http://localhost:5000/mmp/notify

ADMIN_PASSWORD=${adminPassword}
SESSION_SECRET=${crypto.randomBytes(32).toString("hex")}
`;
fs.writeFileSync(file, content);
console.log("\n✔ Settings created (.env.local)");
console.log("  Admin password: " + adminPassword);
console.log("\nNext: put your Postgres password in DATABASE_URL in .env.local, then run:  pnpm db:migrate  and  pnpm dev");
console.log("Then open http://localhost:3000 in your browser.\n");
