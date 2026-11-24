import { z } from "zod";

/** ── Checkout / Contact (info fields) ────────────────────────────────────── */
export const contactInfoSchema = z.object({
  firstName: z.string().trim().min(1, "Vui lòng nhập họ tên."),
  lastName: z.string().trim().optional().default(""),
  phone: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập số điện thoại.")
    .regex(/^[0-9+\s().-]{7,20}$/, "Số điện thoại không hợp lệ."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email không hợp lệ."),
  addressLine1: z.string().trim().min(1, "Vui lòng nhập địa chỉ cụ thể."),
  addressLine2: z.string().trim().optional().default(""),
  city: z.string().trim().min(1, "Vui lòng nhập thành phố."),
  state: z.string().trim().optional().default(""),
  customerNote: z.string().trim().optional().default(""),
});

export type ContactInfoInput = z.infer<typeof contactInfoSchema>;

/** ── Registration ─────────────────────────────────────────────────────────── */
export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Họ tên phải có ít nhất 2 ký tự."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Email không hợp lệ."),
    phone: z.string().trim().optional().default(""),
    password: z
      .string()
      .min(8, "Mật khẩu phải có ít nhất 8 ký tự.")
      .max(128, "Mật khẩu quá dài."),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

/** ── Forgot password ──────────────────────────────────────────────────────── */
export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email không hợp lệ."),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

/** ── Reset password ──────────────────────────────────────────────────────── */
export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "Token không hợp lệ."),
    password: z
      .string()
      .min(8, "Mật khẩu phải có ít nhất 8 ký tự.")
      .max(128, "Mật khẩu quá dài."),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** ── Account profile ──────────────────────────────────────────────────────── */
export const profileSchema = z.object({
  name: z.string().trim().min(2, "Họ tên phải có ít nhất 2 ký tự."),
  phone: z.string().trim().optional().default(""),
});

export type ProfileInput = z.infer<typeof profileSchema>;

/** ── Account address ──────────────────────────────────────────────────────── */
export const addressSchema = z.object({
  firstName: z.string().trim().min(1, "Vui lòng nhập họ."),
  lastName: z.string().trim().optional().default(""),
  phone: z.string().trim().optional().default(""),
  addressLine1: z.string().trim().min(1, "Vui lòng nhập địa chỉ cụ thể."),
  addressLine2: z.string().trim().optional().default(""),
  city: z.string().trim().min(1, "Vui lòng nhập thành phố."),
  state: z.string().trim().optional().default(""),
  postalCode: z.string().trim().optional().default(""),
  label: z.string().trim().optional().default("Địa chỉ mới"),
});

export type AddressInput = z.infer<typeof addressSchema>;

/** ── Contact ──────────────────────────────────────────────────────────────── */
export const contactSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập số điện thoại.")
    .regex(/^[0-9+\s().-]{7,20}$/, "Số điện thoại không hợp lệ."),
  message: z.string().trim().max(2000, "Nội dung tối đa 2000 ký tự.").optional().default(""),
});

export type ContactInput = z.infer<typeof contactSchema>;

/** ── Admin Product ────────────────────────────────────────────────────── */
export const productSchema = z.object({
  name: z.string().trim().min(2, "Tên sản phẩm phải có ít nhất 2 ký tự."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug phải có ít nhất 2 ký tự.")
    .regex(/^[a-z0-9-]+$/, "Slug chỉ chứa chữ thường, số và dấu gạch ngang."),
  sku: z.string().trim().optional().default(""),
  type: z.enum(["simple", "variable"]).default("variable"),
  status: z.enum(["draft", "pending", "published"]).default("draft"),
  primaryCategoryId: z.string().trim().optional().default(""),
  excerpt: z.string().trim().optional().default(""),
  description: z.string().trim().optional().default(""),
  priceMin: z.string().trim().optional().default("0"),
  priceMax: z.string().trim().optional().default("0"),
  compareAtPriceMin: z.string().trim().optional().default(""),
  compareAtPriceMax: z.string().trim().optional().default(""),
  stockStatus: z.enum(["instock", "outofstock", "onbackorder"]).default("instock"),
  trackInventory: z.string().trim().optional().default("0"),
  isFeatured: z.string().trim().optional().default("0"),
  isActive: z.string().trim().optional().default("1"),
  metaTitle: z.string().trim().optional().default(""),
  metaDescription: z.string().trim().optional().default(""),
});

export type ProductInput = z.infer<typeof productSchema>;

/** ── Admin Category ──────────────────────────────────────────────────── */
export const categorySchema = z.object({
  name: z.string().trim().min(1, "Tên danh mục không được trống."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Slug không được trống.")
    .regex(/^[a-z0-9-]+$/, "Slug chỉ chứa chữ thường, số và dấu gạch ngang."),
  description: z.string().trim().optional().default(""),
  parentId: z.string().trim().optional().default(""),
  sortOrder: z.string().trim().optional().default("0"),
  isActive: z.string().trim().optional().default("1"),
});

export type CategoryInput = z.infer<typeof categorySchema>;

/** ── Admin Coupon ────────────────────────────────────────────────────── */
export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Mã giảm giá phải có ít nhất 2 ký tự.")
    .max(32, "Mã giảm giá quá dài.")
    .regex(/^[A-Z0-9_-]+$/, "Chỉ chứa A-Z, 0-9, gạch dưới và gạch ngang."),
  name: z.string().trim().optional().default(""),
  description: z.string().trim().optional().default(""),
  type: z.enum(["fixed", "percent"]).default("fixed"),
  value: z.string().trim().optional().default("0"),
  minSubtotal: z.string().trim().optional().default(""),
  maxDiscount: z.string().trim().optional().default(""),
  usageLimit: z.string().trim().optional().default(""),
  usageLimitPerUser: z.string().trim().optional().default(""),
  startsAt: z.string().trim().optional().default(""),
  endsAt: z.string().trim().optional().default(""),
  isActive: z.string().trim().optional().default("1"),
});

export type CouponInput = z.infer<typeof couponSchema>;

/** ── Admin Banner ────────────────────────────────────────────────────── */
export const bannerSchema = z.object({
  title: z.string().trim().optional().default(""),
  subtitle: z.string().trim().optional().default(""),
  image: z.string().trim().min(1, "Ảnh banner là bắt buộc."),
  link: z.string().trim().optional().default(""),
  ctaText: z.string().trim().max(60).optional().default(""),
  location: z.enum(["hero", "promo", "banner_a", "banner_b"]).default("hero"),
  sortOrder: z.string().trim().optional().default("0"),
  startsAt: z.string().trim().optional().default(""),
  endsAt: z.string().trim().optional().default(""),
  isActive: z.string().trim().optional().default("1"),
});

export type BannerInput = z.infer<typeof bannerSchema>;

/** ── Admin Review ────────────────────────────────────────────────────── */
export const reviewSchema = z.object({
  rating: z.string().trim().min(1, "Vui lòng chọn số sao."),
  title: z.string().trim().optional().default(""),
  body: z.string().trim().min(10, "Nội dung đánh giá phải có ít nhất 10 ký tự."),
});

export type ReviewInput = z.infer<typeof reviewSchema>;

/** ── Shared form-data parser ──────────────────────────────────────────────── */
export function parseFormData<T>(
  schema: z.ZodSchema<T>,
  formData: FormData,
): { ok: true; data: T } | { ok: false; errors: z.ZodError } {
  const raw = Object.fromEntries(
    formData.entries(),
  ) as Record<string, unknown>;
  const result = schema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, errors: result.error };
}
