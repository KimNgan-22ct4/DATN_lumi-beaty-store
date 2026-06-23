# BUGS.md — Lumi Beauty

Tài liệu theo dõi bug đã phát hiện và xử lý trong quá trình QA.

## Đã sửa

| # | Mô tả | File | Trạng thái |
|---|---|---|---|
| 1 | Hydration mismatch icon trái tim wishlist (fill/stroke/strokeWidth khác nhau server vs client) | `src/components/product-quick-action.tsx` | ✅ Fixed |
| 2 | `CAST(... AS UNSIGNED)` — MySQL syntax không chạy trên PostgreSQL | `src/app/admin/reports/page.tsx` | ✅ Fixed |
| 3 | `JSON_UNQUOTE(JSON_EXTRACT(...))` — MySQL JSON function, không có trong PostgreSQL | `src/app/admin/reports/page.tsx` | ✅ Fixed |
| 4 | Cookie session name còn dùng slug shop cũ | `src/lib/auth.ts` | ✅ Fixed |
| 5 | Email templates header/footer/body còn brand shop cũ | `src/lib/email.ts` | ✅ Fixed |
| 6 | Email subjects trong actions còn brand shop cũ | `src/app/actions/*.ts`, `src/app/api/payment/vnpay/callback/route.ts` | ✅ Fixed |
| 7 | Blog/Stories sidebar categories và tags còn nội dung domain cũ | `src/lib/post-display.ts` | ✅ Fixed |
| 8 | `package.json` name còn dùng tên project cũ | `package.json` | ✅ Fixed |
| 9 | CSS class logo còn dùng slug cũ | `src/app/globals.css` | ✅ Fixed |
| 10 | Railway URL example còn dùng slug cũ | `src/lib/env.ts`, `README.md` | ✅ Fixed |

## Còn theo dõi

- VNPay integration: chưa test end-to-end do thiếu `VNPAY_TMN_CODE` thực.
- Email gửi thật: chưa test do `EMAIL_PROVIDER=log` (cần Resend API key hoặc SMTP).
- Upload ảnh sản phẩm: cần test với file thật trên local.
