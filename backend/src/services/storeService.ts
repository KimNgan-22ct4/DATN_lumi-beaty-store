import type {
  Banner,
  Category,
  OrderItem,
  Page,
  Post,
  Prisma,
  Product,
  ProductImage,
  ProductVariant,
  Tag,
  User,
  Wishlist,
} from "@prisma/client";
import { prisma } from "../lib/prisma";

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
  tagRelations: any[];
  categoryRelations: any[];
};

type CartView = any;
type WishlistView = any;
type DashboardProduct = Product & {
  primaryCategory: Category | null;
};

const publishedWhere: Prisma.ProductWhereInput = {
  isActive: true,
  status: {
    in: ["published", "publish", "active"],
  },
};

export async function getNavigationData(): Promise<{
  categories: NavCategory[];
  stats: number;
}> {
  const [categories, stats] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        _count: {
          select: { products: true },
        },
      },
      take: 8,
    }),
    prisma.product.count({ where: publishedWhere }),
  ]);

  return { categories, stats };
}

export type NavCategoryNode = Category & {
  children: Category[];
};

export async function getNavCategoryTree(): Promise<NavCategoryNode[]> {
  return prisma.category.findMany({
    where: { isActive: true, parentId: null },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: {
      children: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
    },
  }) as unknown as NavCategoryNode[];
}

function catalogOrderBy(
  sort: string | undefined,
): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price_asc":
      return [{ priceMin: "asc" }];
    case "price_desc":
      return [{ priceMin: "desc" }];
    case "featured":
      return [{ isFeatured: "desc" }, { publishedAt: "desc" }];
    case "default":
    case "newest":
    default:
      return [{ publishedAt: "desc" }];
  }
}

function sanitizeFacetToken(raw: string) {
  return raw.trim().slice(0, 48).replace(/[%_'"\0\\]/g, "");
}

async function productIdsMatchingFacetTokens(tokens: string[]): Promise<Set<bigint> | null> {
  const cleaned = [...new Set(tokens.map(sanitizeFacetToken).filter(Boolean))];
  if (!cleaned.length) return null;
  const union = new Set<bigint>();
  for (const t of cleaned) {
    const pattern = `%${t}%`;
    const rows = await prisma.$queryRaw<Array<{ id: bigint }>>`
      SELECT DISTINCT v.product_id AS id
      FROM product_images v
      INNER JOIN products p ON p.id = v.product_id
      WHERE p.is_active = true
        AND p.status IN ('published', 'publish', 'active')
      LIMIT 800
    `.catch(() => [] as any[]);
    for (const r of rows) union.add(r.id);
  }
  return union;
}

export type ShopPlpMetadata = {
  categoryTree: NavCategoryNode[];
  categoryCounts: Record<string, number>;
  priceBounds: { min: number; max: number };
  facetColors: Array<{ label: string; count: number }>;
  facetSizes: Array<{ label: string; count: number }>;
  facetBrands: Array<{ label: string; count: number }>;
  popular: StorefrontProduct[];
};

export async function getShopPlpMetadata(): Promise<ShopPlpMetadata> {
  const [categoryTree, groupCounts, agg, popular, variants, allProducts] = await Promise.all([
    getNavCategoryTree(),
    prisma.categoryProduct.groupBy({
      by: ["categoryId"],
      where: {
        product: {
          isActive: true,
          status: { in: ["published", "publish", "active"] },
        },
      },
      _count: { _all: true },
    }),
    prisma.product.aggregate({
      where: publishedWhere,
      _min: { priceMin: true },
      _max: { priceMax: true },
    }),
    prisma.product.findMany({
      where: publishedWhere,
      orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
      take: 3,
      include: {
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
        primaryCategory: true,
        variants: {
          where: { isActive: true },
          orderBy: [{ isDefault: "desc" }, { id: "asc" }],
          take: 1,
        },
      },
    }) as unknown as StorefrontProduct[],
    prisma.productVariant.findMany({
      where: {
        isActive: true,
        product: { is: publishedWhere },
      },
      select: { optionValues: true },
      take: 800,
    }),
    prisma.product.findMany({
      where: publishedWhere,
      select: { meta: true },
    }),
  ]);

  const categoryCounts: Record<string, number> = {};
  const idToSlug = new Map<string, string>();
  const allCats = await prisma.category.findMany({
    where: { isActive: true },
    select: { id: true, slug: true },
  });
  for (const c of allCats) {
    idToSlug.set(c.id.toString(), c.slug);
  }
  for (const row of groupCounts) {
    const slug = idToSlug.get(row.categoryId.toString());
    if (slug) categoryCounts[slug] = row._count._all;
  }

  const minP = agg._min.priceMin != null ? Number(agg._min.priceMin) : 0;
  const maxP = agg._max.priceMax != null ? Number(agg._max.priceMax) : 0;
  const priceBounds = {
    min: minP,
    max: maxP > minP ? maxP : minP + 5_000_000,
  };

  const colorMap = new Map<string, number>();
  const sizeMap = new Map<string, number>();
  const brandMap = new Map<string, number>();

  for (const v of variants) {
    const ov = v.optionValues;
    if (!ov || typeof ov !== "object") continue;
    for (const [k, val] of Object.entries(ov as Record<string, unknown>)) {
      const key = k.toLowerCase();
      const label = String(val).trim();
      if (!label) continue;
      if (key.includes("màu") || key.includes("color") || key.includes("colour")) {
        colorMap.set(label, (colorMap.get(label) ?? 0) + 1);
      }
      if (
        key.includes("size") ||
        key.includes("kích") ||
        key === "sz" ||
        /^size$/i.test(k)
      ) {
        sizeMap.set(label, (sizeMap.get(label) ?? 0) + 1);
      }
    }
  }

  for (const p of allProducts) {
    const metaObj = p.meta as Record<string, unknown> | null;
    const brand = metaObj?.brand ? String(metaObj.brand).trim() : "";
    if (brand) {
      brandMap.set(brand, (brandMap.get(brand) ?? 0) + 1);
    }
  }

  const facetColors = [...colorMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([label, count]) => ({ label, count }));
  const facetSizes = [...sizeMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([label, count]) => ({ label, count }));
  const facetBrands = [...brandMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([label, count]) => ({ label, count }));

  return {
    categoryTree,
    categoryCounts,
    priceBounds,
    facetColors,
    facetSizes,
    facetBrands,
    popular,
  };
}

export async function getHomeData(): Promise<{
  heroProducts: StorefrontProduct[];
  featuredProducts: StorefrontProduct[];
  newestProducts: StorefrontProduct[];
  categories: Category[];
  posts: Post[];
  banners: Banner[];
}> {
  const [heroProducts, featuredProducts, newestProducts, categories, posts, banners] =
    await Promise.all([
      prisma.product.findMany({
        where: publishedWhere,
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          primaryCategory: true,
          variants: {
            where: { isActive: true },
            orderBy: [{ isDefault: "desc" }, { id: "asc" }],
            take: 1,
          },
        },
        orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
        take: 3,
      }),
      prisma.product.findMany({
        where: publishedWhere,
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          primaryCategory: true,
          variants: {
            where: { isActive: true },
            orderBy: [{ isDefault: "desc" }, { id: "asc" }],
            take: 1,
          },
        },
        orderBy: [{ isFeatured: "desc" }, { id: "desc" }],
        take: 8,
      }),
      prisma.product.findMany({
        where: publishedWhere,
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          primaryCategory: true,
          variants: {
            where: { isActive: true },
            orderBy: [{ isDefault: "desc" }, { id: "asc" }],
            take: 1,
          },
        },
        orderBy: { publishedAt: "desc" },
        take: 5,
      }),
      prisma.category.findMany({
        where: { isActive: true, parentId: null },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        take: 4,
      }),
      prisma.post.findMany({
        where: {
          status: { in: ["published", "publish", "active"] },
        },
        orderBy: { publishedAt: "desc" },
        take: 4,
      }),
      prisma.banner.findMany({
        where: {
          isActive: true,
          OR: [
            { startsAt: null },
            { startsAt: { lte: new Date() } },
          ],
          AND: [
            {
              OR: [
                { endsAt: null },
                { endsAt: { gte: new Date() } },
              ],
            },
          ],
        },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      }),
    ]);

  return {
    heroProducts: heroProducts as unknown as StorefrontProduct[],
    featuredProducts: featuredProducts as unknown as StorefrontProduct[],
    newestProducts: newestProducts as unknown as StorefrontProduct[],
    categories,
    posts,
    banners,
  };
}

export async function getTrendingProducts(
  categorySlug: string | undefined,
  take = 8,
): Promise<StorefrontProduct[]> {
  const where: Prisma.ProductWhereInput = { ...publishedWhere };
  if (categorySlug && categorySlug !== "all") {
    where.categoryRelations = {
      some: { category: { slug: categorySlug } },
    };
  }

  return prisma.product.findMany({
    where,
    include: {
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
      primaryCategory: true,
      variants: {
        where: { isActive: true },
        orderBy: [{ isDefault: "desc" }, { id: "asc" }],
        take: 1,
      },
    },
    orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
    take,
  }) as unknown as StorefrontProduct[];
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
  const page = input.page && input.page > 0 ? input.page : 1;
  const pageSize = 15;
  const where: Prisma.ProductWhereInput = { ...publishedWhere };

  const andConditions: Prisma.ProductWhereInput[] = [];

  if (input.query) {
    andConditions.push({
      OR: [
        { name: { contains: input.query, mode: "insensitive" as const } },
        { description: { contains: input.query, mode: "insensitive" as const } },
        { excerpt: { contains: input.query, mode: "insensitive" as const } },
      ],
    });
  }



  if (input.rating != null && input.rating > 0) {
    const matched = await prisma.review.groupBy({
      by: ["productId"],
      _avg: { rating: true },
      having: {
        rating: {
          _avg: { gte: input.rating },
        },
      },
    });
    const ids = matched.map((m) => m.productId);
    andConditions.push({ id: { in: ids.length ? ids : [0n] } });
  }

  const slugList =
    input.categorySlugs && input.categorySlugs.length > 0
      ? input.categorySlugs
      : input.categorySlug
        ? [input.categorySlug]
        : [];

  let resolvedSlugs: string[] = [];
  for (const slug of slugList) {
    if (slug === "skincare") {
      resolvedSlugs.push(
        "skincare",
        "cleanser",
        "toner",
        "serum",
        "moisturizer",
        "mask",
        "sunscreen",
        "makeup-remover-liquid",
        "makeup-remover-balm",
        "makeup-remover-oil",
        "cotton-pad"
      );
    } else if (slug === "makeup") {
      resolvedSlugs.push(
        "makeup",
        "foundation",
        "cushion",
        "powder",
        "concealer",
        "color-corrector",
        "blush",
        "contour",
        "highlighter",
        "lipstick",
        "eyeshadow",
        "mascara",
        "eyebrow",
        "eyeliner",
        "primer",
        "setting-spray"
      );
    } else if (slug === "hair-care") {
      resolvedSlugs.push(
        "hair-care",
        "shampoo",
        "conditioner",
        "hair-serum",
        "hair-mask"
      );
    } else if (slug === "fragrance") {
      resolvedSlugs.push(
        "fragrance",
        "perfume-women",
        "perfume-men",
        "body-mist"
      );
    } else if (slug === "cleansing-makeup-remover") {
      resolvedSlugs.push("makeup-remover-liquid", "makeup-remover-balm", "makeup-remover-oil", "cotton-pad");
    } else if (slug === "serum-treatment" || slug === "serum-essence" || slug === "serum-b5" || slug === "serum-acne-exfoliator" || slug === "serum-vitamin-c") {
      resolvedSlugs.push("serum");
    } else if (slug === "moisturizer-mask" || slug === "moisturizer-hydrate" || slug === "moisturizer-repair") {
      resolvedSlugs.push("moisturizer", "mask");
    } else if (slug === "base-makeup") {
      resolvedSlugs.push("foundation", "cushion", "powder", "concealer", "color-corrector", "contour", "highlighter", "primer");
    } else if (slug === "color-eye-makeup") {
      resolvedSlugs.push("blush", "mascara", "eyebrow", "eyeliner", "eyeshadow");
    } else if (slug === "makeup-tools" || slug === "makeup-sponge" || slug === "makeup-brush") {
      resolvedSlugs.push("primer");
    } else if (slug === "body-hair-care" || slug === "hair-care-legacy") {
      resolvedSlugs.push("hair-care", "shampoo", "conditioner", "hair-serum", "hair-mask");
    } else {
      resolvedSlugs.push(slug);
    }
  }

  if (resolvedSlugs.length === 1) {
    where.categoryRelations = {
      some: { category: { slug: resolvedSlugs[0] } },
    };
  } else if (resolvedSlugs.length > 1) {
    where.categoryRelations = {
      some: { category: { slug: { in: resolvedSlugs } } },
    };
  }

  if (input.tagSlug) {
    where.tagRelations = {
      some: { tag: { slug: input.tagSlug } },
    };
  }

  if (input.brands && input.brands.length > 0) {
    const brandFilters = input.brands.map((b) => ({
      meta: {
        path: ["brand"],
        equals: b,
      },
    }));
    andConditions.push({
      OR: brandFilters,
    });
  }

  if (input.priceMin != null && Number.isFinite(input.priceMin)) {
    andConditions.push({ priceMin: { gte: BigInt(Math.max(0, Math.floor(input.priceMin))) } });
  }
  if (input.priceMax != null && Number.isFinite(input.priceMax)) {
    andConditions.push({ priceMin: { lte: BigInt(Math.max(0, Math.floor(input.priceMax))) } });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  const colorIds = await productIdsMatchingFacetTokens(input.colorTokens ?? []);
  const sizeIds = await productIdsMatchingFacetTokens(input.sizeTokens ?? []);

  let variantIdFilter: Set<bigint> | null = null;
  if (colorIds && sizeIds) {
    variantIdFilter = new Set([...colorIds].filter((id) => sizeIds!.has(id)));
  } else if (colorIds) {
    variantIdFilter = colorIds;
  } else if (sizeIds) {
    variantIdFilter = sizeIds;
  }

  const useVariantFilter =
    Boolean(input.colorTokens?.length) || Boolean(input.sizeTokens?.length);

  if (useVariantFilter) {
    if (!variantIdFilter || variantIdFilter.size === 0) {
      const [categories, tags] = await Promise.all([
        prisma.category.findMany({
          where: { isActive: true, parentId: null },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        }),
        prisma.tag.findMany({ orderBy: { id: "desc" }, take: 10 }),
      ]);
      return {
        products: [],
        total: 0,
        currentPage: page,
        pageSize,
        categories,
        tags,
        category: null,
        tag: null,
      };
    }
    where.id = { in: [...variantIdFilter] };
  }

  const orderBy = catalogOrderBy(input.sort);
  const primarySlug = slugList[0] ?? input.categorySlug;

  const [products, total, categories, tags, category, tag] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 6 },
        primaryCategory: true,
        variants: {
          where: { isActive: true },
          orderBy: [{ isDefault: "desc" }, { id: "asc" }],
          take: 12,
        },
        reviews: { select: { rating: true } },
        orderItems: { select: { quantity: true } },
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.product.count({ where }),
    prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
    prisma.tag.findMany({ orderBy: { id: "desc" }, take: 10 }),
    primarySlug
      ? primarySlug === "makeup"
        ? Promise.resolve({
            id: 0n,
            parentId: null,
            name: "Trang điểm",
            slug: "makeup",
            description: "Tất cả sản phẩm trang điểm tại Lumi Beauty.",
            isActive: true,
            sortOrder: 0,
            legacySource: null,
            legacyId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          } as any)
        : primarySlug === "skincare"
          ? Promise.resolve({
              id: 0n,
              parentId: null,
              name: "Chăm sóc da mặt",
              slug: "skincare",
              description: "Routine dưỡng da hằng ngày cho nhiều loại da.",
              isActive: true,
              sortOrder: 0,
              legacySource: null,
              legacyId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            } as any)
        : primarySlug === "hair-care"
          ? Promise.resolve({
              id: 0n,
              parentId: null,
              name: "Chăm sóc tóc",
              slug: "hair-care",
              description: "Các sản phẩm chăm sóc tóc hư tổn, phục hồi, bóng mượt.",
              isActive: true,
              sortOrder: 0,
              legacySource: null,
              legacyId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            } as any)
        : primarySlug === "fragrance"
          ? Promise.resolve({
              id: 0n,
              parentId: null,
              name: "Nước hoa",
              slug: "fragrance",
              description: "Nước hoa cao cấp, body mist thơm mát suốt ngày dài.",
              isActive: true,
              sortOrder: 0,
              legacySource: null,
              legacyId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            } as any)
          : prisma.category.findUnique({ where: { slug: primarySlug } })
      : Promise.resolve(null),
    input.tagSlug
      ? prisma.tag.findUnique({ where: { slug: input.tagSlug } })
      : Promise.resolve(null),
  ]);

  const mappedProducts = products.map((p) => {
    const reviews = (p as any).reviews || [];
    const orderItems = (p as any).orderItems || [];
    const avgRating = reviews.length
      ? reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / reviews.length
      : 0;
    const salesCount = orderItems.reduce((sum: number, item: any) => sum + item.quantity, 0);

    return {
      ...p,
      rating: avgRating,
      salesCount: salesCount,
    };
  });

  return {
    products: mappedProducts as unknown as StorefrontProduct[],
    total,
    currentPage: page,
    pageSize,
    categories,
    tags,
    category,
    tag,
  };
}

export async function getProductData(
  slug: string,
): Promise<{
  product: ProductDetail;
  related: StorefrontProduct[];
} | null> {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      primaryCategory: true,
      variants: {
        where: { isActive: true },
        include: { images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] } },
        orderBy: [{ isDefault: "desc" }, { id: "asc" }],
      },
      tagRelations: { include: { tag: true } },
      categoryRelations: { include: { category: true } },
    },
  });

  if (!product || !product.isActive || !["published", "publish", "active"].includes(product.status)) {
    return null;
  }

  const related = await prisma.product.findMany({
    where: {
      ...publishedWhere,
      id: { not: product.id },
      primaryCategoryId: product.primaryCategoryId ?? undefined,
    },
    include: {
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
      primaryCategory: true,
      variants: {
        where: { isActive: true },
        orderBy: [{ isDefault: "desc" }, { id: "asc" }],
        take: 1,
      },
    },
    take: 4,
  });

  return {
    product: product as unknown as ProductDetail,
    related: related as unknown as StorefrontProduct[],
  };
}

export async function getPageData(slug: string): Promise<Page | null> {
  return prisma.page.findUnique({ where: { slug } });
}

export async function getProductReviews(productId: bigint): Promise<{
  reviews: any[];
  stats: { average: number | null; count: number; distribution: number[] };
}> {
  const reviews = await prisma.review.findMany({
    where: { productId, status: "approved" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      userId: true,
      productId: true,
      rating: true,
      title: true,
      body: true,
      status: true,
      verified: true,
      reply: true,
      repliedAt: true,
      createdAt: true,
      user: { select: { name: true } },
      _count: { select: { helpfulVotes: true } },
    },
  });

  const count = reviews.length;
  const average =
    count > 0
      ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10
      : null;

  const distribution = [1, 2, 3, 4, 5].map((star) =>
    reviews.filter((r) => r.rating === star).length,
  );

  return {
    reviews: reviews.map(({ _count, ...r }) => ({ ...r, helpfulCount: _count.helpfulVotes })),
    stats: { average, count, distribution },
  };
}

export async function getPostsData(): Promise<Array<Post & { author: User | null }>> {
  return prisma.post.findMany({
    where: { status: { in: ["published", "publish", "active"] } },
    orderBy: { publishedAt: "desc" },
    include: { author: true },
  });
}

export async function getPostData(
  slug: string,
): Promise<{
  post: Post & { author: User | null };
  latest: Post[];
} | null> {
  const post = await prisma.post.findUnique({
    where: { slug },
    include: { author: true },
  });

  if (!post) return null;

  const latest = await prisma.post.findMany({
    where: {
      status: { in: ["published", "publish", "active"] },
      id: { not: post.id },
    },
    orderBy: { publishedAt: "desc" },
    take: 4,
  });

  return { post, latest };
}

export async function getHeaderCounts(userId?: bigint, guestToken?: string) {
  if (!userId && !guestToken) {
    return {
      cartCount: 0,
      wishlistCount: 0,
    };
  }

  const [cart, wishlist] = await Promise.all([
    prisma.cart.findFirst({
      where: userId
        ? { userId, status: "active" }
        : { guestToken: guestToken ?? "", status: "active" },
      include: { items: true },
    }),
    prisma.wishlist.findFirst({
      where: userId ? { userId } : { guestToken: guestToken ?? "" },
      include: { items: true },
    }),
  ]);

  return {
    cartCount: cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
    wishlistCount: wishlist?.items.length ?? 0,
  };
}

export async function getCartData(userId?: bigint, guestToken?: string): Promise<CartView | null> {
  if (!userId && !guestToken) return null;

  return prisma.cart.findFirst({
    where: userId
      ? { userId, status: "active" }
      : { guestToken: guestToken ?? "", status: "active" },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: {
                orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                take: 1,
              },
              primaryCategory: true,
            },
          },
          variant: true,
        },
        orderBy: { id: "asc" },
      },
    },
  });
}

export async function getWishlistData(userId?: bigint, guestToken?: string): Promise<WishlistView | null> {
  if (!userId && !guestToken) return null;

  return prisma.wishlist.findFirst({
    where: userId ? { userId } : { guestToken: guestToken ?? "" },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: {
                orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                take: 1,
              },
              primaryCategory: true,
              variants: {
                where: { isActive: true },
                orderBy: [{ isDefault: "desc" }, { id: "asc" }],
                take: 1,
              },
            },
          },
          variant: true,
        },
        orderBy: { id: "desc" },
      },
    },
  });
}

export async function getAccountData(
  userId: bigint,
): Promise<{
  orders: any[];
  addresses: any[];
}> {
  const [orders, addresses] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      orderBy: { placedAt: "desc" },
      take: 10,
    }),
    prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { id: "desc" }],
    }),
  ]);

  return { orders, addresses };
}

export async function getOrderDetail(
  userId: bigint,
  orderId: bigint,
): Promise<any | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: {
      items: {
        include: {
          product: { select: { slug: true, images: { select: { path: true } } } },
          variant: true,
        },
      },
    },
  });
  return order;
}

export async function getAdminDashboardData(): Promise<{
  productCount: number;
  orderCount: number;
  customerCount: number;
  categoryCount: number;
  recentProducts: DashboardProduct[];
  recentOrders: any[];
}> {
  const [productCount, orderCount, customerCount, categoryCount, recentProducts, recentOrders] =
    await Promise.all([
      prisma.product.count(),
      prisma.order.count(),
      prisma.user.count({ where: { role: "customer" } }),
      prisma.category.count(),
      prisma.product.findMany({
        include: { primaryCategory: true },
        orderBy: { id: "desc" },
        take: 6,
      }),
      prisma.order.findMany({
        orderBy: { placedAt: "desc" },
        take: 6,
      }),
    ]);

  return {
    productCount,
    orderCount,
    customerCount,
    categoryCount,
    recentProducts: recentProducts as DashboardProduct[],
    recentOrders,
  };
}
