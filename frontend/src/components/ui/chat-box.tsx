"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  MessageCircle, X, Send, Bot, User,
  ShoppingBag, ImagePlus, ExternalLink, Tag, Sparkles,
} from "lucide-react";
import type { ChatState, ProductResult } from "@/app/api/chat/route";

type Message = {
  id: number;
  from: "bot" | "user";
  text: string;
  time: string;
  options?: string[];
  products?: ProductResult[];
  followUp?: string;
  image?: string; // base64 preview
};

function getTime() {
  return new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

const WELCOME: Message = {
  id: 0, from: "bot", time: getTime(),
  text: "Xin chào! 🌸 Tôi là **Lumi AI** — trợ lý tư vấn làm đẹp của Lumi Beauty.\n\nTôi có thể giúp gì được cho bạn?\nBạn có thắc mắc gì về sản phẩm, chăm sóc da hay trang điểm — cứ hỏi tôi nhé! 💬",
  options: ["✨ Tư vấn sản phẩm", "🚚 Vận chuyển", "💝 Khuyến mãi", "📞 Liên hệ"],
};

function formatPrice(p: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(p);
}

function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith("**") && part.endsWith("**")
          ? <strong key={i} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>
          : <span key={i}>{part}</span>
      )}
    </>
  );
}

function ProductCard({ p }: { p: ProductResult }) {
  return (
    <a href={`/product/${p.slug}`} target="_blank" rel="noreferrer"
      style={{
        display: "flex", gap: 10, padding: "10px 10px", borderRadius: 12,
        background: "linear-gradient(135deg,#fff9fb,#fff)", border: "1px solid #f0d0df",
        textDecoration: "none", marginTop: 8, transition: "all 0.2s",
        boxShadow: "0 1px 4px rgba(176,48,112,0.07)",
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.boxShadow = "0 4px 16px rgba(176,48,112,0.16)"; (e.currentTarget as HTMLAnchorElement).style.transform = "translateY(-1px)"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.boxShadow = "0 1px 4px rgba(176,48,112,0.07)"; (e.currentTarget as HTMLAnchorElement).style.transform = "translateY(0)"; }}
    >
      <div style={{ width: 56, height: 56, borderRadius: 10, overflow: "hidden",
        background: "#fde8f0", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {p.image
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={p.image} alt={p.name} style={{ width:"100%",height:"100%",objectFit:"cover" }} />
          : <ShoppingBag size={22} color="#b03070" />}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display:"flex", alignItems:"center", gap:4, marginBottom:2 }}>
          <Tag size={10} color="#b07090" />
          <span style={{ fontSize:"0.68rem", color:"#b07090", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.04em" }}>{p.category}</span>
          {p.discount && <span style={{ background:"#b03070", color:"#fff", borderRadius:4, padding:"1px 5px", fontSize:"0.62rem", fontWeight:800, marginLeft:"auto" }}>-{p.discount}%</span>}
        </div>
        <div style={{ fontSize:"0.77rem", fontWeight:700, color:"#1a0a12", lineHeight:1.35,
          overflow:"hidden", display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical" as const }}>
          {p.name}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:4 }}>
          <span style={{ fontSize:"0.8rem", fontWeight:800, color:"#b03070" }}>{formatPrice(p.price)}</span>
          {p.comparePrice && p.comparePrice > p.price && (
            <span style={{ fontSize:"0.68rem", color:"#aaa", textDecoration:"line-through" }}>{formatPrice(p.comparePrice)}</span>
          )}
          <ExternalLink size={11} color="#b03070" style={{ marginLeft:"auto" }} />
        </div>
      </div>
    </a>
  );
}

function TypingDots() {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:7, padding:"4px 0" }}>
      <div style={{ width:28, height:28, borderRadius:"50%", background:"#fde8f0",
        display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
        <Bot size={13} color="#b03070" />
      </div>
      <div style={{ background:"#fde8f0", borderRadius:"4px 16px 16px 16px", padding:"10px 14px" }}>
        <span style={{ display:"inline-flex", gap:4, alignItems:"center" }}>
          {[0,1,2].map(i => (
            <span key={i} style={{
              width:6, height:6, borderRadius:"50%", background:"#b03070", display:"inline-block",
              animation:`chatBounce 1.1s ${i*0.18}s infinite ease-in-out`,
            }} />
          ))}
        </span>
      </div>
    </div>
  );
}

const STORAGE_KEY = "lumi_chat_history";
const STATE_KEY = "lumi_chat_state";
const UNREAD_KEY = "lumi_chat_unread";
const SESSION_KEY = "lumi_chat_session_id";

function loadHistory(): { msgs: Message[]; isReturning: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const msgs = JSON.parse(raw) as Message[];
      // Có lịch sử thực sự (nhiều hơn chỉ tin chào)
      if (msgs.length > 1) return { msgs, isReturning: true };
    }
  } catch { /* ignore */ }
  return { msgs: [WELCOME], isReturning: false };
}

function loadState(): ChatState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw) as ChatState;
  } catch { /* ignore */ }
  return { step: "greeting" };
}

function createSessionId() {
  return `lumi-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadSessionId() {
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored) return stored;
    const next = createSessionId();
    localStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return createSessionId();
  }
}

export function ChatBox() {
  const [open, setOpen] = useState(false);
  // Khởi tạo rỗng, tránh flash WELCOME trước khi localStorage load
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [chatState, setChatState] = useState<ChatState>({ step: "greeting" });
  const [unread, setUnread] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [showBubble, setShowBubble] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Load từ localStorage sau khi hydrate
  useEffect(() => {
    const { msgs, isReturning: returning } = loadHistory();
    const savedState = loadState();
    const savedUnread = parseInt(localStorage.getItem(UNREAD_KEY) ?? "0", 10);
    setSessionId(loadSessionId());
    setMessages(msgs);
    setChatState(savedState);
    setUnread(returning ? (isNaN(savedUnread) ? 0 : savedUnread) : 1);
    setIsReturning(returning);
    setHydrated(true);
  }, []);

  // Lưu messages vào localStorage mỗi khi thay đổi
  useEffect(() => {
    if (!hydrated) return;
    try {
      // Chỉ lưu tối đa 50 tin nhắn gần nhất để tránh localStorage đầy
      const toSave = messages.slice(-50);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch { /* ignore */ }
  }, [messages, hydrated]);

  // Lưu state
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STATE_KEY, JSON.stringify(chatState)); } catch { /* ignore */ }
  }, [chatState, hydrated]);

  // Lưu unread
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(UNREAD_KEY, String(unread)); } catch { /* ignore */ }
  }, [unread, hydrated]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      setShowBubble(false);
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [open]);

  // Hiện bubble thông báo sau 3 giây khi chưa mở chat
  useEffect(() => {
    if (!open) {
      const t = setTimeout(() => setShowBubble(true), 3000);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const callApi = useCallback(async (text: string, nextHistory: Message[], imageType?: string) => {
    setTyping(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          state: chatState,
          imageType,
          sessionId,
          history: nextHistory.map((item) => ({
            from: item.from,
            text: item.text,
            time: item.time,
            products: item.products,
          })),
        }),
      });
      const data = await res.json() as {
        reply: string; state: ChatState;
        options?: string[]; products?: ProductResult[]; followUp?: string;
      };
      setChatState(data.state);
      // Tăng unread nếu chat đang đóng
      if (!open) setUnread(u => u + 1);
      setMessages(prev => [...prev, {
        id: Date.now()+1, from:"bot", text:data.reply, time:getTime(),
        options:data.options, products:data.products, followUp:data.followUp,
      }]);
    } catch {
      setMessages(prev => [...prev, { id:Date.now()+1, from:"bot", time:getTime(), text:"Xin lỗi, có lỗi xảy ra. Thử lại nhé!" }]);
    } finally {
      setTyping(false);
    }
  }, [chatState, sessionId, open]);

  const sendText = useCallback((text: string) => {
    if (!text.trim() || typing) return;
    const userMessage: Message = { id:Date.now(), from:"user", text, time:getTime() };
    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput("");
    callApi(text, nextHistory);
  }, [typing, callApi, messages]);

  const closeChat = useCallback(() => {
    setOpen(false);
    setMessages([WELCOME]);
    setChatState({ step: "greeting" });
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STATE_KEY);
      localStorage.removeItem(UNREAD_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch { /* ignore */ }
    const nextSessionId = createSessionId();
    setSessionId(nextSessionId);
    try { localStorage.setItem(SESSION_KEY, nextSessionId); } catch { /* ignore */ }
  }, []);

  const handleImage = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const b64 = reader.result as string;
      const userMessage: Message = { id:Date.now(), from:"user", text:"", time:getTime(), image:b64 };
      const nextHistory = [...messages, userMessage];
      setMessages(nextHistory);
      const itype = file.name.toLowerCase().includes("makeup") || file.name.toLowerCase().includes("son")
        ? "makeup" : "skincare";
      callApi("ảnh sản phẩm", nextHistory, itype);
    };
    reader.readAsDataURL(file);
  }, [callApi, messages]);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImage(file);
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleImage(file);
  };

  return (
    <>
      <style>{`
        @keyframes chatBounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-5px)} }
        @keyframes chatSlide { from{opacity:0;transform:translateY(20px) scale(0.96)} to{opacity:1;transform:translateY(0) scale(1)} }
        @keyframes chatPulse { 0%,100%{box-shadow:0 4px 24px rgba(176,48,112,0.45)} 50%{box-shadow:0 4px 32px rgba(176,48,112,0.7)} }
        .chat-fab:hover { transform:scale(1.08)!important; }
        .chat-opt-btn:hover { background:#b03070!important; color:#fff!important; }
      `}</style>

      {/* Chat window */}
      {open && (
        <div
          style={{ position:"fixed", bottom:90, right:20, zIndex:999,
            width:360, maxWidth:"calc(100vw - 24px)",
            background:"#fff", borderRadius:22,
            boxShadow:"0 16px 56px rgba(176,48,112,0.22), 0 2px 8px rgba(0,0,0,0.06)",
            display:"flex", flexDirection:"column",
            border:"1px solid #f0d0df", maxHeight:"78vh", overflow:"hidden",
            animation:"chatSlide 0.25s ease-out",
          }}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          {/* Header */}
          <div style={{ background:"linear-gradient(135deg,#a02060 0%,#c8406e 60%,#e06080 100%)",
            padding:"12px 16px", display:"flex", alignItems:"center", justifyContent:"space-between", flexShrink:0 }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ width:40, height:40, borderRadius:"50%",
                background:"rgba(255,255,255,0.18)", border:"2px solid rgba(255,255,255,0.35)",
                display:"flex", alignItems:"center", justifyContent:"center" }}>
                <Sparkles size={18} color="#fff" />
              </div>
              <div>
                <div style={{ color:"#fff", fontWeight:800, fontSize:"0.9rem", letterSpacing:"-0.01em" }}>Lumi AI</div>
                <div style={{ color:"rgba(255,255,255,0.85)", fontSize:"0.68rem", display:"flex", alignItems:"center", gap:4 }}>
                  <span style={{ width:6,height:6,borderRadius:"50%",background:"#4ade80",display:"inline-block" }}/>
                  Tư vấn viên trực tuyến
                </div>
              </div>
            </div>
            {/* Nút xóa lịch sử */}
            <button
              title="Xóa lịch sử trò chuyện"
              onClick={() => {
                if (!confirm("Xóa toàn bộ lịch sử trò chuyện?")) return;
                localStorage.removeItem(STORAGE_KEY);
                localStorage.removeItem(STATE_KEY);
                localStorage.removeItem(UNREAD_KEY);
                localStorage.removeItem(SESSION_KEY);
                setMessages([WELCOME]);
                setChatState({ step: "greeting" });
                setUnread(0);
                const nextSessionId = createSessionId();
                setSessionId(nextSessionId);
                localStorage.setItem(SESSION_KEY, nextSessionId);
              }}
              style={{ background:"rgba(255,255,255,0.1)", border:"none", cursor:"pointer",
                borderRadius:"50%", width:28, height:28, marginRight:4,
                display:"flex", alignItems:"center", justifyContent:"center",
                fontSize:"0.65rem", color:"rgba(255,255,255,0.7)", fontWeight:700 }}
            >
              🗑
            </button>
            <button onClick={closeChat}
              style={{ background:"rgba(255,255,255,0.15)", border:"none", cursor:"pointer",
                borderRadius:"50%", width:32, height:32,
                display:"flex", alignItems:"center", justifyContent:"center",
                transition:"background 0.2s" }}>
              <X size={16} color="#fff" />
            </button>
          </div>

          {/* Drag overlay */}
          {dragOver && (
            <div style={{ position:"absolute", inset:0, zIndex:10, background:"rgba(176,48,112,0.12)",
              display:"flex", alignItems:"center", justifyContent:"center",
              border:"2px dashed #b03070", borderRadius:22, pointerEvents:"none" }}>
              <div style={{ textAlign:"center", color:"#b03070" }}>
                <ImagePlus size={32} style={{ margin:"0 auto 8px" }} />
                <div style={{ fontWeight:700 }}>Thả ảnh vào đây</div>
              </div>
            </div>
          )}

          {/* Messages */}
          <div style={{ flex:1, overflowY:"auto", padding:"14px 12px",
            display:"flex", flexDirection:"column", gap:12, minHeight:0,
            scrollbarWidth:"thin", scrollbarColor:"#f0d0df transparent" }}>
            {/* Banner trở lại nhỏ gọn cho returning user */}
            {isReturning && hydrated && (
              <div style={{ textAlign:"center", padding:"6px 12px", borderRadius:20,
                background:"#fde8f0", fontSize:"0.7rem", color:"#b07090", fontStyle:"italic" }}>
                👋 Chào bạn trở lại! Tiếp tục cuộc trò chuyện...
              </div>
            )}
            {messages.map(msg => (
              <div key={msg.id} style={{ display:"flex", flexDirection:"column",
                alignItems:msg.from==="user"?"flex-end":"flex-start" }}>
                <div style={{ display:"flex", alignItems:"flex-start", gap:7,
                  flexDirection:msg.from==="user"?"row-reverse":"row" }}>
                  <div style={{ width:28, height:28, borderRadius:"50%", flexShrink:0,
                    background:msg.from==="bot"?"linear-gradient(135deg,#fde8f0,#f9d0e8)":"linear-gradient(135deg,#b03070,#d04070)",
                    display:"flex", alignItems:"center", justifyContent:"center", marginTop:2,
                    boxShadow:"0 2px 6px rgba(176,48,112,0.2)" }}>
                    {msg.from==="bot" ? <Bot size={13} color="#b03070"/> : <User size={13} color="#fff"/>}
                  </div>

                  <div style={{ maxWidth:250 }}>
                    {/* Image bubble */}
                    {msg.image && (
                      <div style={{ borderRadius:14, overflow:"hidden", marginBottom:4,
                        border:"2px solid #f0d0df", boxShadow:"0 2px 8px rgba(0,0,0,0.08)" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={msg.image} alt="uploaded" style={{ width:"100%", maxHeight:180, objectFit:"cover", display:"block" }} />
                      </div>
                    )}
                    {/* Text bubble */}
                    {msg.text && (
                      <div style={{
                        padding:"9px 13px",
                        borderRadius:msg.from==="user"?"16px 4px 16px 16px":"4px 16px 16px 16px",
                        background:msg.from==="user"?"linear-gradient(135deg,#b03070,#d04070)":"linear-gradient(135deg,#fff5f9,#fde8f0)",
                        color:msg.from==="user"?"#fff":"#1a0a12",
                        fontSize:"0.81rem", lineHeight:1.65, whiteSpace:"pre-line",
                        boxShadow:msg.from==="user"?"0 2px 8px rgba(176,48,112,0.3)":"0 1px 4px rgba(176,48,112,0.08)",
                      }}>
                        <RichText text={msg.text} />
                      </div>
                    )}
                    {/* Product cards */}
                    {msg.products?.map(p => <ProductCard key={p.id} p={p} />)}
                    {/* Follow-up */}
                    {msg.followUp && (
                      <div style={{ padding:"8px 13px", marginTop:6,
                        borderRadius:"4px 16px 16px 16px",
                        background:"linear-gradient(135deg,#fff5f9,#fde8f0)",
                        color:"#1a0a12", fontSize:"0.8rem", lineHeight:1.6,
                        boxShadow:"0 1px 4px rgba(176,48,112,0.08)" }}>
                        <RichText text={msg.followUp} />
                      </div>
                    )}
                    {/* Quick options */}
                    {msg.options && (
                      <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:9 }}>
                        {msg.options.map(opt => (
                          <button key={opt} className="chat-opt-btn" onClick={() => sendText(opt)} style={{
                            padding:"5px 11px", borderRadius:20, fontSize:"0.73rem",
                            border:"1.5px solid #c84078", background:"#fff",
                            color:"#c84078", cursor:"pointer", fontWeight:600,
                            transition:"all 0.15s", lineHeight:1.4,
                          }}>
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <span style={{ fontSize:"0.62rem", color:"#c0a0b0", marginTop:3,
                  paddingLeft:msg.from==="bot"?35:0, paddingRight:msg.from==="user"?35:0 }}>
                  {msg.time}
                </span>
              </div>
            ))}
            {typing && <TypingDots />}
            <div ref={bottomRef} />
          </div>

          {/* Input bar */}
          <div style={{ padding:"8px 12px 12px", display:"flex", gap:8, alignItems:"center" }}>
            {/* Image upload button */}
            <button onClick={() => fileRef.current?.click()}
              title="Tải ảnh sản phẩm"
              style={{ width:36, height:36, borderRadius:"50%", border:"1.5px solid #f0d0df",
                background:"#fff9fb", cursor:"pointer", flexShrink:0,
                display:"flex", alignItems:"center", justifyContent:"center",
                transition:"all 0.2s" }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background="#fde8f0"; (e.currentTarget as HTMLButtonElement).style.borderColor="#c84078"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background="#fff9fb"; (e.currentTarget as HTMLButtonElement).style.borderColor="#f0d0df"; }}
            >
              <ImagePlus size={16} color="#b03070" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" style={{ display:"none" }} onChange={onFileChange} />

            <input
              ref={inputRef}
              type="text" value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key==="Enter" && sendText(input)}
              placeholder="Nhắn tin tư vấn..."
              style={{ flex:1, border:"1.5px solid #f0d0df", borderRadius:22,
                padding:"9px 15px", fontSize:"0.81rem", outline:"none",
                background:"#fdf7f9", color:"#1a0a12", transition:"border-color 0.2s" }}
              onFocus={e => (e.target.style.borderColor="#c84078")}
              onBlur={e => (e.target.style.borderColor="#f0d0df")}
            />
            <button onClick={() => sendText(input)} disabled={!input.trim()||typing}
              style={{ width:36, height:36, borderRadius:"50%", border:"none", flexShrink:0,
                background:input.trim()&&!typing?"linear-gradient(135deg,#b03070,#d04070)":"#f0d0df",
                cursor:input.trim()&&!typing?"pointer":"not-allowed",
                display:"flex", alignItems:"center", justifyContent:"center",
                transition:"all 0.2s",
                boxShadow:input.trim()&&!typing?"0 2px 8px rgba(176,48,112,0.35)":"none" }}>
              <Send size={14} color={input.trim()&&!typing?"#fff":"#c0a0b0"} />
            </button>
          </div>
        </div>
      )}

      {/* Notification bubble */}
      {!open && showBubble && (
        <div style={{
          position: "fixed", bottom: 92, right: 20, zIndex: 998,
          background: "#fff", borderRadius: "16px 16px 4px 16px",
          padding: "10px 14px", maxWidth: 220,
          boxShadow: "0 4px 20px rgba(176,48,112,0.2)",
          border: "1px solid #f0d0df",
          animation: "chatSlide 0.3s ease-out",
        }}>
          <button
            onClick={() => setShowBubble(false)}
            style={{ position:"absolute", top:4, right:6, background:"none", border:"none",
              cursor:"pointer", color:"#cca0b8", fontSize:14, lineHeight:1, padding:0 }}
          >✕</button>
          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:6 }}>
            <div style={{ width:24, height:24, borderRadius:"50%",
              background:"linear-gradient(135deg,#a02060,#d4607a)",
              display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              <Sparkles size={12} color="#fff" />
            </div>
            <span style={{ fontSize:"0.75rem", fontWeight:800, color:"#a02060" }}>Lumi AI</span>
          </div>
          <p style={{ margin:0, fontSize:"0.76rem", color:"#2c1a24", lineHeight:1.5 }}>
            Xin chào! 🌸 Tôi là <strong>Lumi AI</strong> — tôi có thể giúp gì được cho bạn?
          </p>
          <button
            onClick={() => { setShowBubble(false); setOpen(true); }}
            style={{ marginTop:8, width:"100%", padding:"6px 0", borderRadius:20, border:"none",
              background:"linear-gradient(135deg,#b03070,#d4607a)", color:"#fff",
              fontSize:"0.72rem", fontWeight:700, cursor:"pointer" }}
          >
            Tư vấn ngay ✨
          </button>
        </div>
      )}

      {/* FAB */}
      <button
        className="chat-fab"
        onClick={() => {
          if (open) {
            closeChat();
          } else {
            setOpen(true);
          }
        }}
        aria-label="Chat tư vấn"
        style={{ position:"fixed", bottom:24, right:20, zIndex:1000,
          width:58, height:58, borderRadius:"50%",
          background:"linear-gradient(135deg,#a02060,#c8406e,#e06080)",
          border:"none", cursor:"pointer",
          display:"flex", alignItems:"center", justifyContent:"center",
          boxShadow:"0 4px 24px rgba(176,48,112,0.5)",
          transition:"transform 0.2s, box-shadow 0.2s",
          animation: open ? "none" : "chatPulse 2.5s infinite",
        }}
      >
        {open ? <X size={22} color="#fff"/> : <MessageCircle size={22} color="#fff"/>}
        {!open && unread > 0 && (
          <span style={{ position:"absolute", top:-2, right:-2,
            minWidth:18, height:18, borderRadius:9, padding:"0 4px",
            background:"#ef4444", border:"2.5px solid #fff",
            display:"flex", alignItems:"center", justifyContent:"center",
            fontSize:"0.62rem", color:"#fff", fontWeight:800, lineHeight:1 }}>
            {unread}
          </span>
        )}
      </button>
    </>
  );
}
