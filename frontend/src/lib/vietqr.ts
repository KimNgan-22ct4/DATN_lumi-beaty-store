// Tạo mã VietQR (chuẩn EMVCo / NAPAS) để khách quét bằng app ngân hàng: có sẵn số tiền và nội dung chuyển khoản.
// Tạo ngay trên server, không gửi số tiền / mã đơn ra dịch vụ bên ngoài.
import QRCode from "qrcode";

// Tài khoản nhận tiền. Mặc định lấy từ mã QR chuyển khoản đang in trên hóa đơn (Agribank, BIN 970405);
// đổi bằng biến môi trường BANK_BIN / BANK_ACCOUNT_NO / BANK_NAME / BANK_ACCOUNT_NAME.
export const BANK_ACCOUNT = {
  bin: process.env.BANK_BIN || "970405",
  accountNo: process.env.BANK_ACCOUNT_NO || "2000206813727",
  bankName: process.env.BANK_NAME || "Agribank",
  accountName: process.env.BANK_ACCOUNT_NAME || "",
};

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) theo chuẩn EMVCo */
function crc16(s: string) {
  let crc = 0xffff;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Chuỗi VietQR. Có amount -> mã động (dùng 1 lần, điền sẵn số tiền); không có -> mã tĩnh. */
export function buildVietQrPayload(opts: { bin: string; accountNo: string; amount?: number; purpose?: string }) {
  const merchant = tlv("00", "A000000727") + tlv("01", tlv("00", opts.bin) + tlv("01", opts.accountNo)) + tlv("02", "QRIBFTTA");
  let s = tlv("00", "01") + tlv("01", opts.amount ? "12" : "11") + tlv("38", merchant) + tlv("53", "704");
  if (opts.amount) s += tlv("54", String(Math.round(opts.amount)));
  s += tlv("58", "VN");
  if (opts.purpose) {
    // Nội dung chuyển khoản: chỉ chữ không dấu, số, khoảng trắng; tối đa 25 ký tự để mọi ngân hàng đọc được
    const clean = opts.purpose.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").replace(/[^A-Za-z0-9 ]/g, "").slice(0, 25);
    s += tlv("62", tlv("08", clean));
  }
  s += "6304";
  return s + crc16(s);
}

/** Ảnh QR (data URL PNG) cho đơn chuyển khoản */
export async function orderTransferQr(amount: number, orderNumber: string) {
  const content = orderNumber.replace(/[^A-Za-z0-9]/g, "");
  const payload = buildVietQrPayload({ bin: BANK_ACCOUNT.bin, accountNo: BANK_ACCOUNT.accountNo, amount, purpose: content });
  const dataUrl = await QRCode.toDataURL(payload, { errorCorrectionLevel: "M", margin: 1, width: 240 });
  return { dataUrl, content, amount, ...BANK_ACCOUNT };
}
