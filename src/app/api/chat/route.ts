import { randomUUID } from "node:crypto";
import { z } from "zod";
import { openai } from "@ai-sdk/openai";
import { convertToModelMessages, streamText, stepCountIs, type UIMessage } from "ai";
import {
  getPinocchioRulesBody,
  mergePinocchioRulesIntoSystemPrompt,
} from "@/features/chat/pinocchio-agent-rules";
import { createPinocchioTools } from "@/features/chat/pinocchio-tools";
import {
  INSIGHTS_CHAT_MODEL_ID,
  INSIGHTS_CHAT_SYSTEM_PROMPT,
} from "@/features/chat/insights-chat-config";
import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@/generated/prisma/client";

/** Plafonds anti-abus (coût OpenAI) : nombre de messages et de caractères par requête. */
const MAX_MESSAGES = 80;
const MAX_TOTAL_CHARS = 120_000;

const chatBodySchema = z.object({
  id: z
    .string()
    .regex(/^[A-Za-z0-9._-]{1,80}$/, "Identifiant de session invalide.")
    .optional(),
  messages: z.array(z.unknown()).max(MAX_MESSAGES),
});

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return new Response("OPENAI_API_KEY est manquant.", { status: 503 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return new Response("Corps JSON invalide.", { status: 400 });
  }
  const parsed = chatBodySchema.safeParse(json);
  if (!parsed.success) {
    return new Response("Corps de requête invalide.", { status: 400 });
  }

  const messages = toUiMessages(parsed.data.messages);
  if (messages.length === 0) {
    return new Response("Aucun message à traiter.", { status: 400 });
  }
  if (countTextChars(messages) > MAX_TOTAL_CHARS) {
    return new Response("Conversation trop volumineuse.", { status: 413 });
  }

  const latestUserMessage = [...messages].reverse().find((message) => message.role === "user");
  const sessionId = await ensureChatSession(parsed.data.id);

  if (latestUserMessage) {
    await persistMessage(sessionId, "user", extractText(latestUserMessage));
  }

  const customRules = await getPinocchioRulesBody();
  const systemPrompt = mergePinocchioRulesIntoSystemPrompt(INSIGHTS_CHAT_SYSTEM_PROMPT, customRules);

  const result = streamText({
    model: openai(INSIGHTS_CHAT_MODEL_ID),
    system: systemPrompt,
    messages: await convertToModelMessages(messages),
    stopWhen: stepCountIs(12),
    tools: createPinocchioTools(),
    onFinish: async (event) => {
      await persistMessage(sessionId, "assistant", event.text, {
        toolCalls: event.toolCalls.map((toolCall) => toolCall.toolName),
      });
    },
  });

  return result.toUIMessageStreamResponse();
}

/** Ne garde que des messages bien formés (role texte + parts) — évite un 500 sur un corps dégradé. */
function toUiMessages(raw: unknown[]): UIMessage[] {
  const messages: UIMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as { id?: unknown; role?: unknown; parts?: unknown };
    const role: UIMessage["role"] =
      candidate.role === "assistant" || candidate.role === "system" ? candidate.role : "user";
    const parts = Array.isArray(candidate.parts)
      ? (candidate.parts.filter(
          (part): part is UIMessage["parts"][number] =>
            Boolean(part) && typeof part === "object" && typeof (part as { type?: unknown }).type === "string",
        ) as UIMessage["parts"])
      : [];
    if (parts.length === 0) continue;
    messages.push({
      id: typeof candidate.id === "string" && candidate.id ? candidate.id : randomUUID(),
      role,
      parts,
    });
  }
  return messages;
}

function countTextChars(messages: UIMessage[]): number {
  let total = 0;
  for (const message of messages) {
    for (const part of message.parts) {
      if (part.type === "text") total += part.text.length;
    }
  }
  return total;
}

async function ensureChatSession(preferredId?: string) {
  if (preferredId) {
    const existing = await prisma.chatSession.findUnique({
      where: { id: preferredId },
    });
    if (existing) {
      return existing.id;
    }
  }

  const session = await prisma.chatSession.create({
    data: {
      id: preferredId,
      title: "Pinocchio — portefeuille",
    },
  });

  return session.id;
}

async function persistMessage(
  sessionId: string,
  role: "user" | "assistant",
  content: string,
  metadataJson?: Record<string, unknown>,
) {
  if (!content.trim()) {
    return;
  }

  await prisma.chatMessage.create({
    data: {
      sessionId,
      role,
      content,
      metadataJson: metadataJson as Prisma.InputJsonValue | undefined,
    },
  });
}

function extractText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("\n")
    .trim();
}
