import { handleChatRequest } from "@/lib/goodie/chat-handler";

// Gateway auth: OIDC token on Vercel, AI_GATEWAY_API_KEY locally. The model comes from CHAT_MODEL (see chat-handler).
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: Request) {
  return handleChatRequest(request);
}
