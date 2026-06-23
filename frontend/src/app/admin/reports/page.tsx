import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import ReportsDashboard from "./reports-dashboard";

function calcPeriod(days: number): { from: Date; to: Date } {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - days);
  return { from, to };
}

function pct(a: number, b: number): number {
  if (b === 0) return 0;
  return Math.round((a / b) * 100 * 10) / 10;
}


export const metadata = { title: "Báo cáo — Admin | Lumi Beauty" };
export default async function AdminReportsPage() {
  await requireAdmin();

  const [d7, d30, d90] = [
    calcPeriod(7),
    calcPeriod(30),
    calcPeriod(90),
  ];

  // All-time stats
  const [allOrders, allCustomers, allProducts, allRevenue] = await Promise.all([
    prisma.order.count({ where: { status: { notIn: ["cancelled", "failed"] } } }),
    prisma.user.count({ where: { role: "customer" } }),
    prisma.product.count({ where: { status: "published", isActive: true } }),
    prisma.order.aggregate({
      _sum: { grandTotal: true },
      where: { status: { notIn: ["cancelled", "failed"] } },
    }),
  ]);

  // Revenue & orders by period
  const [rev7, rev30, rev90] = await Promise.all([
    prisma.order.aggregate({
      _sum: { grandTotal: true },
      _count: { id: true },
      where: { placedAt: { gte: d7.from }, status: { notIn: ["cancelled", "failed"] } },
    }),
    prisma.order.aggregate({
      _sum: { grandTotal: true },
      _count: { id: true },
      where: { placedAt: { gte: d30.from }, status: { notIn: ["cancelled", "failed"] } },
    }),
    prisma.order.aggregate({
      _sum: { grandTotal: true },
      _count: { id: true },
      where: { placedAt: { gte: d90.from }, status: { notIn: ["cancelled", "failed"] } },
    }),
  ]);

  const orders7 = Number(rev7._count.id);
  const orders30 = Number(rev30._count.id);
  const orders90 = Number(rev90._count.id);

  // Daily revenue last 30 days
  const dailyRaw: Array<{ day: Date | string; revenue: bigint; orders: bigint }> =
    await prisma.$queryRaw`
    SELECT
      DATE(placed_at) AS day,
      CAST(SUM(grand_total) AS BIGINT) AS revenue,
      CAST(COUNT(*) AS BIGINT) AS orders
    FROM orders
    WHERE placed_at >= ${d30.from}
      AND placed_at <= ${d30.to}
      AND status NOT IN ('cancelled', 'failed')
    GROUP BY DATE(placed_at)
    ORDER BY day ASC
    LIMIT 30
  `;

  // Daily revenue last 7 days (for comparison)
  const dailyRaw7: Array<{ day: Date | string; revenue: bigint; orders: bigint }> =
    await prisma.$queryRaw`
    SELECT
      DATE(placed_at) AS day,
      CAST(SUM(grand_total) AS BIGINT) AS revenue,
      CAST(COUNT(*) AS BIGINT) AS orders
    FROM orders
    WHERE placed_at >= ${d7.from}
      AND placed_at <= ${d7.to}
      AND status NOT IN ('cancelled', 'failed')
    GROUP BY DATE(placed_at)
    ORDER BY day ASC
    LIMIT 7
  `;

  // Top products by revenue (90 days)
  const topProducts = await prisma.$queryRaw<
    Array<{ productName: string; qty: bigint; revenue: bigint; productId: bigint | null }>
  >`
    SELECT
      oi.product_name AS "productName",
      oi.product_id AS "productId",
      CAST(SUM(oi.quantity) AS BIGINT) AS qty,
      CAST(SUM(oi.line_total) AS BIGINT) AS revenue
    FROM order_items oi
    INNER JOIN orders o ON o.id = oi.order_id
    WHERE o.placed_at >= ${d90.from}
      AND o.status NOT IN ('cancelled', 'failed')
    GROUP BY oi.product_name, oi.product_id
    ORDER BY revenue DESC
    LIMIT 10
  `;

  // Top categories by orders (90 days)
  const topCategories = await prisma.$queryRaw<
    Array<{ categoryName: string; qty: bigint; revenue: bigint }>
  >`
    SELECT
      COALESCE(pcat.name, 'Khác') AS "categoryName",
      CAST(SUM(oi.quantity) AS BIGINT) AS qty,
      CAST(SUM(oi.line_total) AS BIGINT) AS revenue
    FROM order_items oi
    INNER JOIN orders o ON o.id = oi.order_id
    LEFT JOIN products p ON p.name = oi.product_name
    LEFT JOIN categories pcat ON pcat.id = p.primary_category_id
    WHERE o.placed_at >= ${d90.from}
      AND o.status NOT IN ('cancelled', 'failed')
    GROUP BY pcat.name
    ORDER BY qty DESC
    LIMIT 8
  `;

  // Order status breakdown
  const statusBreakdown = await prisma.order.groupBy({
    by: ["status"],
    _count: { id: true },
    where: { status: { not: "pending" } },
  });
  const totalNonPending = statusBreakdown.reduce((s, r) => s + r._count.id, 0);

  // Order funnel (all statuses including pending)
  const funnelRaw = await prisma.order.groupBy({
    by: ["status"],
    _count: { id: true },
  });

  // Customer analytics: new customers per period
  const [newCustomers7, newCustomers30, newCustomers90] = await Promise.all([
    prisma.user.count({ where: { role: "customer", createdAt: { gte: d7.from } } }),
    prisma.user.count({ where: { role: "customer", createdAt: { gte: d30.from } } }),
    prisma.user.count({ where: { role: "customer", createdAt: { gte: d90.from } } }),
  ]);

  // Top customers by total spend (all time)
  const topCustomers = await prisma.$queryRaw<
    Array<{ customerName: string; email: string; orderCount: bigint; totalSpend: bigint }>
  >`
    SELECT
      u.name AS "customerName",
      u.email AS email,
      CAST(COUNT(o.id) AS BIGINT) AS "orderCount",
      CAST(COALESCE(SUM(o.grand_total), 0) AS BIGINT) AS "totalSpend"
    FROM users u
    INNER JOIN orders o ON o.user_id = u.id
    WHERE u.role = 'customer'
      AND o.status NOT IN ('cancelled', 'failed')
    GROUP BY u.id, u.name, u.email
    ORDER BY "totalSpend" DESC
    LIMIT 8
  `;

  // Payment method breakdown (30 days)
  const paymentMethods = await prisma.$queryRaw<
    Array<{ method: string; count: bigint; total: bigint }>
  >`
    SELECT
      COALESCE(payment_method, 'COD') AS method,
      CAST(COUNT(*) AS BIGINT) AS count,
      CAST(SUM(grand_total) AS BIGINT) AS total
    FROM orders
    WHERE placed_at >= ${d30.from}
      AND status NOT IN ('cancelled', 'failed')
    GROUP BY payment_method
    ORDER BY count DESC
  `;

  // Coupon usage (all time)
  const couponUsage = await prisma.$queryRaw<
    Array<{ code: string; name: string; usedCount: bigint; totalDiscount: bigint }>
  >`
    SELECT
      o.coupon_code AS code,
      COALESCE(c.name, o.coupon_code) AS name,
      CAST(COUNT(*) AS BIGINT) AS "usedCount",
      CAST(COALESCE(SUM(o.discount_total), 0) AS BIGINT) AS "totalDiscount"
    FROM orders o
    LEFT JOIN coupons c ON c.code = o.coupon_code
    WHERE o.coupon_code IS NOT NULL
      AND o.coupon_code != ''
      AND o.status NOT IN ('cancelled', 'failed')
    GROUP BY o.coupon_code, c.name
    ORDER BY "usedCount" DESC
    LIMIT 6
  `;

  // Geographic — extract city from shipping_address JSON (PostgreSQL syntax)
  const geoOrders = await prisma.$queryRaw<
    Array<{ city: string; count: bigint; total: bigint }>
  >`
    SELECT
      COALESCE(shipping_address->>'city', 'Chưa xác định') AS city,
      CAST(COUNT(*) AS BIGINT) AS count,
      CAST(SUM(grand_total) AS BIGINT) AS total
    FROM orders
    WHERE status NOT IN ('cancelled', 'failed')
    GROUP BY shipping_address->>'city'
    ORDER BY count DESC
    LIMIT 10
  `;

  // Rating distribution (all time approved)
  const ratingDist = await prisma.review.groupBy({
    by: ["rating"],
    _count: { id: true },
    where: { status: "approved" },
    orderBy: { rating: "desc" },
  });
  const totalReviews = ratingDist.reduce((s, r) => s + r._count.id, 0);

  // Average rating
  const avgRating = await prisma.review.aggregate({
    _avg: { rating: true },
    where: { status: "approved" },
  });

  // Cart conversion — ratio of placed orders vs total carts created in period
  const [cartsCreated30, cartsConverted30] = await Promise.all([
    prisma.cart.count({ where: { createdAt: { gte: d30.from } } }),
    prisma.cart.count({ where: { convertedAt: { gte: d30.from } } }),
  ]);

  // Wishlist analytics
  const totalWishlistItems = await prisma.wishlistItem.count();

  // Recent activity — last 8 orders
  const recentOrders = await prisma.order.findMany({
    take: 8,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      grandTotal: true,
      createdAt: true,
      user: { select: { name: true, email: true } },
    },
  });

  // Serializable data
  const funnelMap: Record<string, number> = {};
  funnelRaw.forEach((f) => {
    funnelMap[f.status] = f._count.id;
  });

  const dashboardData = {
    allOrders,
    allCustomers,
    allProducts,
    allRevenue: Number(allRevenue._sum.grandTotal ?? 0n),

    orders7,
    orders30,
    orders90,
    revenue7: Number(rev7._sum.grandTotal ?? 0n),
    revenue30: Number(rev30._sum.grandTotal ?? 0n),
    revenue90: Number(rev90._sum.grandTotal ?? 0n),

    dailyRaw: dailyRaw.map((r) => ({
      day: String(r.day),
      revenue: Number(r.revenue),
      orders: Number(r.orders),
    })),
    dailyRaw7: dailyRaw7.map((r) => ({
      day: String(r.day),
      revenue: Number(r.revenue),
      orders: Number(r.orders),
    })),

    topProducts: topProducts.map((p) => ({
      productName: p.productName,
      qty: Number(p.qty),
      revenue: Number(p.revenue),
    })),

    topCategories: topCategories.map((c) => ({
      categoryName: c.categoryName,
      qty: Number(c.qty),
      revenue: Number(c.revenue),
    })),

    statusBreakdown: statusBreakdown.map((s) => ({
      status: s.status,
      count: s._count.id,
      pct: pct(s._count.id, totalNonPending),
    })),

    funnel: [
      { label: "Tổng đơn hàng", key: "total", count: allOrders },
      { label: "Đang chờ", key: "pending", count: funnelMap["pending"] ?? 0 },
      { label: "Đã xác nhận", key: "confirmed", count: funnelMap["confirmed"] ?? 0 },
      { label: "Đã giao hàng", key: "delivered", count: funnelMap["delivered"] ?? 0 },
      { label: "Hoàn thành", key: "completed", count: funnelMap["completed"] ?? 0 },
      { label: "Đã hủy", key: "cancelled", count: funnelMap["cancelled"] ?? 0 },
    ],

    newCustomers7,
    newCustomers30,
    newCustomers90,

    topCustomers: topCustomers.map((c) => ({
      name: c.customerName,
      email: c.email,
      orderCount: Number(c.orderCount),
      totalSpend: Number(c.totalSpend),
    })),

    paymentMethods: paymentMethods.map((p) => ({
      method: p.method ?? "COD",
      count: Number(p.count),
      total: Number(p.total),
    })),

    couponUsage: couponUsage.map((c) => ({
      code: c.code,
      name: c.name ?? c.code,
      usedCount: Number(c.usedCount),
      totalDiscount: Number(c.totalDiscount),
    })),

    geoOrders: geoOrders.map((g) => ({
      city: g.city?.trim() || "Chưa xác định",
      count: Number(g.count),
      total: Number(g.total),
    })),

    ratingDist: ratingDist.map((r) => ({
      rating: r.rating,
      count: r._count.id,
      pct: pct(r._count.id, totalReviews),
    })),

    totalReviews,
    avgRating: avgRating._avg.rating ?? 0,

    cartsCreated30,
    cartsConverted30,
    totalWishlistItems,

    recentOrders: recentOrders.map((o) => ({
      id: String(o.id),
      orderNumber: o.orderNumber,
      status: o.status,
      grandTotal: Number(o.grandTotal),
      createdAt: o.createdAt ? o.createdAt.toISOString() : "",
      customerName: o.user?.name ?? "Khách",
      customerEmail: o.user?.email ?? "",
    })),
  };

  return <ReportsDashboard data={dashboardData} />;
}
