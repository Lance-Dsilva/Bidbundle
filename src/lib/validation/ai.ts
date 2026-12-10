import { z } from "zod";

import { aiRecordId } from "@/lib/ai-navigation";

const contextSchema = z.object({ communityId: aiRecordId.optional(), requestId: aiRecordId.optional() }).strict();
export type AiPageContext = z.infer<typeof contextSchema>;

export const MAX_AI_MESSAGE_LENGTH = 2000;

export const aiChatMessageSchema = z
  .object({
    context: contextSchema.optional(),
    message: z
      .string()
      .trim()
      .min(1, "Message is required.")
      .max(MAX_AI_MESSAGE_LENGTH, "Message is too long."),
  })
  .strict();
