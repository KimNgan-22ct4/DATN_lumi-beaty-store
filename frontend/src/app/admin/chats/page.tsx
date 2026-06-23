import { getCustomerChatSessions } from "@/lib/customer-chat";
import { AdminChatsList } from "./admin-chats-list";

export const metadata = { title: "Lịch sử chat — Admin | Lumi Beauty" };

export default async function AdminChatsPage() {
  const sessions = await getCustomerChatSessions();

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Chăm sóc khách hàng</span>
        <h1 className="section-title">Lịch sử chat</h1>
      </section>

      {sessions.length === 0 ? (
        <div className="panel p-6 text-sm text-zinc-500">
          Chưa có cuộc trò chuyện nào từ chatbox.
        </div>
      ) : (
        <AdminChatsList sessions={sessions} />
      )}
    </div>
  );
}
