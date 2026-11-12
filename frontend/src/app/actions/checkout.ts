"use server";

import { placeOrder, type PlaceOrderResult } from "@/lib/orders";

export type { PlaceOrderResult };

export async function placeOrderAction(
  _prevState: unknown,
  formData: FormData,
): Promise<PlaceOrderResult> {
  const fields = ["firstName", "lastName", "phone", "email", "addressLine1", "addressLine2", "city", "state", "customerNote"];
  const rawInfo = Object.fromEntries(fields.map((k) => [k, formData.get(k) ?? ""]));
  return placeOrder(rawInfo, String(formData.get("paymentMethod") ?? "cod"));
}
