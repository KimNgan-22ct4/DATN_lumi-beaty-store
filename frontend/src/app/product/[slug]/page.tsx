import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/product/product-card";
import { ProductReviews } from "@/components/product/product-reviews";
import { ProductDetailContainer } from "@/components/product/product-detail-container";
import { getProductData, getProductReviews } from "@/lib/store";
import { getReviewEligibility } from "@/lib/reviews";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getProductData(slug);
  if (!data) return { title: "Sản phẩm — Lumi Beauty" };
  return {
    title: `${data.product.name} — Lumi Beauty`,
    description: data.product.excerpt ?? data.product.name,
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [data, user] = await Promise.all([
    getProductData(slug),
    getCurrentUser(),
  ]);
  if (!data) notFound();

  const reviewData = await getProductReviews(data.product.id);

  const [eligibility, votes] = user
    ? await Promise.all([
        getReviewEligibility(user.id, BigInt(String(data.product.id))),
        prisma.reviewHelpfulVote.findMany({
          where: { userId: user.id, review: { productId: BigInt(String(data.product.id)) } },
          select: { reviewId: true },
        }),
      ])
    : [null, []];
  const viewer = {
    loggedIn: !!user,
    userId: user ? user.id.toString() : null,
    canReview: eligibility?.ok === true,
    reviewMessage: eligibility && !eligibility.ok ? eligibility.message : null,
    votedIds: votes.map((v) => v.reviewId.toString()),
  };
  const product = data.product;

  return (
    <div className="product-detail-page">
      <header className="product-detail-page__breadcrumb">
        <div className="container-shell">
          <nav aria-label="Breadcrumb">
            <Link href="/">Trang chủ</Link>
            <span aria-hidden> / </span>
            <Link href="/shop">Sản phẩm</Link>
            {product.primaryCategory ? (
              <>
                <span aria-hidden> / </span>
                <Link href={`/shop?category=${product.primaryCategory.slug}`}>
                  {product.primaryCategory.name}
                </Link>
              </>
            ) : null}
          </nav>
        </div>
      </header>

      <ProductDetailContainer product={product as any} userLoggedIn={!!user} />

      {data.related.length ? (
        <section className="product-detail-page__related">
          <div className="container-shell">
            <h2 className="product-detail-page__related-title">Sản phẩm liên quan</h2>
            <div className="product-grid product-grid--4">
              {data.related.map((item) => (
                <ProductCard key={item.id.toString()} product={item} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <div className="container-shell">
        <ProductReviews
          productId={data.product.id.toString()}
          reviews={reviewData.reviews}
          stats={reviewData.stats}
          viewer={viewer}
        />
      </div>
    </div>
  );
}
