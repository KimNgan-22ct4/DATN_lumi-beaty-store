import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AdminMediaLibrary } from "@/components/admin/admin-media-library";
import { getMediaCategories, listMedia, resolveCategoryIds } from "@/lib/media";
import { MEDIA_UNCATEGORIZED } from "@/lib/media-shared";

export const metadata = { title: "Kho ảnh - Admin | Lumi Beauty" };

function firstStr(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function buildHref(q: string, cat: string, page = 1) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (cat) params.set("cat", cat);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/media?${query}` : "/admin/media";
}

export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    cat?: string | string[];
    page?: string | string[];
  }>;
}) {
  const sp = await searchParams;
  const q = firstStr(sp.q)?.trim() ?? "";
  const categories = await getMediaCategories();
  const categoryIds = resolveCategoryIds(categories, firstStr(sp.cat));
  const cat = categoryIds.length ? firstStr(sp.cat)! : "";
  const activeParent = categories.find(
    (parent) => parent.id === cat || parent.children.some((child) => child.id === cat),
  );

  const { items, page, pageCount } = await listMedia(q, Number(firstStr(sp.page)) || 1, categoryIds);

  const itemClass = (active: boolean) => `media-nav__item ${active ? "media-nav__item--active" : ""}`;

  return (
    <AdminMediaLibrary
      items={items}
      q={q}
      cat={cat}
      categories={categories}
      sidebar={
        <nav className="media-nav" aria-label="Lọc ảnh theo danh mục">
          <p className="media-nav__title">Danh mục</p>
          <Link scroll={false} href={buildHref(q, "")} className={itemClass(!cat)}>
            Tất cả ảnh
          </Link>
          {categories.map((parent) => {
            const isOpen = activeParent?.id === parent.id;
            return (
              <div key={parent.id}>
                <Link
                  scroll={false}
                  href={buildHref(q, parent.id)}
                  className={`${itemClass(cat === parent.id)} ${isOpen ? "media-nav__item--open" : ""}`}
                >
                  {parent.name}
                  <ChevronRight size={15} />
                </Link>
                {isOpen ? (
                  <div className="media-nav__children">
                    {parent.children.map((child) => (
                      <Link
                        key={child.id}
                        scroll={false}
                        href={buildHref(q, child.id)}
                        className={itemClass(cat === child.id)}
                      >
                        {child.name}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
          <Link
            scroll={false}
            href={buildHref(q, MEDIA_UNCATEGORIZED)}
            className={itemClass(cat === MEDIA_UNCATEGORIZED)}
          >
            Khác
          </Link>
        </nav>
      }
      pagination={
        pageCount > 1 ? (
          <div key="pagination" className="admin-pagination">
            <span className="admin-pagination__info">Trang {page} / {pageCount}</span>
            <div className="admin-pagination__btns">
              {page > 1 ? <Link className="btn-secondary" href={buildHref(q, cat, page - 1)}>Trang trước</Link> : null}
              {page < pageCount ? <Link className="btn-secondary" href={buildHref(q, cat, page + 1)}>Trang sau</Link> : null}
            </div>
          </div>
        ) : null
      }
    />
  );
}
