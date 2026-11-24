import { Check, RotateCcw, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { deleteContactAction, setContactStatusAction } from "@/app/actions/admin-contacts";

export const metadata = { title: "Liên hệ — Admin | Lumi Beauty" };

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(value);
}

export default async function AdminContactsPage() {
  // Lời nhắn chưa xử lý lên trước, mới nhất trước
  const messages = await prisma.contactMessage.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
  });
  const pending = messages.filter((m) => m.status === "new").length;

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Chăm sóc khách hàng</span>
        <h1 className="section-title">Liên hệ</h1>
        <p className="mt-2 text-sm text-zinc-500">
          {messages.length} lời nhắn, {pending} lời nhắn chưa xử lý.
        </p>
      </section>

      {messages.length === 0 ? (
        <div className="panel p-6 text-sm text-zinc-500">Chưa có lời nhắn nào từ trang Liên hệ.</div>
      ) : (
        <div className="panel overflow-hidden">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Gửi lúc</th>
                <th>Số điện thoại</th>
                <th>Nội dung</th>
                <th>Trạng thái</th>
                <th className="admin-actions-heading">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m.id.toString()}>
                  <td className="whitespace-nowrap">{formatDateTime(m.createdAt)}</td>
                  <td className="whitespace-nowrap">
                    <a href={`tel:${m.phone.replace(/[^0-9+]/g, "")}`}>{m.phone}</a>
                  </td>
                  <td className="max-w-[460px] whitespace-pre-line break-words text-sm text-zinc-700">
                    {m.message || <span className="text-zinc-400">(không có nội dung)</span>}
                  </td>
                  <td>
                    <span className={`badge ${m.status === "handled" ? "badge--green" : "badge--gray"}`}>
                      {m.status === "handled" ? "Đã xử lý" : "Chưa xử lý"}
                    </span>
                    {m.handledAt ? (
                      <div className="mt-1 text-xs text-zinc-400">{formatDateTime(m.handledAt)}</div>
                    ) : null}
                  </td>
                  <td className="admin-row-actions">
                    <form action={setContactStatusAction}>
                      <input type="hidden" name="id" value={m.id.toString()} />
                      <input type="hidden" name="status" value={m.status === "handled" ? "new" : "handled"} />
                      <button className="admin-action-btn admin-action-btn--edit" type="submit">
                        {m.status === "handled" ? <RotateCcw size={13} /> : <Check size={13} />}
                        <span>{m.status === "handled" ? "Mở lại" : "Đã xử lý"}</span>
                      </button>
                    </form>
                    <form action={deleteContactAction}>
                      <input type="hidden" name="id" value={m.id.toString()} />
                      <button className="admin-action-btn admin-action-btn--delete" type="submit">
                        <Trash2 size={13} /> <span>Xóa</span>
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
