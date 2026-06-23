# 🌸 Lumi Beauty — Website Mỹ Phẩm Cao Cấp

**Lumi Beauty** là website thương mại điện tử bán mỹ phẩm cao cấp dành cho phụ nữ Việt Nam.  
Tagline: *Tỏa sáng mỗi ngày.*

Nền tảng: **Next.js 16** · **PostgreSQL** · **Prisma** · **React 19** · **Tailwind CSS v4**

---

## ⚙️ Yêu cầu hệ thống

- **Node.js ≥ 20.19** (khuyến nghị 22.x hoặc 24.x) — Prisma 7 yêu cầu ≥ 20.19
- **PostgreSQL 14+**

> **Nếu đang dùng Node.js 20.17 hoặc thấp hơn**, tải portable Node 24:
> ```powershell
> Invoke-WebRequest https://nodejs.org/dist/v24.16.0/node-v24.16.0-win-x64.zip -OutFile node24.zip
> Expand-Archive node24.zip -DestinationPath E:\node24
> # Sau đó dùng: E:\node24\node-v24.16.0-win-x64\node.exe ... thay cho node
> ```

---

## 🚀 Hướng dẫn chạy project

### Bước 1: Cài dependencies

```bash
npm install --ignore-scripts
```

> `--ignore-scripts` bỏ qua preinstall check version của Prisma; các scripts build vẫn chạy bình thường.

### Bước 2: Tạo PostgreSQL database

```sql
-- Kết nối vào PostgreSQL (mật khẩu: MAT_KHAU_CUA_BAN)
CREATE DATABASE lumi_beauty;
```

### Bước 3: Cấu hình biến môi trường

```bash
copy env.example .env
```

Mở `.env` và kiểm tra — mặc định đã cấu hình sẵn cho local:

```env
AUTH_SECRET=lumi-beauty-store-dev-secret-key-32-chars-ok
DATABASE_URL=postgresql://postgres:MAT_KHAU_CUA_BAN@127.0.0.1:5432/lumi_beauty
NEXT_PUBLIC_BASE_URL=http://localhost:3000
EMAIL_PROVIDER=log
EMAIL_FROM=Lumi Beauty <noreply@lumibeauty.vn>
```

### Bước 4: Chạy migration & seed

```bash
# Apply schema vào database (đã có sẵn migration)
npx prisma migrate deploy

# Generate Prisma Client
npx prisma generate

# Seed dữ liệu mỹ phẩm mẫu (13 sản phẩm, 6 danh mục, 4 banners)
npm run db:seed
```

### Bước 5: Chạy dev server

```bash
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000)

### Build production

```bash
npm run build
npm start
```

---

## 🗂️ Danh mục mỹ phẩm (seed)

| Danh mục | Slug |
|---|---|
| Skincare | `skincare` |
| Makeup | `makeup` |
| Serum & Essence | `serum-essence` |
| Cleanser | `cleanser` |
| Sunscreen | `sunscreen` |
| Fragrance | `fragrance` |

## 💄 Sản phẩm seed mẫu

- **Skincare**: Laneige Water Sleeping Mask, La Mer Crème de la Mer, Estée Lauder ANR
- **Makeup**: Charlotte Tilbury Foundation, NARS Concealer, MAC Ruby Woo Lipstick
- **Serum**: SK-II Facial Treatment Essence, The Ordinary Niacinamide, Sulwhasoo Serum
- **Cleanser**: CeraVe Hydrating Cleanser, Bioderma Sensibio H2O
- **Sunscreen**: Anessa Perfect UV SPF50+ PA++++
- **Fragrance**: Chanel Chance Eau Tendre

---

## 🔐 Admin Panel

Truy cập `/admin` với tài khoản role `admin`:

```sql
UPDATE users SET role = 'admin' WHERE email = 'your@email.com';
```

---

## 🔧 Scripts

```bash
npm run dev          # Chạy dev server
npm run build        # Build production  
npm start            # Chạy production
npm run db:seed      # Seed dữ liệu mỹ phẩm
npm run lint         # Lint code
```

---

© 2025 Lumi Beauty. Tỏa sáng mỗi ngày. 🌸

---

## 📁 Cấu trúc thư mục

```
lumi-beauty-store/
├── docs/                   # Tài liệu kỹ thuật
│   ├── BUGS.md             # Bug tracker
│   └── QA_REPORT.md        # Báo cáo QA
├── prisma/                 # Database schema & migrations
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
├── public/                 # Static assets
│   ├── images/             # Ảnh tĩnh của website
│   ├── uploads/            # Ảnh do admin upload (gitignored)
│   └── lumi-beauty-logo.svg
├── scripts/                # Deployment scripts
│   └── prepare-production-db.mjs
├── src/
│   ├── app/                # Next.js App Router
│   │   ├── (store)/        # Store-facing pages
│   │   ├── actions/        # Server Actions
│   │   ├── admin/          # Admin panel pages
│   │   └── api/            # API routes
│   ├── components/         # Shared React components
│   └── lib/                # Utilities, Prisma, auth, email
├── Dockerfile
├── railway.json
├── env.example
└── README.md
```

---

## 🚂 Railway deployment

Set these Railway Variables on the web service:

- `DATABASE_URL`: PostgreSQL connection string from Railway database service.
- `AUTH_SECRET`: random 32+ character string.
- `NEXT_PUBLIC_BASE_URL`: `https://lumi-beauty-store-production.up.railway.app`
- `EMAIL_FROM`: `Lumi Beauty <noreply@lumibeauty.vn>`
- Add `RESEND_API_KEY` or SMTP vars if using real email (see `env.example`).
- Add `VNPAY_TMN_CODE` + `VNPAY_HASH_SECRET` for payment.

`railway.json` runs `npm run railway:release` before each deploy which handles:
- Empty database → runs `prisma migrate deploy` to create the schema.
- Existing database without Prisma history → records init migration, then deploys.
