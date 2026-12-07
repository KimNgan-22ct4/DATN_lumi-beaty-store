/**
 * Nhập dữ liệu ban đầu (backend/seed-data/lumi-data.sql) vào database trống khi deploy lần đầu.
 * Chạy sau "prisma migrate deploy". Bỏ qua nếu không có file dữ liệu hoặc bảng products đã có dữ liệu.
 *
 * File dữ liệu xuất bằng pg_dump --data-only nên thứ tự dòng không theo khóa ngoại (bảng categories tự tham chiếu).
 * Vì vậy tạm gỡ các khóa ngoại, nhập dữ liệu, rồi tạo lại khóa ngoại, tất cả trong một transaction.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "seed-data", "lumi-data.sql");
if (!fs.existsSync(file)) {
  console.log("[import-data] Không có file dữ liệu, bỏ qua.");
  process.exit(0);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const { rows } = await client.query("SELECT count(*)::int AS n FROM products");
  if (rows[0].n > 0) {
    console.log(`[import-data] Database đã có ${rows[0].n} sản phẩm, bỏ qua.`);
  } else {
    const sql = fs.readFileSync(file, "utf8");
    const { rows: fks } = await client.query(`
      SELECT conrelid::regclass::text AS tbl, conname, pg_get_constraintdef(oid) AS def
      FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace`);
    await client.query("BEGIN");
    for (const fk of fks) await client.query(`ALTER TABLE ${fk.tbl} DROP CONSTRAINT "${fk.conname}"`);
    await client.query(sql);
    await client.query("SET search_path TO public");
    for (const fk of fks) await client.query(`ALTER TABLE ${fk.tbl} ADD CONSTRAINT "${fk.conname}" ${fk.def}`);
    await client.query("COMMIT");
    const { rows: after } = await client.query("SELECT count(*)::int AS n FROM products");
    console.log(`[import-data] Đã nhập dữ liệu: ${after[0].n} sản phẩm, ${fks.length} khóa ngoại được tạo lại.`);
  }
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("[import-data] Lỗi khi nhập dữ liệu:", err.message);
  process.exit(1);
} finally {
  await client.end();
}
