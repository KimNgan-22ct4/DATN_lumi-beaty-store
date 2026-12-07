import { readFile } from "fs/promises";
import path from "path";

// Phục vụ ảnh tải lên nằm trong ổ bền DATA_DIR/uploads (xem lib/media.ts). URL /uploads/... được rewrite về đây.
const TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const dataDir = process.env.DATA_DIR?.trim();
  const { path: parts } = await ctx.params;
  const root = dataDir ? path.join(dataDir, "uploads") : "";
  const file = root ? path.join(root, ...parts) : "";
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!root || !type || !file.startsWith(root + path.sep)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const data = await readFile(file);
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
