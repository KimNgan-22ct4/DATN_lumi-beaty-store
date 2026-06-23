"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

type Message = {
  from: "user" | "bot";
  text: string;
  time?: string;
  products?: any[];
};

type Session = {
  id: string | number;
  session_id: string;
  last_message: string | null;
  messages: Message[];
  updated_at: Date;
};

interface AdminChatsListProps {
  sessions: Session[];
}

export function AdminChatsList({ sessions }: AdminChatsListProps) {
  // Store expanded session IDs. Multi-expand is supported.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggleExpand = (sessionId: string) => {
    setExpanded((prev) => ({
      ...prev,
      [sessionId]: !prev[sessionId],
    }));
  };

  function formatDate(value: Date | string) {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {sessions.map((session) => {
        const isExpanded = !!expanded[session.session_id];
        const userMessageCount = session.messages.filter((m) => m.from === "user").length;

        return (
          <article
            key={session.session_id}
            className="admin-chat-card panel"
            style={{
              overflow: "hidden",
              border: "1px solid #f0d0df",
              borderRadius: 16,
              background: "#fff",
              boxShadow: "0 4px 12px rgba(176,48,112,0.03)",
              transition: "all 0.3s ease",
            }}
          >
            {/* Header section (Clickable to Toggle) */}
            <header
              onClick={() => toggleExpand(session.session_id)}
              style={{
                padding: "16px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
                background: isExpanded ? "linear-gradient(135deg,#fff5f9,#fde8f0)" : "transparent",
                borderBottom: isExpanded ? "1px solid #f0d0df" : "1px solid transparent",
                transition: "background 0.2s, border 0.2s",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: 1, paddingRight: 16 }}>
                <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#a02060", margin: 0 }}>
                  Phiên tư vấn #{session.id}
                </h2>
                <p style={{ fontSize: "0.8rem", color: "#b07090", margin: 0, textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                  <code style={{ background: "#fde8f0", padding: "2px 6px", borderRadius: 4, marginRight: 6 }}>
                    {session.session_id}
                  </code>
                  · {userMessageCount} câu hỏi từ khách
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
                <time style={{ fontSize: "0.8rem", color: "#aaa" }}>
                  {formatDate(session.updated_at)}
                </time>
                {isExpanded ? (
                  <ChevronUp size={18} color="#a02060" />
                ) : (
                  <ChevronDown size={18} color="#b07090" />
                )}
              </div>
            </header>

            {/* Summary block (Only visible when collapsed) */}
            {!isExpanded && (
              <div
                onClick={() => toggleExpand(session.session_id)}
                style={{
                  padding: "12px 20px",
                  fontSize: "0.85rem",
                  color: "#555",
                  borderTop: "1px solid #fafafa",
                  background: "#fff9fb",
                  cursor: "pointer",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                <strong style={{ color: "#a02060" }}>Câu hỏi gần nhất:</strong>{" "}
                {session.last_message || "Khách vừa mở chatbox, chưa gửi câu hỏi."}
              </div>
            )}

            {/* Messages list (Visible when expanded) */}
            {isExpanded && (
              <div
                style={{
                  padding: "20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  maxHeight: 500,
                  overflowY: "auto",
                  background: "#fafafa",
                }}
              >
                {session.messages.length === 0 ? (
                  <p style={{ fontSize: "0.85rem", color: "#999", textAlign: "center", margin: 0 }}>
                    Phiên chat chưa có tin nhắn nào.
                  </p>
                ) : (
                  session.messages.map((message, index) => {
                    const isUser = message.from === "user";
                    return (
                      <div
                        key={`${session.session_id}-${index}`}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: isUser ? "flex-end" : "flex-start",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            color: isUser ? "#b03070" : "#a02060",
                            marginBottom: 3,
                          }}
                        >
                          {isUser ? "Khách hàng" : "Lumi AI"}
                        </span>
                        <div
                          style={{
                            padding: "10px 14px",
                            borderRadius: isUser ? "16px 4px 16px 16px" : "4px 16px 16px 16px",
                            background: isUser ? "linear-gradient(135deg,#b03070,#d04070)" : "#fff",
                            color: isUser ? "#fff" : "#1a0a12",
                            fontSize: "0.85rem",
                            lineHeight: 1.5,
                            maxWidth: "80%",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
                            border: isUser ? "none" : "1px solid #f0e0e8",
                            whiteSpace: "pre-line",
                          }}
                        >
                          {message.text || (message.products ? "Đã gửi danh sách sản phẩm tư vấn." : "")}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
