import "server-only";

import { z } from "zod";

import { db } from "@/lib/server/db";
import { chooseCommunity, communityHref, resolveCallerCommunity } from "@/lib/server/ai/scope";
import type { ToolDefinition } from "@/lib/server/ai/tools/types";

const inputSchema = z
  .object({ communityId: z.string().trim().min(1).max(64).optional() })
  .strict();
type Input = z.infer<typeof inputSchema>;

export const getHoaOverview: ToolDefinition<Input> = {
  name: "get_hoa_overview",
  description:
    "Overview of one HOA/neighborhood community the caller has access to: unit count, active resident count, and open service requests by status. Uses the caller's own community unless `communityId` is given.",
  parameters: {
    type: "object",
    properties: {
      communityId: { type: "string", description: "Omit to use the caller's own community. Only pass an id a tool returned." },
    },
    additionalProperties: false,
  },
  inputSchema,
  async run(scope, input) {
    const community = await resolveCallerCommunity(scope, input.communityId);
    if ("choices" in community) return chooseCommunity(community.choices);
    const { access } = community;

    const [unitCount, activeMemberCount, requestsByStatus] = await Promise.all([
      db.communityUnit.count({ where: { communityId: access.communityId } }),
      db.communityMembership.count({
        where: { communityId: access.communityId, status: "active" },
      }),
      db.hoaServiceRequest.groupBy({
        by: ["status"],
        where: { communityId: access.communityId, ...(!access.isManagerOrAdmin ? { NOT: { status: "draft" as const } } : {}) },
        _count: { _all: true },
      }),
    ]);

    return {
      data: {
        communityId: access.communityId,
        name: access.name,
        unitCount,
        activeMemberCount,
        requestsByStatus: Object.fromEntries(
          requestsByStatus.map((row) => [row.status, row._count._all]),
        ),
      },
      sources: [
        {
          type: "data",
          label: access.name,
          href: communityHref(scope.role, access.isManagerOrAdmin, access.communityId),
        },
      ],
    };
  },
};
