"use client";

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useState } from "react";
import { formatCurrency } from "@/lib/utils";
import {
  ShoppingCart,
  Users,
  Package,
  DollarSign,
  TrendingUp,
  Calendar,
  Star,
  Heart,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────
interface DashboardData {
  allOrders: number;
  allCustomers: number;
  allProducts: number;
  allRevenue: number;
  orders7: number;
  orders30: number;
  orders90: number;
  revenue7: number;
  revenue30: number;
  revenue90: number;
  dailyRaw: Array<{ day: string; revenue: number; orders: number }>;
  dailyRaw7: Array<{ day: string; revenue: number; orders: number }>;
  topProducts: Array<{ productName: string; qty: number; revenue: number }>;
  topCategories: Array<{ categoryName: string; qty: number; revenue: number }>;
  statusBreakdown: Array<{ status: string; count: number; pct: number }>;
  funnel: Array<{ label: string; key: string; count: number }>;
  newCustomers7: number;
  newCustomers30: number;
  newCustomers90: number;
  topCustomers: Array<{ name: string; email: string; orderCount: number; totalSpend: number }>;
  paymentMethods: Array<{ method: string; count: number; total: number }>;
  couponUsage: Array<{ code: string; name: string; usedCount: number; totalDiscount: number }>;
  geoOrders: Array<{ city: string; count: number; total: number }>;
  ratingDist: Array<{ rating: number; count: number; pct: number }>;
  totalReviews: number;
  avgRating: number;
  cartsCreated30: number;
  cartsConverted30: number;
  totalWishlistItems: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    grandTotal: number;
    createdAt: string;
    customerName: string;
    customerEmail: string;
  }>;
  recentReviews?: Array<{
    id: string;
    productName: string;
    rating: number;
    comment: string;
    createdAt: string;
    customerName: string;
  }>;
}

// ── Design tokens ───────────────────────────────────────────────────────────
const S = {
  page: {
    padding: "1.5rem 2rem",
    background: "#f7f6f3",
    fontFamily:
      "var(--font-montserrat), -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontSize: "14px",
    color: "#111111",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(6, 1fr)",
    gap: "1rem",
  },
  col: (n: number) => ({ gridColumn: `span ${n}` }),
  card: {
    bg: "#fff",
    border: "1px solid rgba(0,0,0,0.06)",
    borderRadius: "16px",
    padding: "1.5rem 1.75rem",
    display: "flex",
    flexDirection: "column" as const,
    gap: "0.625rem",
    boxShadow:
      "0 1px 3px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)",
    position: "relative" as const,
    overflow: "hidden" as const,
    transition:
      "transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.25s ease",
  },
  cardDark: { background: "#1a1a1a", border: "1px solid #2a2a2a" },
  cardAccent: {
    background: "linear-gradient(135deg,#b8860b,#d4a017)",
    border: "1px solid #b8860b",
  },
  cardNavy: {
    background: "linear-gradient(135deg,#0f1f3d,#1e3a5f)",
    border: "1px solid #0f1f3d",
  },
  cardTeal: {
    background: "linear-gradient(135deg,#0d3d3d,#24613f)",
    border: "1px solid #0d3d3d",
  },
  panel: {
    bg: "#fff",
    border: "1px solid rgba(0,0,0,0.06)",
    borderRadius: "16px",
    boxShadow:
      "0 1px 3px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)",
    overflow: "hidden" as const,
  },
  panelHdr: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "1.375rem 1.625rem",
    borderBottom: "1px solid rgba(0,0,0,0.05)",
  },
  panelBody: (flush?: boolean) => ({
    padding: flush ? "0" : "1.5rem 1.625rem",
  }),
  kpiLabel: {
    fontSize: "0.68rem",
    fontWeight: 800,
    textTransform: "uppercase" as const,
    letterSpacing: "0.14em",
    color: "#999",
  },
  kpiValue: {
    fontSize: "2rem",
    fontWeight: 900,
    letterSpacing: "-0.04em",
    lineHeight: 1,
    fontVariantNumeric: "tabular-nums" as const,
  },
  headerTitle: {
    fontSize: "clamp(1.5rem,3vw,2.5rem)",
    lineHeight: 1.05,
    letterSpacing: "-0.03em",
    textTransform: "uppercase" as const,
    fontWeight: 900,
    color: "#111",
  },
  headerSub: {
    fontSize: "0.68rem",
    letterSpacing: "0.22em",
    textTransform: "uppercase" as const,
    color: "#aaa",
    marginBottom: "0.25rem",
  },
  headerDesc: { fontSize: "0.85rem", color: "#888", marginTop: "0.375rem" },
  empty: {
    textAlign: "center" as const,
    padding: "2.5rem",
    color: "#bbb",
    fontSize: "0.85rem",
    fontStyle: "italic" as const,
  },
  twoCol: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "1rem",
  },
  label: {
    fontSize: "0.68rem",
    fontWeight: 800,
    textTransform: "uppercase" as const,
    letterSpacing: "0.14em",
    color: "#999",
  },
  titleSm: {
    fontSize: "0.72rem",
    fontWeight: 800,
    textTransform: "uppercase" as const,
    letterSpacing: "0.12em",
    color: "#888",
  },
  subSm: { fontSize: "0.8rem", color: "#999" },
  chip: (
    variant: "up" | "down" | "soft" | "gold" | "white" = "soft"
  ) => {
    const map: Record<string, object> = {
      up: { background: "rgba(36,97,63,0.12)", color: "#24613f" },
      down: { background: "rgba(158,49,49,0.1)", color: "#9e3131" },
      gold: { background: "rgba(184,134,11,0.15)", color: "#8b6508" },
      white: { background: "rgba(255,255,255,0.2)", color: "rgba(255,255,255,0.9)" },
      soft: { background: "rgba(0,0,0,0.05)", color: "#555" },
    };
    return {
      display: "inline-flex",
      alignItems: "center",
      gap: "0.25rem",
      fontSize: "0.68rem",
      fontWeight: 700,
      padding: "0.25rem 0.55rem",
      borderRadius: "6px",
      letterSpacing: "0.04em",
      whiteSpace: "nowrap" as const,
      ...map[variant],
    };
  },
  periodBtn: (active: boolean) => ({
    padding: "0.4rem 0.875rem",
    borderRadius: "8px",
    fontSize: "0.7rem",
    letterSpacing: "0.06em",
    cursor: "pointer" as const,
    transition:
      "all 0.2s cubic-bezier(0.34,1.56,0.64,1)" as const,
    border: "none",
    background: active ? "#fff" : "transparent",
    color: active ? "#111" : "#888",
    boxShadow: active
      ? "0 1px 4px rgba(0,0,0,0.1), 0 2px 8px rgba(0,0,0,0.06)"
      : "none",
    transform: active ? "scale(1.02)" : "scale(1)",
  }),
  tab: (active: boolean) => ({
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    padding: "0.75rem 1.25rem",
    fontSize: "0.78rem",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase" as const,
    color: active ? "#111" : "#aaa",
    border: "none",
    background: "none",
    cursor: "pointer" as const,
    borderBottom: `2px solid ${active ? "#111" : "transparent"}`,
    transition: "all 0.2s ease" as const,
    whiteSpace: "nowrap" as const,
    outline: "none" as const,
  }),
  funnelBar: (i: number) => {
    const grads = [
      "linear-gradient(90deg,#111,#333)",
      "linear-gradient(90deg,#555,#777)",
      "linear-gradient(90deg,#b8860b,#d4a017)",
      "linear-gradient(90deg,#1e3a5f,#2a4d7a)",
      "linear-gradient(90deg,#24613f,#2d7a50)",
      "linear-gradient(90deg,#9e3131,#b84040)",
    ];
    return { background: grads[i % grads.length] };
  },
  iconWrap: (dark?: boolean) => ({
    width: 40,
    height: 40,
    borderRadius: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: dark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.05)",
    color: dark ? "#fff" : "#111",
    flexShrink: 0,
  }),
};

// ── Status map ─────────────────────────────────────────────────────────────
const STATUS_COLOR: Record<string, string> = {
  pending: "#888888",
  confirmed: "#b8860b",
  processing: "#1e3a5f",
  shipped: "#2563eb",
  delivered: "#24613f",
  completed: "#24613f",
  cancelled: "#9e3131",
  failed: "#9e3131",
};
const STATUS_LABEL: Record<string, string> = {
  pending: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  processing: "Đang xử lý",
  shipped: "Đang giao",
  delivered: "Đã giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
  failed: "Thất bại",
};
const PAYMENT_COLORS = [
  "#111111",
  "#b8860b",
  "#1e3a5f",
  "#24613f",
  "#888888",
  "#555",
];

function shortDate(s: string) {
  const d = new Date(s);
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

function timeAgo(iso: string) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Vừa xong";
  if (min < 60) return `${min}p trước`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}g trước`;
  return `${Math.floor(hr / 24)}d trước`;
}

// ── Icons ───────────────────────────────────────────────────────────────────
const ICONS: Record<string, React.ReactNode> = {
  revenue: <DollarSign size={18} />,
  orders: <ShoppingCart size={18} />,
  users: <Users size={18} />,
  calendar: <Calendar size={18} />,
  trend: <TrendingUp size={18} />,
  box: <Package size={18} />,
  heart: <Heart size={18} />,
  star: <Star size={18} />,
  userplus: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="8.5" cy="7" r="4" />
      <line x1="20" y1="8" x2="20" y2="14" />
      <line x1="23" y1="11" x2="17" y2="11" />
    </svg>
  ),
  chart: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  dollar: <DollarSign size={18} />,
};

// ── Tooltips ────────────────────────────────────────────────────────────────
function CurrencyTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid rgba(0,0,0,0.08)",
        borderRadius: 10,
        padding: "0.7rem 1rem",
        fontSize: "0.78rem",
        boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: "0.3rem", color: "#333" }}>
        {label}
      </div>
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.color, fontWeight: 600 }}>
          {p.name}: {formatCurrency(p.value)}
        </div>
      ))}
    </div>
  );
}

function CountTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid rgba(0,0,0,0.08)",
        borderRadius: 10,
        padding: "0.7rem 1rem",
        fontSize: "0.78rem",
        boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: "0.3rem", color: "#333" }}>
        {label}
      </div>
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.color, fontWeight: 600 }}>
          {p.name}: {p.value.toLocaleString()}
        </div>
      ))}
    </div>
  );
}

// ── Shared sub-components ────────────────────────────────────────────────────
function PeriodTabs({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: "7" | "30" | "90") => void;
}) {
  return (
    <div
      style={{
        display: "inline-flex",
        gap: 2,
        border: "1px solid rgba(0,0,0,0.08)",
        borderRadius: 10,
        padding: 3,
        background: "#f4f4f3",
      }}
    >
      {(["7", "30", "90"] as const).map((p) => (
        <button key={p} style={S.periodBtn(value === p)} onClick={() => onChange(p)}>
          {p === "7" ? "7D" : p === "30" ? "30D" : "90D"}
        </button>
      ))}
    </div>
  );
}

function PanelHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div style={S.panelHdr}>
      <div>
        <div style={S.titleSm}>{title}</div>
        {subtitle && <div style={S.subSm}>{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

function Panel({
  children,
  header,
  flush,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  flush?: boolean;
}) {
  return (
    <div style={S.panel}>
      {header && (
        <div style={{ borderBottom: "1px solid rgba(0,0,0,0.05)" }}>{header}</div>
      )}
      <div style={S.panelBody(flush)}>{children}</div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
  variant = "default",
  chips = [],
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  variant?: "default" | "dark" | "accent" | "navy" | "teal";
  chips?: Array<{
    label: string;
    variant?: "up" | "down" | "soft" | "gold" | "white";
  }>;
}) {
  const isDark = variant !== "default";
  const iconBg = isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.05)";
  const iconColor = isDark ? "#fff" : "#111";
  return (
    <div
      style={{
        ...S.card,
        ...(variant === "dark" ? S.cardDark : {}),
        ...(variant === "accent" ? S.cardAccent : {}),
        ...(variant === "navy" ? S.cardNavy : {}),
        ...(variant === "teal" ? S.cardTeal : {}),
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ ...S.kpiLabel, color: isDark ? "#d4d4d4" : "#999" }}>
          {label}
        </span>
        {icon && (
          <div
            style={{ ...S.iconWrap(isDark), background: iconBg, color: iconColor }}
          >
            {icon}
          </div>
        )}
      </div>
      <div style={{ ...S.kpiValue, color: isDark ? "#ffffff" : "#111" }}>
        {value}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.625rem",
          flexWrap: "wrap" as const,
        }}
      >
        {sub && (
          <span style={{ fontSize: "0.8rem", color: isDark ? "#a0a0a0" : "#888" }}>
            {sub}
          </span>
        )}
        {chips.map((c, i) => (
          <span key={i} style={S.chip(c.variant)}>
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Main ────────────────────────────────────────────────────────────────────
export default function ReportsDashboard({ data }: { data: DashboardData }) {
  const [chartPeriod, setChartPeriod] = useState<"7" | "30" | "90">("30");
  const [activeTab, setActiveTab] = useState<
    "overview" | "products" | "customers" | "orders" | "reviews"
  >("overview");

  const chartData = chartPeriod === "7" ? data.dailyRaw7 : data.dailyRaw;
  const periodDays = chartPeriod === "7" ? 7 : chartPeriod === "30" ? 30 : 90;
  const periodRevenue =
    chartPeriod === "7"
      ? data.revenue7
      : chartPeriod === "30"
        ? data.revenue30
        : data.revenue90;
  const periodOrders =
    chartPeriod === "7"
      ? data.orders7
      : chartPeriod === "30"
        ? data.orders30
        : data.orders90;
  const funnelMax = Math.max(...data.funnel.map((f) => f.count), 1);
  const geoMax = Math.max(...data.geoOrders.map((g) => g.count), 1);
  const totalPayments = data.paymentMethods.reduce((s, p) => s + p.count, 0);
  const totalNonPending = data.statusBreakdown.reduce((s, p) => s + p.count, 0);
  const conversionRate =
    data.cartsCreated30 > 0
      ? ((data.cartsConverted30 / data.cartsCreated30) * 100).toFixed(1)
      : "0";
  const avgOrderValue = data.allOrders > 0 ? Math.round(data.allRevenue / data.allOrders) : 0;

  const TABS = [
    { key: "overview", label: "Tổng quan", icon: ICONS.trend },
    { key: "products", label: "Sản phẩm", icon: ICONS.box },
    { key: "customers", label: "Khách hàng", icon: ICONS.users },
    { key: "orders", label: "Đơn hàng", icon: ICONS.orders },
    { key: "reviews", label: "Đánh giá", icon: ICONS.star },
  ] as const;

  // Reusable grid layout helper
  const gridItem = (n: number) => ({ gridColumn: `span ${n}` } as React.CSSProperties);

  return (
    <div style={S.page}>
      {/* ── Header ── */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={S.headerSub}>Marketing</div>
        <div style={S.headerTitle}>Báo cáo &amp; Phân tích</div>
        <div style={S.headerDesc}>Dữ liệu cập nhật theo thời gian thực</div>
      </div>

      {/* ── Tab nav ── */}
      <div
        style={{
          display: "flex",
          gap: 0,
          borderBottom: "2px solid rgba(0,0,0,0.07)",
          marginBottom: "1.75rem",
          overflowX: "auto",
          scrollbarWidth: "none",
        }}
      >
        {TABS.map((tab) => (
          <button
            key={tab.key}
            style={S.tab(activeTab === tab.key)}
            onClick={() => setActiveTab(tab.key)}
          >
            <span style={{ width: 14, height: 14, display: "flex" }}>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* ═══════════════════════════════════════════════
          OVERVIEW
      ════════════════════════════════════════════════ */}
      {activeTab === "overview" && (
        <>
          {/* KPI row */}
          <div style={{ ...S.grid, marginBottom: "1.5rem" }}>
            <div style={gridItem(2)}>
              <KpiCard
                label="Tổng doanh thu"
                value={formatCurrency(data.allRevenue)}
                sub="Tất cả thời gian"
                icon={ICONS.dollar}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="Tổng đơn hàng"
                value={data.allOrders.toLocaleString()}
                sub={`TB ${formatCurrency(avgOrderValue)}/đơn`}
                icon={ICONS.orders}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="Khách hàng"
                value={data.allCustomers.toLocaleString()}
                sub={`+${data.newCustomers30} tháng này`}
                icon={ICONS.users}
                variant="dark"
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="30 ngày qua"
                value={formatCurrency(data.revenue30)}
                chips={[
                  { label: `${data.orders30} đơn`, variant: "soft" },
                  { label: `${formatCurrency(Math.round(data.revenue30 / 30))}/ngày`, variant: "soft" },
                ]}
                icon={ICONS.calendar}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="Tỷ lệ chuyển đổi"
                value={`${conversionRate}%`}
                chips={[
                  { label: `${data.cartsConverted30}/${data.cartsCreated30} giỏ`, variant: "soft" },
                ]}
                icon={ICONS.trend}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="Sản phẩm hoạt động"
                value={data.allProducts.toLocaleString()}
                sub="Đã xuất bản & hoạt động"
                icon={ICONS.box}
              />
            </div>
          </div>

          {/* Revenue chart + Funnel */}
          <div style={{ ...S.twoCol, marginBottom: "1.5rem" }}>
            <Panel
              header={
                <PanelHeader
                  title="Doanh thu theo ngày"
                  subtitle={`${formatCurrency(periodRevenue)} · ${periodOrders} đơn`}
                  action={<PeriodTabs value={chartPeriod} onChange={setChartPeriod} />}
                />
              }
            >
              {chartData.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu doanh thu.</div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart
                    data={chartData}
                    margin={{ top: 5, right: 5, left: 0, bottom: 5 }}
                  >
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#111" stopOpacity={0.12} />
                        <stop offset="95%" stopColor="#111" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(0,0,0,0.04)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tickFormatter={shortDate}
                      tick={{ fontSize: 11, fill: "#bbb" }}
                      tickLine={false}
                      axisLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`}
                      tick={{ fontSize: 11, fill: "#bbb" }}
                      tickLine={false}
                      axisLine={false}
                      width={44}
                    />
                    <Tooltip content={<CurrencyTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Doanh thu"
                      stroke="#111"
                      strokeWidth={2.5}
                      fill="url(#revGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </Panel>

            <Panel
              header={<PanelHeader title="Phễu đơn hàng" subtitle="Tất cả thời gian" />}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
                {data.funnel.map((f, i) => {
                  const pct = funnelMax > 0 ? Math.round((f.count / funnelMax) * 100) : 0;
                  return (
                    <div key={f.key}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: "0.4rem",
                        }}
                      >
                        <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "#333" }}>
                          {f.label}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                          <span style={{ fontSize: "0.88rem", fontWeight: 800, color: "#111" }}>
                            {f.count.toLocaleString()}
                          </span>
                          <span
                            style={{
                              fontSize: "0.7rem",
                              color: "#aaa",
                              minWidth: 36,
                              textAlign: "right",
                            }}
                          >
                            {pct}%
                          </span>
                        </div>
                      </div>
                      <div
                        style={{
                          height: 6,
                          background: "rgba(0,0,0,0.05)",
                          borderRadius: 3,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            ...S.funnelBar(i),
                            height: "100%",
                            borderRadius: 3,
                            width: `${pct}%`,
                            transition: "width 0.8s cubic-bezier(0.34,1.2,0.64,1)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>

          {/* Period comparison + Status */}
          <div style={{ ...S.twoCol, marginBottom: "1.5rem" }}>
            <Panel header={<PanelHeader title="So sánh theo kỳ" />}>
              {[
                {
                  label: "7 ngày qua",
                  rev: data.revenue7,
                  orders: data.orders7,
                  days: 7,
                  newC: data.newCustomers7,
                },
                {
                  label: "30 ngày qua",
                  rev: data.revenue30,
                  orders: data.orders30,
                  days: 30,
                  newC: data.newCustomers30,
                },
                {
                  label: "90 ngày qua",
                  rev: data.revenue90,
                  orders: data.orders90,
                  days: 90,
                  newC: data.newCustomers90,
                },
              ].map((per) => {
                const avg = per.orders > 0 ? per.rev / per.orders : 0;
                const daily = per.rev / per.days;
                return (
                  <div
                    key={per.label}
                    style={{
                      padding: "1.125rem",
                      borderRadius: 10,
                      border: "1px solid rgba(0,0,0,0.06)",
                      background: "#fafaf8",
                      marginBottom: "0.75rem",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.7rem",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        letterSpacing: "0.1em",
                        color: "#999",
                        marginBottom: "0.25rem",
                      }}
                    >
                      {per.label}
                    </div>
                    <div
                      style={{
                        fontSize: "1.375rem",
                        fontWeight: 900,
                        letterSpacing: "-0.03em",
                        color: "#111",
                        marginBottom: "0.4rem",
                      }}
                    >
                      {formatCurrency(per.rev)}
                    </div>
                    <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap" }}>
                      <span style={S.chip("soft")}>{per.orders} đơn</span>
                      <span style={S.chip("soft")}>TB {formatCurrency(Math.round(avg))}/đơn</span>
                      <span style={S.chip("soft")}>{formatCurrency(Math.round(daily))}/ngày</span>
                      <span style={S.chip("up")}>+{per.newC} khách mới</span>
                    </div>
                  </div>
                );
              })}
            </Panel>

            <Panel
              header={
                <PanelHeader
                  title="Trạng thái đơn hàng"
                  subtitle={totalNonPending > 0 ? `${totalNonPending.toLocaleString()} đơn` : "Không có dữ liệu"}
                />
              }
            >
              {data.statusBreakdown.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
                  {data.statusBreakdown.map((s) => (
                    <div
                      key={s.status}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "0.375rem",
                        minWidth: 70,
                      }}
                    >
                      <div
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: "50%",
                          background: STATUS_COLOR[s.status] ?? "#888",
                        }}
                      />
                      <div
                        style={{
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          textTransform: "uppercase",
                          letterSpacing: "0.06em",
                          color: "#888",
                          textAlign: "center",
                        }}
                      >
                        {STATUS_LABEL[s.status] ?? s.status}
                      </div>
                      <div style={{ fontSize: "1.1rem", fontWeight: 900, color: "#111" }}>
                        {s.count.toLocaleString()}
                      </div>
                      <div style={{ fontSize: "0.68rem", color: "#bbb" }}>{s.pct}%</div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {/* Payment + Geo */}
          <div style={{ ...S.twoCol, marginBottom: "1.5rem" }}>
            <Panel
              header={<PanelHeader title="Phương thức thanh toán" subtitle="30 ngày gần nhất" />}
            >
              {data.paymentMethods.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div style={{ display: "flex", gap: "1.5rem", alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    {data.paymentMethods.map((pm) => {
                      const pct = totalPayments > 0 ? (pm.count / totalPayments) * 100 : 0;
                      return (
                        <div key={pm.method} style={{ marginBottom: "0.875rem" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              marginBottom: "0.35rem",
                            }}
                          >
                            <span style={{ fontSize: "0.83rem", fontWeight: 700, color: "#333" }}>
                              {pm.method}
                            </span>
                            <span style={{ fontSize: "0.78rem", color: "#888", fontWeight: 600 }}>
                              {pm.count} đơn · {formatCurrency(pm.total)}
                            </span>
                          </div>
                          <div
                            style={{
                              height: 5,
                              background: "rgba(0,0,0,0.05)",
                              borderRadius: 3,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                background: "linear-gradient(90deg,#111,#333)",
                                borderRadius: 3,
                                width: `${pct}%`,
                                transition: "width 0.8s cubic-bezier(0.34,1.2,0.64,1)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <ResponsiveContainer width={150} height={150}>
                    <PieChart>
                      <Pie
                        data={data.paymentMethods}
                        dataKey="count"
                        nameKey="method"
                        cx="50%"
                        cy="50%"
                        innerRadius={38}
                        outerRadius={66}
                        paddingAngle={3}
                      >
                        {data.paymentMethods.map((_, i) => (
                          <Cell key={i} fill={PAYMENT_COLORS[i % PAYMENT_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => (typeof v === "number" ? v.toLocaleString() : String(v ?? ""))}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel header={<PanelHeader title="Đơn hàng theo khu vực" subtitle="Tất cả thời gian" />}>
              {data.geoOrders.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div>
                  {data.geoOrders.slice(0, 8).map((g) => {
                    const pct = geoMax > 0 ? (g.count / geoMax) * 100 : 0;
                    return (
                      <div
                        key={g.city}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.75rem",
                          marginBottom: "0.625rem",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            color: "#333",
                            flex: 1,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {g.city}
                        </span>
                        <div
                          style={{
                            flex: "0 0 80px",
                            height: 4,
                            background: "rgba(0,0,0,0.05)",
                            borderRadius: 2,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              background: "linear-gradient(90deg,#111,#555)",
                              borderRadius: 2,
                              width: `${pct}%`,
                              transition: "width 0.8s cubic-bezier(0.34,1.2,0.64,1)",
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontSize: "0.78rem",
                            fontWeight: 800,
                            color: "#111",
                            minWidth: 40,
                            textAlign: "right",
                          }}
                        >
                          {g.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>

          {/* Coupons */}
          {data.couponUsage.length > 0 && (
            <div style={{ marginBottom: "1.5rem" }}>
              <Panel
                header={
                  <PanelHeader title="Hiệu quả mã giảm giá" subtitle="Tất cả thời gian" />
                }
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {data.couponUsage.map((c) => (
                    <div
                      key={c.code}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.875rem",
                        padding: "0.875rem 1rem",
                        borderRadius: 10,
                        border: "1px solid rgba(0,0,0,0.06)",
                        background: "#fafaf8",
                        transition: "border-color 0.2s",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          letterSpacing: "0.08em",
                          color: "#111",
                          background: "#fff",
                          border: "1px solid rgba(0,0,0,0.08)",
                          padding: "0.3rem 0.6rem",
                          borderRadius: 6,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {c.code}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            color: "#222",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {c.name}
                        </div>
                        <div style={{ fontSize: "0.7rem", color: "#999", marginTop: "0.1rem" }}>
                          {formatCurrency(c.totalDiscount)} đã giảm
                        </div>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "#111" }}>
                          {c.usedCount} lần
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          )}
        </>
      )}

      {/* ═══════════════════════════════════════════════
          PRODUCTS
      ════════════════════════════════════════════════ */}
      {activeTab === "products" && (
        <>
          <div style={{ marginBottom: "1.5rem" }}>
            <Panel
              header={
                <PanelHeader
                  title="Top sản phẩm bán chạy"
                  subtitle="90 ngày · Theo doanh thu"
                />
              }
              flush
            >
              {data.topProducts.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <>
                  <div style={{ padding: "0 1.5rem" }}>
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart
                        data={data.topProducts}
                        layout="vertical"
                        margin={{ top: 5, right: 60, left: 0, bottom: 5 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(0,0,0,0.04)"
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                          tick={{ fontSize: 11, fill: "#bbb" }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="productName"
                          width={150}
                          tick={{ fontSize: 11, fill: "#444" }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip content={<CurrencyTooltip />} />
                        <Bar dataKey="revenue" name="Doanh thu" fill="#111" radius={[0, 5, 5, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{ padding: "0 1.625rem 1.625rem" }}>
                    {data.topProducts.map((p, i) => {
                      const max = data.topProducts[0]?.revenue ?? 1;
                      const bar = (p.revenue / max) * 100;
                      return (
                        <div
                          key={`top-prod-${i}`}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.75rem",
                            marginBottom: "0.875rem",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 800,
                              color: "#bbb",
                              minWidth: 18,
                              textAlign: "right",
                            }}
                          >
                            {i + 1}
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: "0.85rem",
                                fontWeight: 600,
                                color: "#111",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                marginBottom: "0.25rem",
                              }}
                            >
                              {p.productName}
                            </div>
                            <div
                              style={{
                                height: 3,
                                background: "rgba(0,0,0,0.05)",
                                borderRadius: 2,
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  height: "100%",
                                  background: "#111",
                                  borderRadius: 2,
                                  width: `${bar}%`,
                                  transition: "width 0.8s cubic-bezier(0.34,1.2,0.64,1)",
                                }}
                              />
                            </div>
                          </div>
                          <div style={{ textAlign: "right", flexShrink: 0 }}>
                            <div style={{ fontSize: "0.72rem", color: "#aaa" }}>
                              {p.qty} đã bán
                            </div>
                            <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "#111" }}>
                              {formatCurrency(p.revenue)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </Panel>
          </div>

          <div style={{ ...S.twoCol, marginBottom: "1.5rem" }}>
            {/* Top Categories */}
            <Panel
              header={
                <PanelHeader
                  title="Top danh mục"
                  subtitle="Theo doanh số"
                />
              }
            >
              {data.topCategories.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {data.topCategories.slice(0, 6).map((cat, i) => {
                    const max = data.topCategories[0]?.revenue ?? 1;
                    const bar = (cat.revenue / max) * 100;
                    const colors = ["#111", "#b8860b", "#1e3a5f", "#24613f", "#9e3131", "#555"];
                    return (
                      <div
                        key={cat.categoryName}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.75rem",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.75rem",
                            fontWeight: 800,
                            color: "#bbb",
                            minWidth: 18,
                            textAlign: "right",
                          }}
                        >
                          {i + 1}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: "0.85rem",
                              fontWeight: 600,
                              color: "#111",
                              marginBottom: "0.25rem",
                            }}
                          >
                            {cat.categoryName}
                          </div>
                          <div
                            style={{
                              height: 4,
                              background: "rgba(0,0,0,0.05)",
                              borderRadius: 2,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                background: colors[i % colors.length],
                                borderRadius: 2,
                                width: `${bar}%`,
                                transition: "width 0.8s cubic-bezier(0.34,1.2,0.64,1)",
                              }}
                            />
                          </div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontSize: "0.72rem", color: "#aaa" }}>{cat.qty} đã bán</div>
                          <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "#111" }}>
                            {formatCurrency(cat.revenue)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>

            {/* Rating Distribution */}
            <Panel
              header={<PanelHeader title="Phân bố đánh giá" subtitle="Tất cả sản phẩm" />}
            >
              {data.ratingDist.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div style={{ display: "flex", gap: "1.25rem", alignItems: "center", flexWrap: "wrap" }}>
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie
                        data={data.ratingDist}
                        dataKey="count"
                        nameKey="rating"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={72}
                        paddingAngle={3}
                      >
                        {data.ratingDist.map((r) => {
                          const starColors = ["#9e3131", "#b8860b", "#b8860b", "#24613f", "#24613f"];
                          return <Cell key={r.rating} fill={starColors[r.rating - 1] ?? "#888"} />;
                        })}
                      </Pie>
                      <Tooltip
                        formatter={(v) => (typeof v === "number" ? v.toLocaleString() : String(v ?? ""))}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {[5, 4, 3, 2, 1].map((star) => {
                      const dist = data.ratingDist.find((r) => r.rating === star);
                      return (
                        <div key={star} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <Star size={12} fill="#d4a017" color="#d4a017" />
                          <span style={{ fontSize: "0.8rem", fontWeight: 600, flex: 1 }}>{star} sao</span>
                          <span style={{ fontSize: "0.8rem", fontWeight: 800 }}>{dist?.count ?? 0}</span>
                          <span style={{ fontSize: "0.7rem", color: "#bbb", width: 36, textAlign: "right" }}>
                            {dist?.pct ?? 0}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </Panel>
          </div>

          {/* Coupon Usage in Products */}
          {data.couponUsage.length > 0 && (
            <div style={{ marginBottom: "1.5rem" }}>
              <Panel
                header={
                  <PanelHeader title="Hiệu quả mã giảm giá" subtitle="Tất cả thời gian" />
                }
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {data.couponUsage.map((c) => (
                    <div
                      key={c.code}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.875rem",
                        padding: "0.875rem 1rem",
                        borderRadius: 10,
                        border: "1px solid rgba(0,0,0,0.06)",
                        background: "#fafaf8",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          letterSpacing: "0.08em",
                          color: "#111",
                          background: "#fff",
                          border: "1px solid rgba(0,0,0,0.08)",
                          padding: "0.3rem 0.6rem",
                          borderRadius: 6,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {c.code}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            color: "#222",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {c.name}
                        </div>
                        <div style={{ fontSize: "0.7rem", color: "#999", marginTop: "0.1rem" }}>
                          {formatCurrency(c.totalDiscount)} đã giảm
                        </div>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "#111" }}>
                          {c.usedCount} lần
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          )}
        </>
      )}

      {/* ═══════════════════════════════════════════════
          CUSTOMERS
      ════════════════════════════════════════════════ */}
      {activeTab === "customers" && (
        <>
          <div style={{ ...S.grid, marginBottom: "1.5rem" }}>
            <div style={gridItem(2)}>
              <KpiCard
                label="Tổng khách hàng"
                value={data.allCustomers.toLocaleString()}
                sub="Tất cả thời gian"
                icon={ICONS.users}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="Khách mới (30 ngày)"
                value={`${data.newCustomers30}`}
                chips={[
                  { label: `+${data.newCustomers7} tuần`, variant: "up" },
                  { label: `+${data.newCustomers90} 90d`, variant: "soft" },
                ]}
                icon={ICONS.userplus}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="Wishlist"
                value={data.totalWishlistItems.toLocaleString()}
                sub="Sản phẩm yêu thích"
                icon={ICONS.heart}
                variant="accent"
              />
            </div>
          </div>

          <div style={{ marginBottom: "1.5rem" }}>
            <Panel
              header={
                <PanelHeader
                  title="Top khách hàng chi tiêu"
                  subtitle="Tất cả thời gian · Theo tổng chi tiêu"
                />
              }
            >
              {data.topCustomers.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div>
                  {data.topCustomers.map((c, i) => {
                    const initials = c.name
                      .split(" ")
                      .slice(-2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase() || c.email[0]?.toUpperCase() || "?";
                    const colors = ["#111", "#b8860b", "#1e3a5f", "#24613f", "#9e3131"];
                    return (
                      <div
                        key={c.email}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "1rem",
                          padding: "1rem 0",
                          borderBottom:
                            i < data.topCustomers.length - 1
                              ? "1px solid rgba(0,0,0,0.04)"
                              : "none",
                        }}
                      >
                        <div
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "0.82rem",
                            fontWeight: 800,
                            color: "#fff",
                            flexShrink: 0,
                            background: colors[i % colors.length],
                          }}
                        >
                          {initials}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: "0.85rem",
                              fontWeight: 700,
                              color: "#111",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {c.name}
                          </div>
                          <div
                            style={{
                              fontSize: "0.72rem",
                              color: "#aaa",
                              marginTop: "0.15rem",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {c.email}
                          </div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "#111" }}>
                            {c.orderCount} đơn
                          </div>
                          <div
                            style={{
                              fontSize: "0.65rem",
                              fontWeight: 700,
                              textTransform: "uppercase",
                              letterSpacing: "0.06em",
                              color: "#bbb",
                              marginTop: "0.1rem",
                            }}
                          >
                            Tổng chi
                          </div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "#111" }}>
                            {formatCurrency(c.totalSpend)}
                          </div>
                          <div
                            style={{
                              fontSize: "0.65rem",
                              fontWeight: 700,
                              textTransform: "uppercase",
                              letterSpacing: "0.06em",
                              color: "#bbb",
                              marginTop: "0.1rem",
                            }}
                          >
                            Chi tiêu
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>

          <div style={{ ...S.twoCol }}>
            <Panel header={<PanelHeader title="Đơn hàng theo khu vực" subtitle="Phân bố địa lý" />}>
              {data.geoOrders.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div>
                  {data.geoOrders.slice(0, 8).map((g) => {
                    const pct = geoMax > 0 ? (g.count / geoMax) * 100 : 0;
                    return (
                      <div
                        key={g.city}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.75rem",
                          marginBottom: "0.625rem",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            color: "#333",
                            flex: 1,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {g.city}
                        </span>
                        <div
                          style={{
                            flex: "0 0 80px",
                            height: 4,
                            background: "rgba(0,0,0,0.05)",
                            borderRadius: 2,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              background: "linear-gradient(90deg,#111,#555)",
                              borderRadius: 2,
                              width: `${pct}%`,
                              transition: "width 0.8s cubic-bezier(0.34,1.2,0.64,1)",
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontSize: "0.78rem",
                            fontWeight: 800,
                            color: "#111",
                            minWidth: 40,
                            textAlign: "right",
                          }}
                        >
                          {g.count} đơn
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>

            <Panel header={<PanelHeader title="Mã giảm giá" subtitle="Hiệu quả sử dụng" />}>
              {data.couponUsage.length === 0 ? (
                <div style={S.empty}>Chưa có mã nào được sử dụng.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {data.couponUsage.map((c) => (
                    <div
                      key={c.code}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.875rem",
                        padding: "0.875rem 1rem",
                        borderRadius: 10,
                        border: "1px solid rgba(0,0,0,0.06)",
                        background: "#fafaf8",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          letterSpacing: "0.08em",
                          color: "#111",
                          background: "#fff",
                          border: "1px solid rgba(0,0,0,0.08)",
                          padding: "0.3rem 0.6rem",
                          borderRadius: 6,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {c.code}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            color: "#222",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {c.name}
                        </div>
                        <div style={{ fontSize: "0.7rem", color: "#999", marginTop: "0.1rem" }}>
                          {formatCurrency(c.totalDiscount)} giảm
                        </div>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "#111" }}>
                          {c.usedCount} lần
                        </div>
                        <div style={{ fontSize: "0.68rem", fontWeight: 700, color: "#b8860b" }}>
                          TB {formatCurrency(Math.round(c.totalDiscount / Math.max(c.usedCount, 1)))}/lần
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        </>
      )}

      {/* ═══════════════════════════════════════════════
          ORDERS
      ════════════════════════════════════════════════ */}
      {activeTab === "orders" && (
        <>
          <div style={{ ...S.grid, marginBottom: "1.5rem" }}>
            <div style={gridItem(2)}>
              <KpiCard
                label="Tổng đơn hàng"
                value={data.allOrders.toLocaleString()}
                sub={`TB ${formatCurrency(avgOrderValue)}/đơn`}
                icon={ICONS.orders}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="30 ngày qua"
                value={`${data.orders30}`}
                chips={[{ label: formatCurrency(data.revenue30), variant: "soft" }]}
                icon={ICONS.calendar}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="7 ngày qua"
                value={`${data.orders7}`}
                chips={[{ label: formatCurrency(data.revenue7), variant: "white" }]}
                icon={ICONS.trend}
                variant="navy"
              />
            </div>
          </div>

          <div style={{ marginBottom: "1.5rem" }}>
            <Panel
              header={
                <PanelHeader
                  title="Số đơn hàng theo ngày"
                  subtitle={`${periodOrders} đơn · ${periodDays} ngày`}
                  action={<PeriodTabs value={chartPeriod} onChange={setChartPeriod} />}
                />
              }
            >
              {chartData.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    data={chartData}
                    margin={{ top: 5, right: 5, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(0,0,0,0.04)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tickFormatter={shortDate}
                      tick={{ fontSize: 11, fill: "#bbb" }}
                      tickLine={false}
                      axisLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#bbb" }}
                      tickLine={false}
                      axisLine={false}
                      width={30}
                      allowDecimals={false}
                    />
                    <Tooltip content={<CountTooltip />} />
                    <Bar dataKey="orders" name="Đơn hàng" fill="#111" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Panel>
          </div>

          <div style={{ ...S.twoCol, marginBottom: "1.5rem" }}>
            <Panel header={<PanelHeader title="Trạng thái đơn hàng" subtitle="Phân bố" />}>
              {data.statusBreakdown.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    gap: "1.25rem",
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie
                        data={data.statusBreakdown}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={72}
                        paddingAngle={3}
                      >
                        {data.statusBreakdown.map((s) => (
                          <Cell key={s.status} fill={STATUS_COLOR[s.status] ?? "#888"} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) =>
                          typeof v === "number" ? v.toLocaleString() : String(v ?? "")
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {data.statusBreakdown.map((s) => (
                      <div key={s.status} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <div
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: "50%",
                            background: STATUS_COLOR[s.status] ?? "#888",
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ fontSize: "0.8rem", fontWeight: 600, flex: 1 }}>
                          {STATUS_LABEL[s.status] ?? s.status}
                        </span>
                        <span style={{ fontSize: "0.8rem", fontWeight: 800 }}>
                          {s.count.toLocaleString()}
                        </span>
                        <span style={{ fontSize: "0.7rem", color: "#bbb", width: 36, textAlign: "right" }}>
                          {s.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Panel>

            <Panel header={<PanelHeader title="Phễu đơn hàng" subtitle="Chi tiết theo trạng thái" />}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
                {data.funnel.map((f, i) => {
                  const pct = funnelMax > 0 ? Math.round((f.count / funnelMax) * 100) : 0;
                  return (
                    <div key={f.key}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: "0.4rem",
                        }}
                      >
                        <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "#333" }}>
                          {f.label}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                          <span style={{ fontSize: "0.88rem", fontWeight: 800, color: "#111" }}>
                            {f.count.toLocaleString()}
                          </span>
                          <span
                            style={{
                              fontSize: "0.7rem",
                              color: "#aaa",
                              minWidth: 36,
                              textAlign: "right",
                            }}
                          >
                            {pct}%
                          </span>
                        </div>
                      </div>
                      <div
                        style={{
                          height: 6,
                          background: "rgba(0,0,0,0.05)",
                          borderRadius: 3,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            ...S.funnelBar(i),
                            height: "100%",
                            borderRadius: 3,
                            width: `${pct}%`,
                            transition: "width 0.8s cubic-bezier(0.34,1.2,0.64,1)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>

          <Panel header={<PanelHeader title="Hoạt động gần đây" subtitle="8 đơn hàng mới nhất" />}>
            {data.recentOrders.length === 0 ? (
              <div style={S.empty}>Chưa có đơn hàng nào.</div>
            ) : (
              <div>
                {data.recentOrders.map((o) => {
                  const isComplete = o.status === "completed" || o.status === "delivered";
                  const isFail = o.status === "cancelled" || o.status === "failed";
                  const isProcess = o.status === "processing" || o.status === "shipped";
                  const dotColor = isComplete
                    ? "#24613f"
                    : isFail
                      ? "#9e3131"
                      : isProcess
                        ? "#b8860b"
                        : "#bbb";
                  const dotShadow = isComplete
                    ? "0 0 0 3px rgba(36,97,63,0.15)"
                    : isFail
                      ? "0 0 0 3px rgba(158,49,49,0.12)"
                      : isProcess
                        ? "0 0 0 3px rgba(184,134,11,0.15)"
                        : "0 0 0 3px rgba(0,0,0,0.06)";
                  const badgeBg = STATUS_COLOR[o.status]
                    ? `${STATUS_COLOR[o.status]}18`
                    : "#f0f0f0";
                  return (
                    <div
                      key={o.id}
                      style={{
                        display: "flex",
                        gap: "0.875rem",
                        padding: "0.875rem 0",
                        borderBottom: "1px solid rgba(0,0,0,0.04)",
                      }}
                    >
                      <div
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: dotColor,
                          flexShrink: 0,
                          marginTop: "0.35rem",
                          boxShadow: dotShadow,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "0.82rem", color: "#333", lineHeight: 1.5 }}>
                          <strong style={{ fontWeight: 700, color: "#111" }}>{o.customerName}</strong>{" "}
                          đặt <strong style={{ fontWeight: 700, color: "#111" }}>#{o.orderNumber}</strong>{" "}
                          · <strong style={{ fontWeight: 700, color: "#111" }}>
                            {formatCurrency(o.grandTotal)}
                          </strong>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                            marginTop: "0.35rem",
                            flexWrap: "wrap",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "0.62rem",
                              fontWeight: 800,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                              padding: "0.2rem 0.5rem",
                              borderRadius: 4,
                              background: badgeBg,
                              color: STATUS_COLOR[o.status] ?? "#888",
                            }}
                          >
                            {STATUS_LABEL[o.status] ?? o.status}
                          </span>
                          <span style={{ fontSize: "0.7rem", color: "#bbb" }}>{timeAgo(o.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </>
      )}

      {/* ═══════════════════════════════════════════════
          REVIEWS
      ════════════════════════════════════════════════ */}
      {activeTab === "reviews" && (
        <>
          <div style={{ ...S.grid, marginBottom: "1.5rem" }}>
            <div style={gridItem(2)}>
              <KpiCard
                label="Tổng đánh giá"
                value={data.totalReviews.toLocaleString()}
                sub="Tất cả thời gian"
                icon={ICONS.star}
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="Điểm TB"
                value={data.avgRating.toFixed(1)}
                chips={[
                  { label: "trên 5 sao", variant: "gold" },
                ]}
                icon={<Star size={18} fill="#d4a017" />}
                variant="accent"
              />
            </div>
            <div style={gridItem(2)}>
              <KpiCard
                label="Đơn hàng"
                value={data.allOrders.toLocaleString()}
                sub="Tất cả thời gian"
                icon={ICONS.orders}
              />
            </div>
          </div>

          <div style={{ ...S.twoCol, marginBottom: "1.5rem" }}>
            <Panel
              header={<PanelHeader title="Phân bố đánh giá" subtitle="Theo số sao" />}
            >
              {data.ratingDist.length === 0 ? (
                <div style={S.empty}>Chưa có dữ liệu.</div>
              ) : (
                <div style={{ display: "flex", gap: "1.5rem", alignItems: "center", flexWrap: "wrap" }}>
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie
                        data={data.ratingDist}
                        dataKey="count"
                        nameKey="rating"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={72}
                        paddingAngle={3}
                      >
                        {data.ratingDist.map((r) => {
                          const starColors = ["#9e3131", "#b8860b", "#b8860b", "#24613f", "#24613f"];
                          return <Cell key={r.rating} fill={starColors[r.rating - 1] ?? "#888"} />;
                        })}
                      </Pie>
                      <Tooltip
                        formatter={(v) =>
                          typeof v === "number" ? v.toLocaleString() : String(v ?? "")
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {[5, 4, 3, 2, 1].map((star) => {
                      const dist = data.ratingDist.find((r) => r.rating === star);
                      const starColors = ["#d4a017", "#d4a017", "#b8860b", "#b8860b", "#9e3131"];
                      return (
                        <div key={star} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <Star size={14} fill={starColors[star - 1]} color={starColors[star - 1]} />
                          <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#111" }}>{star}</span>
                          <span style={{ fontSize: "0.8rem", fontWeight: 800, flex: 1 }}>
                            {dist?.count ?? 0}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: "#bbb", width: 36, textAlign: "right" }}>
                            {dist?.pct ?? 0}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </Panel>

            <Panel
              header={<PanelHeader title="Thống kê nhanh" subtitle="Đánh giá sản phẩm" />}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                {data.ratingDist.filter((r) => r.rating >= 4).length > 0 && (
                  <div
                    style={{
                      padding: "1rem",
                      borderRadius: 10,
                      border: "1px solid rgba(36,97,63,0.15)",
                      background: "rgba(36,97,63,0.04)",
                    }}
                  >
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "#24613f", marginBottom: "0.25rem" }}>
                      Đánh giá tích cực (4-5 sao)
                    </div>
                    <div style={{ fontSize: "1.5rem", fontWeight: 900, color: "#24613f" }}>
                      {(
                        data.ratingDist
                          .filter((r) => r.rating >= 4)
                          .reduce((sum, r) => sum + r.count, 0) /
                        Math.max(data.totalReviews, 1) *
                        100
                      ).toFixed(0)}%
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "#888", marginTop: "0.25rem" }}>
                      {data.ratingDist
                        .filter((r) => r.rating >= 4)
                        .reduce((sum, r) => sum + r.count, 0)
                        .toLocaleString()}{" "}
                      đánh giá
                    </div>
                  </div>
                )}

                {data.ratingDist.filter((r) => r.rating <= 2).length > 0 && (
                  <div
                    style={{
                      padding: "1rem",
                      borderRadius: 10,
                      border: "1px solid rgba(158,49,49,0.15)",
                      background: "rgba(158,49,49,0.04)",
                    }}
                  >
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "#9e3131", marginBottom: "0.25rem" }}>
                      Cần cải thiện (1-2 sao)
                    </div>
                    <div style={{ fontSize: "1.5rem", fontWeight: 900, color: "#9e3131" }}>
                      {(
                        data.ratingDist
                          .filter((r) => r.rating <= 2)
                          .reduce((sum, r) => sum + r.count, 0) /
                        Math.max(data.totalReviews, 1) *
                        100
                      ).toFixed(1)}%
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "#888", marginTop: "0.25rem" }}>
                      {data.ratingDist
                        .filter((r) => r.rating <= 2)
                        .reduce((sum, r) => sum + r.count, 0)
                        .toLocaleString()}{" "}
                      đánh giá
                    </div>
                  </div>
                )}

                <div
                  style={{
                    padding: "1rem",
                    borderRadius: 10,
                    border: "1px solid rgba(0,0,0,0.06)",
                    background: "#fafaf8",
                  }}
                >
                  <div style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "#888", marginBottom: "0.25rem" }}>
                    Điểm trung bình
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ fontSize: "1.5rem", fontWeight: 900, color: "#111" }}>
                      {data.avgRating.toFixed(1)}
                    </span>
                    <div style={{ display: "flex", gap: "0.15rem" }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={14}
                          fill={star <= Math.round(data.avgRating) ? "#d4a017" : "#ddd"}
                          color={star <= Math.round(data.avgRating) ? "#d4a017" : "#ddd"}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          {/* Recent Reviews List */}
          {data.recentReviews && data.recentReviews.length > 0 && (
            <div style={{ marginBottom: "1.5rem" }}>
              <Panel header={<PanelHeader title="Đánh giá gần đây" subtitle="Mới nhất" />}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {data.recentReviews.map((review, i) => (
                    <div
                      key={review.id}
                      style={{
                        display: "flex",
                        gap: "1rem",
                        padding: "1rem 0",
                        borderBottom:
                          i < data.recentReviews!.length - 1
                            ? "1px solid rgba(0,0,0,0.04)"
                            : "none",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.375rem" }}>
                          <div style={{ display: "flex", gap: "0.1rem" }}>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                size={12}
                                fill={star <= review.rating ? "#d4a017" : "#ddd"}
                                color={star <= review.rating ? "#d4a017" : "#ddd"}
                              />
                            ))}
                          </div>
                          <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#888" }}>
                            {review.customerName}
                          </span>
                          <span style={{ fontSize: "0.7rem", color: "#bbb" }}>
                            {timeAgo(review.createdAt)}
                          </span>
                        </div>
                        <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#111", marginBottom: "0.25rem" }}>
                          {review.productName}
                        </div>
                        {review.comment && (
                          <div style={{ fontSize: "0.78rem", color: "#666", lineHeight: 1.5 }}>
                            {review.comment.length > 150
                              ? `${review.comment.substring(0, 150)}...`
                              : review.comment}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          )}
        </>
      )}
    </div>
  );
}
