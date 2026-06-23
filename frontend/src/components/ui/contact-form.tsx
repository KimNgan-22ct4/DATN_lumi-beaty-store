"use client";

import { useActionState, useEffect } from "react";
import { contactAction, type ContactResult } from "@/app/actions/contact";

export function ContactForm() {
  const [state, formAction, isPending] = useActionState(
    (prev: ContactResult | null, formData: FormData) => contactAction(prev, formData),
    null,
  );

  // Successful submission — redirect
  useEffect(() => {
    if (state?.ok && state.redirectTo) {
      window.location.href = state.redirectTo;
    }
  }, [state]);

  if (state?.ok && state.redirectTo) {
    return (
      <p className="contact-page__alert contact-page__alert--ok">
        Đang chuyển hướng…
      </p>
    );
  }

  return (
    <>
      {state && !state.ok ? (
        <p className="contact-page__alert contact-page__alert--err" role="alert">
          {state.message}
        </p>
      ) : null}
      <form action={formAction} className="contact-page__form">
        <div className="contact-page__field">
          <label htmlFor="contact-phone">
            Số điện thoại <span className="contact-page__req">*</span>
          </label>
          <input
            id="contact-phone"
            name="phone"
            type="tel"
            required
            autoComplete="tel"
            placeholder="Ví dụ: 0901 234 567"
            className="contact-page__input"
          />
        </div>
        <div className="contact-page__field">
          <label htmlFor="contact-message">Nội dung</label>
          <textarea
            id="contact-message"
            name="message"
            rows={6}
            placeholder="Bạn cần tư vấn size, đơn hàng, đổi trả…"
            className="contact-page__textarea"
          />
        </div>
        <button type="submit" className="contact-page__submit" disabled={isPending}>
          {isPending ? "Đang gửi…" : "Gửi liên hệ"}
        </button>
      </form>
    </>
  );
}
