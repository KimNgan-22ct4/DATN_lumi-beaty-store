/**
 * Đổi tên tỉnh cũ (63 tỉnh trước 1/7/2025) sang tên 34 tỉnh, thành mới
 * theo Nghị quyết 202/2025/QH15 của Quốc hội. Tên trả về trùng với khóa
 * trong src/data/vietnam-provinces-wards.json.
 */

const MERGED_INTO: Record<string, string[]> = {
  "Tuyên Quang": ["Tuyên Quang", "Hà Giang"],
  "Lào Cai": ["Lào Cai", "Yên Bái"],
  "Thái Nguyên": ["Thái Nguyên", "Bắc Kạn"],
  "Phú Thọ": ["Phú Thọ", "Vĩnh Phúc", "Hòa Bình"],
  "Bắc Ninh": ["Bắc Ninh", "Bắc Giang"],
  "Hưng Yên": ["Hưng Yên", "Thái Bình"],
  "Hải Phòng": ["Hải Phòng", "Hải Dương"],
  "Ninh Bình": ["Ninh Bình", "Hà Nam", "Nam Định"],
  "Quảng Trị": ["Quảng Trị", "Quảng Bình"],
  "Đà Nẵng": ["Đà Nẵng", "Quảng Nam"],
  "Quảng Ngãi": ["Quảng Ngãi", "Kon Tum"],
  "Gia Lai": ["Gia Lai", "Bình Định"],
  "Khánh Hòa": ["Khánh Hòa", "Ninh Thuận"],
  "Lâm Đồng": ["Lâm Đồng", "Đắk Nông", "Bình Thuận"],
  "Đắk Lắk": ["Đắk Lắk", "Phú Yên"],
  "Thành phố Hồ Chí Minh": ["Hồ Chí Minh", "HCM", "Sài Gòn", "Bình Dương", "Bà Rịa - Vũng Tàu", "Bà Rịa Vũng Tàu", "Vũng Tàu"],
  "Đồng Nai": ["Đồng Nai", "Bình Phước"],
  "Tây Ninh": ["Tây Ninh", "Long An"],
  "Cần Thơ": ["Cần Thơ", "Sóc Trăng", "Hậu Giang"],
  "Vĩnh Long": ["Vĩnh Long", "Bến Tre", "Trà Vinh"],
  "Đồng Tháp": ["Đồng Tháp", "Tiền Giang"],
  "Cà Mau": ["Cà Mau", "Bạc Liêu"],
  "An Giang": ["An Giang", "Kiên Giang"],
  "Hà Nội": ["Hà Nội"],
  "Huế": ["Huế", "Thừa Thiên Huế", "Thừa Thiên - Huế"],
  "Cao Bằng": ["Cao Bằng"],
  "Điện Biên": ["Điện Biên"],
  "Hà Tĩnh": ["Hà Tĩnh"],
  "Lai Châu": ["Lai Châu"],
  "Lạng Sơn": ["Lạng Sơn"],
  "Nghệ An": ["Nghệ An"],
  "Quảng Ninh": ["Quảng Ninh"],
  "Thanh Hóa": ["Thanh Hóa"],
  "Sơn La": ["Sơn La"],
};

function keyOf(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const LOOKUP = new Map<string, string>();
for (const [province, olds] of Object.entries(MERGED_INTO)) {
  for (const old of [province, ...olds]) LOOKUP.set(keyOf(old), province);
}

export function normalizeProvinceName(city: string | null | undefined): string {
  if (!city) return "";
  const clean = city.trim().replace(/^(tỉnh|thành phố|tp\.?)\s*/i, "").trim();
  return LOOKUP.get(keyOf(clean)) ?? LOOKUP.get(keyOf(city)) ?? clean;
}
