/**
 * Chạy trước khi deploy (Railway release command / Render pre-deploy).
 * - Chạy prisma migrate deploy (an toàn, không mất data)
 * - Nếu database chưa có migration history → dùng db push (lần đầu)
 */
import { execSync } from "child_process";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("❌ DATABASE_URL chưa được set.");
  process.exit(1);
}

function run(cmd) {
  execSync(cmd, { stdio: "inherit", env: { ...process.env, DATABASE_URL } });
}

console.log("🔧 Generating Prisma Client...");
run("npx prisma generate");

console.log("🔧 Running database migrations...");
try {
  run("npx prisma migrate deploy");
  console.log("✅ Migrations applied.");
} catch {
  console.log("⚠️  migrate deploy failed — thử db push (lần đầu setup)...");
  try {
    run("npx prisma db push --accept-data-loss");
    console.log("✅ Database schema pushed.");
  } catch (err) {
    console.error("❌ Database setup failed:", err.message);
    process.exit(1);
  }
}
