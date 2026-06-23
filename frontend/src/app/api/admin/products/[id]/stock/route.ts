import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  let productId: bigint;
  try {
    productId = BigInt(id);
  } catch {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const body = await req.json() as { qty: number };
  const qty = Number(body.qty);
  if (!Number.isInteger(qty) || qty < 0) {
    return NextResponse.json({ error: "Invalid qty" }, { status: 400 });
  }

  const variants = await prisma.productVariant.findMany({
    where: { productId, isActive: true },
    select: { id: true },
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
  });

  if (variants.length === 0) {
    return NextResponse.json({ error: "No variants found" }, { status: 400 });
  }

  const n = variants.length;
  const base = Math.floor(qty / n);
  const remainder = qty - base * n;
  const newStatus = qty === 0 ? "outofstock" : "instock";

  await prisma.$transaction([
    ...variants.map((v, i) =>
      prisma.productVariant.update({
        where: { id: v.id },
        data: {
          stockQuantity: i === 0 ? base + remainder : base,
          stockStatus: newStatus,
        },
      }),
    ),
    prisma.product.update({
      where: { id: productId },
      data: { stockStatus: newStatus },
    }),
  ]);

  return NextResponse.json({ ok: true, total: qty });
}
