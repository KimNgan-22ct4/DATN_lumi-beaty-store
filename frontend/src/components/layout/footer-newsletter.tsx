"use client";

import { useActionState } from "react";
import { subscribeNewsletterAction, type NewsletterState } from "@/app/actions/newsletter";

const initialState: NewsletterState = {
  ok: false,
  message: "",
};

export function FooterNewsletter() {
  const [state, formAction, pending] = useActionState(subscribeNewsletterAction, initialState);

  if (state.ok) {
    return (
      <p className="footer-newsletter__thanks">
        {state.message}
      </p>
    );
  }

  return (
    <form className="footer-newsletter__form" action={formAction}>
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: "absolute", left: "-9999px", top: "auto", width: "1px", height: "1px", overflow: "hidden" }}
      />
      <input
        type="email"
        name="email"
        required
        autoComplete="email"
        placeholder="Email"
        className="footer-newsletter__input"
      />
      <button type="submit" className="footer-newsletter__btn" disabled={pending}>
        {pending ? "..." : "Gửi"}
      </button>
      {state.message ? (
        <p className="footer-newsletter__error" role="status">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
