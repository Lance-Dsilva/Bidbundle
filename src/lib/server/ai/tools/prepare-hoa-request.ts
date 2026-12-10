import "server-only";
import { z } from "zod";
import { aiRecordId, requestDraft } from "@/lib/ai-navigation";
import { AiToolError } from "@/lib/server/ai/errors";
import { resolveCommunityAccess } from "@/lib/server/ai/scope";
import type { ToolDefinition } from "./types";

const inputSchema = requestDraft.extend({ communityId: aiRecordId }).strict();

export const prepareHoaRequest: ToolDefinition<z.infer<typeof inputSchema>> = {
  name: "prepare_hoa_request",
  description: "When HOA staff ask to draft a new service request, propose title and scope from their instructions. Obtain the managed community ID using show_workspace first if needed. Opens an editable proposal for review. Nothing is saved, sent or awarded.",
  parameters: {
    type: "object",
    properties: { communityId: { type: "string" }, title: { type: "string" }, description: { type: "string" } },
    required: ["communityId", "title", "description"],
    additionalProperties: false,
  },
  inputSchema,
  async run(scope, { communityId, title, description }) {
    if (scope.role !== "hoa_staff" && scope.role !== "homeowner") throw new AiToolError("Only assigned HOA staff can prepare this request.", 403);
    const access = await resolveCommunityAccess(scope, communityId);
    if (!access.isManagerOrAdmin) throw new AiToolError("You do not manage this HOA.", 403);
    const draft = { title, description };
    return {
      data: { status: "proposed", community: access.name, communityId, ...draft },
      sources: [],
      action: { view: "hoa-draft", communityId, draft },
    };
  },
};
