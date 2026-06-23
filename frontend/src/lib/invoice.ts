export function formatAddress(addr: any): string {
  if (!addr) return "—";
  
  // Support both snake_case and camelCase field formats from database JSON
  const firstName = addr.firstName || addr.first_name || "";
  const lastName = addr.lastName || addr.last_name || "";
  const name = [firstName, lastName].filter(Boolean).join(" ") || "Khách hàng";
  
  const phone = addr.phone || "";
  const addressLine1 = addr.addressLine1 || addr.address_line1 || "";
  const addressLine2 = addr.addressLine2 || addr.address_line2 || "";
  const city = addr.city || "";
  const state = addr.state || "";
  
  const parts = [
    name,
    phone,
    addressLine1,
    addressLine2,
    [city, state].filter(Boolean).join(", ")
  ].filter(Boolean);
  
  return parts.join(", ");
}

export function numberToVietnameseWords(num: number | bigint): string {
  const n = BigInt(num);
  if (n === 0n) return "Không đồng";

  const units = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];
  const digits = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

  function readThreeDigits(val: number, showZero: boolean): string {
    const hundred = Math.floor(val / 100);
    const ten = Math.floor((val % 100) / 10);
    const unit = val % 10;
    let res = "";

    if (hundred > 0 || showZero) {
      res += digits[hundred] + " trăm ";
    }

    if (ten > 0) {
      if (ten === 1) {
        res += "mười ";
      } else {
        res += digits[ten] + " mươi ";
      }
    } else if (unit > 0 && (hundred > 0 || showZero)) {
      res += "lẻ ";
    }

    if (unit > 0) {
      if (unit === 1 && ten > 1) {
        res += "mốt ";
      } else if (unit === 5 && ten > 0) {
        res += "lăm ";
      } else {
        res += digits[unit] + " ";
      }
    }

    return res;
  }

  let str = "";
  let temp = n;
  let unitIndex = 0;

  while (temp > 0n) {
    const chunk = Number(temp % 1000n);
    if (chunk > 0) {
      const readChunk = readThreeDigits(chunk, temp >= 1000n);
      str = readChunk + units[unitIndex] + " " + str;
    }
    temp = temp / 1000n;
    unitIndex++;
  }

  str = str.trim();
  if (str) {
    // Capitalize first letter and append "đồng"
    str = str.charAt(0).toUpperCase() + str.slice(1) + " đồng";
  }
  return str.replace(/\s+/g, " ");
}
