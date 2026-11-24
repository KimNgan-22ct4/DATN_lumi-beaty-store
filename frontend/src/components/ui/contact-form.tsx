"use client";

import { useActionState, useEffect, useRef } from "react";
import { contactAction, type ContactResult } from "@/app/actions/contact";

export function ContactForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(
    (prev: ContactResult | null, formData: FormData) => contactAction(prev, formData),
    null,
  );

  // Gửi thành công: xóa nội dung form, giữ lời cảm ơn phía trên
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <>
      {state ? (
        <p
          className={`contact-page__alert ${state.ok ? "contact-page__alert--ok" : "contact-page__alert--err"}`}
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      ) : null}
      <form ref={formRef} action={formAction} className="contact-page__form">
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
