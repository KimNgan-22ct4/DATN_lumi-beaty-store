import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Eye, MessageCircle, User } from "lucide-react";
import { StoriesNewsletter } from "@/components/ui/stories-newsletter";
import {
  getStoryCardDisplay,
  postChuyenSlug,
  STORY_POPULAR_TAGS,
  STORY_SIDEBAR_CATEGORIES,
} from "@/lib/post-display";
import { getPostsData } from "@/lib/store";

export const metadata = {
  title: "Blog Làm Đẹp — Lumi Beauty",
  description: "Cập nhật xu hướng làm đẹp, tips skincare và câu chuyện từ Lumi Beauty.",
};
export const dynamic = "force-dynamic";
import { excerpt, formatCompactDate } from "@/lib/utils";

function filterPosts(
  posts: Awaited<ReturnType<typeof getPostsData>>,
  q: string | undefined,
  chuyenMuc: string | undefined,
) {
  let list = posts;
  if (chuyenMuc && chuyenMuc.length > 0) {
    list = list.filter((p) => postChuyenSlug(p) === chuyenMuc);
  }
  if (q && q.trim()) {
    const t = q.trim().toLowerCase();
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(t) ||
        excerpt(p.body, 400).toLowerCase().includes(t) ||
        (p.excerpt?.toLowerCase().includes(t) ?? false),
    );
  }
  return list;
}

export default async function StoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; "chuyen-muc"?: string }>;
}) {
  const { q, "chuyen-muc": chuyenMuc } = await searchParams;
  const posts = await getPostsData();
  const filtered = filterPosts(posts, q, chuyenMuc);
  const recentSidebar = posts.slice(0, 5);

  return (
    <div className="news-page">
      <header className="news-page__masthead">
        <h1 className="news-page__title">Tin tức & Mẹo Làm Đẹp</h1>
        <p className="news-page__lead">
          Cập nhật xu hướng skincare, makeup và review mỹ phẩm mới nhất dành cho phái đẹp.
        </p>
        <nav className="news-page__crumb" aria-label="Breadcrumb">
          <Link href="/">Trang chủ</Link>
          <span aria-hidden> &gt; </span>
          <span>Tin tức</span>
        </nav>
      </header>

      <div className="container-shell news-page__grid px-4 md:px-0">
        <div className="news-page__main">
          {filtered.length === 0 ? (
            <p className="news-page__empty">
              Không có bài viết phù hợp.{" "}
              <Link href="/stories" className="news-page__empty-link">
                Xem tất cả
              </Link>
            </p>
          ) : null}
          {filtered.map((post) => {
            const d = getStoryCardDisplay(post);
            const text =
              post.excerpt?.trim() ||
              excerpt(post.body, 200);
            return (
              <article key={post.id.toString()} className="news-card">
                <div className="news-card__media" style={{ position: "relative" }}>
                  <Image src={d.image} alt="" className="news-card__img" fill sizes="(max-width: 768px) 100vw, 50vw" />
                  <div className="news-card__tags">
                    {d.tags.map((tag) => (
                      <span key={tag} className="news-card__tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="news-card__meta">
                    <span className="news-card__meta-item">
                      <User size={14} strokeWidth={1.5} aria-hidden />
                      {d.authorName}
                    </span>
                    <span className="news-card__meta-item">
                      <CalendarDays size={14} strokeWidth={1.5} aria-hidden />
                      {formatCompactDate(post.publishedAt)}
                    </span>
                    <span className="news-card__meta-item">
                      <Eye size={14} strokeWidth={1.5} aria-hidden />
                      {d.views.toLocaleString("vi-VN")}
                    </span>
                    <span className="news-card__meta-item">
                      <MessageCircle size={14} strokeWidth={1.5} aria-hidden />
                      {d.comments}
                    </span>
                  </div>
                </div>
                <div className="news-card__body">
                  <p className="news-card__category">{d.category}</p>
                  <h2 className="news-card__headline">
                    <Link href={`/stories/${post.slug}`}>{post.title}</Link>
                  </h2>
                  <p className="news-card__excerpt">{text}</p>
                  <Link href={`/stories/${post.slug}`} className="news-card__more">
                    Xem thêm
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <aside className="news-page__sidebar" aria-label="Thanh bên">
          <form className="news-sidebar__search" action="/stories" method="get" role="search">
            {chuyenMuc ? (
              <input type="hidden" name="chuyen-muc" value={chuyenMuc} />
            ) : null}
            <label className="sr-only" htmlFor="stories-search-q">
              Tìm kiếm bài viết
            </label>
            <input
              id="stories-search-q"
              type="search"
              name="q"
              defaultValue={typeof q === "string" ? q : ""}
              placeholder="Tìm kiếm"
              className="news-sidebar__input"
            />
            <button type="submit" className="news-sidebar__search-btn">
              Tìm
            </button>
          </form>

          <div className="news-sidebar__block">
            <h3 className="news-sidebar__h">Chuyên mục</h3>
            <ul className="news-sidebar__list">
              {STORY_SIDEBAR_CATEGORIES.map((c) => {
                const active =
                  (c.href === "/stories" && !chuyenMuc) ||
                  (!!chuyenMuc && c.href.includes(`chuyen-muc=${chuyenMuc}`));
                return (
                  <li key={c.href}>
                    <Link
                      href={c.href}
                      className={
                        active
                          ? "news-sidebar__link news-sidebar__link--active"
                          : "news-sidebar__link"
                      }
                    >
                      {c.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="news-sidebar__block">
            <h3 className="news-sidebar__h">Bài viết mới</h3>
            <ul className="news-sidebar__recent">
              {recentSidebar.map((post) => {
                const thumb = getStoryCardDisplay(post).image;
                return (
                  <li key={post.id.toString()}>
                    <Link href={`/stories/${post.slug}`} className="news-sidebar__recent-link">
                      <span className="news-sidebar__thumb" style={{ position: "relative", display: "block" }}>
                        <Image src={thumb} alt="" fill sizes="60px" />
                      </span>
                      <span className="news-sidebar__recent-text">
                        <span className="news-sidebar__recent-title">{post.title}</span>
                        <span className="news-sidebar__recent-date">
                          {formatCompactDate(post.publishedAt)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="news-sidebar__block">
            <h3 className="news-sidebar__h">Từ khóa phổ biến</h3>
            <div className="news-sidebar__tags">
              {STORY_POPULAR_TAGS.map((tag) => (
                <Link
                  key={tag}
                  href={`/stories?q=${encodeURIComponent(tag)}`}
                  className="news-sidebar__tagpill"
                >
                  {tag}
                </Link>
              ))}
            </div>
          </div>

          <StoriesNewsletter />

          <div className="news-sidebar__social">
            <a href="#" className="news-sidebar__soc" aria-label="Facebook">
              <svg className="news-sidebar__soc-icon" viewBox="0 0 24 24" aria-hidden>
                <path
                  fill="currentColor"
                  d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
                />
              </svg>
            </a>
            <a href="#" className="news-sidebar__soc" aria-label="Instagram">
              <svg className="news-sidebar__soc-icon" viewBox="0 0 24 24" aria-hidden>
                <path
                  fill="currentColor"
                  d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"
                />
              </svg>
            </a>
            <a href="#" className="news-sidebar__soc" aria-label="YouTube">
              <svg className="news-sidebar__soc-icon" viewBox="0 0 24 24" aria-hidden>
                <path
                  fill="currentColor"
                  d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"
                />
              </svg>
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
