import Link from "next/link";
import { SocialFollow } from "@/components/ui/social-follow";
import { ContactForm } from "@/components/ui/contact-form";
import { getPageData } from "@/lib/store";

export const metadata = {
  title: "Liên hệ — Lumi Beauty",
  description: "Liên hệ với Lumi Beauty. Chúng tôi luôn sẵn sàng tư vấn làm đẹp và hỗ trợ bạn.",
};

/** Bản đồ cửa hàng Lumi Beauty tại Đà Nẵng */
const MAP_EMBED_SRC =
  "https://www.google.com/maps?q=566+Nui+Thanh+Da+Nang&z=15&hl=vi&output=embed";

const STORE = {
  address: "566 Núi Thành, Đà Nẵng",
  phone: "(+84) 1900 6868",
  /** Chuẩn tel: — chỉ số và dấu + */
  phoneTel: "+8419006868",
  email: "hello@lumibeauty.vn",
};

export default async function ContactPage() {
  const page = await getPageData("contact");

  return (
    <div className="contact-page">
      <header className="contact-page__masthead">
        <h1 className="contact-page__title">{page?.title ?? "Liên hệ"}</h1>
        <nav className="contact-page__crumb" aria-label="Breadcrumb">
          <Link href="/">Trang chủ</Link>
          <span aria-hidden> / </span>
          <span>Liên hệ</span>
        </nav>
      </header>

      <section className="contact-page__map-wrap" aria-label="Bản đồ">
        <iframe
          title="Bản đồ cửa hàng Lumi Beauty"
          src={MAP_EMBED_SRC}
          className="contact-page__map"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </section>

      <section className="contact-page__band">
        <div className="container-shell contact-page__inner">
          <h2 className="contact-page__section-title">Liên hệ ngay</h2>

          <div className="contact-page__split">
            <ContactForm />

            <div className="contact-info">
              <dl className="contact-info__list">
                <div className="contact-info__row">
                  <dt>Địa chỉ</dt>
                  <dd>{STORE.address}</dd>
                </div>
                <div className="contact-info__row">
                  <dt>Số điện thoại</dt>
                  <dd>
                    <a href={`tel:${STORE.phoneTel}`}>{STORE.phone}</a>
                  </dd>
                </div>
                <div className="contact-info__row">
                  <dt>Email</dt>
                  <dd>
                    <a href={`mailto:${STORE.email}`}>{STORE.email}</a>
                  </dd>
                </div>
              </dl>

              {page?.body ? (
                <div
                  className="contact-info__cms content-body"
                  dangerouslySetInnerHTML={{ __html: page.body }}
                />
              ) : null}

              <SocialFollow className="contact-info__social-wrap" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
