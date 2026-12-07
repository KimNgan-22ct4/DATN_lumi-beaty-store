import type {
  Address,
  Banner,
  Cart,
  CartItem,
  Category,
  CategoryProduct,
  Order,
  OrderItem,
  Page,
  Post,
  Product,
  ProductImage,
  ProductTag,
  ProductVariant,
  Tag,
  User,
  Wishlist,
  WishlistItem,
} from "@prisma/client";
import { getAuthContext } from "@/lib/auth";
import { internalApiHeaders } from "@/lib/env";

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL || "http://localhost:5000";

async function fetchJson(path: string, options?: RequestInit) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...internalApiHeaders(),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch from API: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

type NavCategory = Category & {
  _count: {
    products: number;
  };
};

type StorefrontProduct = Product & {
  images: ProductImage[];
  primaryCategory: Category | null;
  variants: ProductVariant[];
};

type ProductDetail = Product & {
  images: ProductImage[];
  primaryCategory: Category | null;
  variants: ProductVariant[];
  tagRelations: Array<ProductTag & { tag: Tag }>;
  categoryRelations: Array<CategoryProduct & { category: Category }>;
};

type CartView = Cart & {
  items: Array<
    CartItem & {
      product: Product & {
        images: ProductImage[];
        primaryCategory: Category | null;
      };
      variant: ProductVariant | null;
    }
  >;
};

type WishlistView = Wishlist & {
  items: Array<
    WishlistItem & {
      product: Product & {
        images: ProductImage[];
        primaryCategory: Category | null;
        variants: ProductVariant[];
      };
      variant: ProductVariant | null;
    }
  >;
};

type DashboardProduct = Product & {
  primaryCategory: Category | null;
};

export type NavCategoryNode = Category & {
  children: Category[];
};

export async function getNavigationData(): Promise<{
  categories: NavCategory[];
  stats: number;
}> {
  return fetchJson("/api/navigation", { next: { revalidate: 60 } });
}

export async function getNavCategoryTree(): Promise<NavCategoryNode[]> {
  return fetchJson("/api/navigation-tree", { next: { revalidate: 60 } });
}

export type ShopPlpMetadata = {
  categoryTree: NavCategoryNode[];
  categoryCounts: Map<string, number>;
  priceBounds: { min: number; max: number };
  facetColors: Array<{ label: string; count: number }>;
  facetSizes: Array<{ label: string; count: number }>;
  facetBrands: Array<{ label: string; count: number }>;
  popular: StorefrontProduct[];
};

export async function getShopPlpMetadata(): Promise<ShopPlpMetadata> {
  const data = await fetchJson("/api/plp-metadata", { cache: "no-store" });
  data.categoryCounts = new Map(Object.entries(data.categoryCounts));
  return data;
}

export async function getHomeData(): Promise<{
  heroProducts: StorefrontProduct[];
  featuredProducts: StorefrontProduct[];
  newestProducts: StorefrontProduct[];
  categories: Category[];
  posts: Post[];
  banners: Banner[];
}> {
  return fetchJson("/api/home", { cache: "no-store" });
}

export async function getTrendingProducts(
  categorySlug: string | undefined,
  take = 8,
): Promise<StorefrontProduct[]> {
  const qs = new URLSearchParams();
  if (categorySlug) qs.set("category", categorySlug);
  qs.set("take", String(take));
  return fetchJson(`/api/trending?${qs.toString()}`, { cache: "no-store" });
}

export async function getCatalogData(input: {
  categorySlug?: string;
  categorySlugs?: string[];
  tagSlug?: string;
  query?: string;
  page?: number;
  sort?: string;
  priceMin?: number;
  priceMax?: number;
  colorTokens?: string[];
  sizeTokens?: string[];
  brands?: string[];
  rating?: number;
}): Promise<{
  products: StorefrontProduct[];
  total: number;
  currentPage: number;
  pageSize: number;
  categories: Category[];
  tags: Tag[];
  category: Category | null;
  tag: Tag | null;
}> {
  const qs = new URLSearchParams();
  if (input.categorySlug) qs.set("categorySlug", input.categorySlug);
  if (input.categorySlugs) qs.set("categorySlugs", input.categorySlugs.join(","));
  if (input.tagSlug) qs.set("tagSlug", input.tagSlug);
  if (input.query) qs.set("query", input.query);
  if (input.page) qs.set("page", String(input.page));
  if (input.sort) qs.set("sort", input.sort);
  if (input.priceMin != null) qs.set("priceMin", String(input.priceMin));
  if (input.priceMax != null) qs.set("priceMax", String(input.priceMax));
  if (input.colorTokens) qs.set("colors", input.colorTokens.join(","));
  if (input.sizeTokens) qs.set("sizes", input.sizeTokens.join(","));
  if (input.brands) qs.set("brands", input.brands.join(","));
  if (input.rating) qs.set("rating", String(input.rating));

  return fetchJson(`/api/catalog?${qs.toString()}`, { cache: "no-store" });
}

export async function getProductData(
  slug: string,
): Promise<{
  product: ProductDetail;
  related: StorefrontProduct[];
} | null> {
  try {
    return await fetchJson(`/api/product/${slug}`, { cache: "no-store" });
  } catch {
    return null;
  }
}

export async function getPageData(slug: string): Promise<Page | null> {
  try {
    return await fetchJson(`/api/page/${slug}`, { cache: "no-store" });
  } catch {
    return null;
  }
}

export type ReviewWithUser = {
  id: bigint;
  userId: bigint;
  productId: bigint;
  rating: number;
  title: string | null;
  body: string | null;
  status: string;
  verified?: boolean;
  helpfulCount?: number;
  reply: string | null;
  repliedAt: Date | string | null;
  createdAt: Date | string | null;
  user: { name: string };
};

export async function getProductReviews(productId: bigint): Promise<{
  reviews: ReviewWithUser[];
  stats: { average: number | null; count: number; distribution: number[] };
}> {
  return fetchJson(`/api/reviews/${productId}`, { cache: "no-store" });
}

export async function getPostsData(): Promise<Array<Post & { author: User | null }>> {
  return fetchJson("/api/posts", { cache: "no-store" });
}

export async function getPostData(
  slug: string,
): Promise<{
  post: Post & { author: User | null };
  latest: Post[];
} | null> {
  try {
    return await fetchJson(`/api/post/${slug}`, { cache: "no-store" });
  } catch {
    return null;
  }
}

export async function getHeaderCounts() {
  const { user, guestToken } = await getAuthContext();
  const headers: Record<string, string> = {};
  if (user) headers["x-user-id"] = user.id.toString();
  if (guestToken) headers["x-guest-token"] = guestToken;

  return fetchJson("/api/header-counts", { headers, cache: "no-store" });
}

export async function getCartData(): Promise<CartView | null> {
  const { user, guestToken } = await getAuthContext();
  const headers: Record<string, string> = {};
  if (user) headers["x-user-id"] = user.id.toString();
  if (guestToken) headers["x-guest-token"] = guestToken;

  try {
    return await fetchJson("/api/cart", { headers, cache: "no-store" });
  } catch {
    return null;
  }
}

export async function getWishlistData(): Promise<WishlistView | null> {
  const { user, guestToken } = await getAuthContext();
  const headers: Record<string, string> = {};
  if (user) headers["x-user-id"] = user.id.toString();
  if (guestToken) headers["x-guest-token"] = guestToken;

  try {
    return await fetchJson("/api/wishlist", { headers, cache: "no-store" });
  } catch {
    return null;
  }
}

export async function getAccountData(
  userId: bigint,
): Promise<{
  orders: Order[];
  addresses: Address[];
}> {
  return fetchJson(`/api/account/${userId}`, { cache: "no-store" });
}

export type OrderDetail = Order & { items: Array<OrderItem & { product: { slug: string; images: { path: string }[] } | null; variant: ProductVariant | null }> };

export async function getOrderDetail(
  userId: bigint,
  orderId: bigint,
): Promise<OrderDetail | null> {
  const headers: Record<string, string> = {
    "x-user-id": userId.toString(),
  };
  try {
    return await fetchJson(`/api/order/${orderId}`, { headers, cache: "no-store" });
  } catch {
    return null;
  }
}

export async function getAdminDashboardData(): Promise<{
  productCount: number;
  orderCount: number;
  customerCount: number;
  categoryCount: number;
  recentProducts: DashboardProduct[];
  recentOrders: Order[];
}> {
  return fetchJson("/api/admin/dashboard", { cache: "no-store" });
}
