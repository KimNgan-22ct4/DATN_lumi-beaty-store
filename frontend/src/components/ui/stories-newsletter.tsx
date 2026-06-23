"use client";

import { useState } from "react";

export function StoriesNewsletter() {
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <p className="news-sidebar__thanks">
        Cảm ơn bạn đã đăng ký. Kết nối backend sau để gửi email thật.
      </p>
    );
  }

  return (
    <form
      className="news-sidebar__newsletter"
      onSubmit={(e) => {
        e.preventDefault();
        setDone(true);
      }}
    >
      <h3 className="news-sidebar__nh3">Nhận bản tin từ chúng tôi</h3>
      <p className="news-sidebar__nlead">
        Ưu đãi, drop mới và bài đọc ngắn về training — không spam.
      </p>
      <input
        type="email"
        name="email"
        required
        autoComplete="email"
        placeholder="Email của bạn"
        className="news-sidebar__ninput"
      />
      <button type="submit" className="news-sidebar__nbtn">
        Gửi
      </button>
    </form>
  );
}
