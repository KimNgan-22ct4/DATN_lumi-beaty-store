import { prisma } from "@/lib/prisma";

export type ChatCustomer = {
  name?: string;
  email?: string;
  phone?: string;
};

export type StoredChatMessage = {
  from: "user" | "bot";
  text: string;
  time?: string;
  products?: unknown[];
};

export type StoredChatSession = {
  id: number;
  session_id: string;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  messages: StoredChatMessage[];
  last_message: string | null;
  user_agent: string | null;
  created_at: Date;
  updated_at: Date;
};

async function ensureChatTable() {
  await prisma.$executeRaw`
    CREATE TABLE IF NOT EXISTS customer_chat_sessions (
      id BIGSERIAL PRIMARY KEY,
      session_id VARCHAR(120) UNIQUE NOT NULL,
      customer_name VARCHAR(180),
      customer_email VARCHAR(255),
      customer_phone VARCHAR(40),
      messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      last_message TEXT,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export async function saveCustomerChatSession(input: {
  sessionId: string;
  customer?: ChatCustomer;
  messages: StoredChatMessage[];
  lastMessage?: string;
  userAgent?: string | null;
}) {
  await ensureChatTable();

  const customer = input.customer ?? {};
  const messagesJson = JSON.stringify(input.messages.slice(-80));

  await prisma.$executeRaw`
    INSERT INTO customer_chat_sessions (
      session_id,
      customer_name,
      customer_email,
      customer_phone,
      messages,
      last_message,
      user_agent,
      updated_at
    )
    VALUES (
      ${input.sessionId},
      ${customer.name || null},
      ${customer.email || null},
      ${customer.phone || null},
      CAST(${messagesJson} AS jsonb),
      ${input.lastMessage || null},
      ${input.userAgent || null},
      NOW()
    )
    ON CONFLICT (session_id) DO UPDATE SET
      customer_name = COALESCE(EXCLUDED.customer_name, customer_chat_sessions.customer_name),
      customer_email = COALESCE(EXCLUDED.customer_email, customer_chat_sessions.customer_email),
      customer_phone = COALESCE(EXCLUDED.customer_phone, customer_chat_sessions.customer_phone),
      messages = EXCLUDED.messages,
      last_message = EXCLUDED.last_message,
      user_agent = COALESCE(EXCLUDED.user_agent, customer_chat_sessions.user_agent),
      updated_at = NOW()
  `;
}

export async function getCustomerChatSessions(limit = 80): Promise<StoredChatSession[]> {
  await ensureChatTable();

  return prisma.$queryRaw<StoredChatSession[]>`
    SELECT
      id,
      session_id,
      customer_name,
      customer_email,
      customer_phone,
      messages,
      last_message,
      user_agent,
      created_at,
      updated_at
    FROM customer_chat_sessions
    ORDER BY updated_at DESC
    LIMIT ${limit}
  `;
}
