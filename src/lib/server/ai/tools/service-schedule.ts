import "server-only";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { chooseCommunity, residentUnitIds, resolveCallerCommunity } from "@/lib/server/ai/scope";
import type { ToolDefinition } from "@/lib/server/ai/tools/types";

const inputSchema = z
  .object({
    communityId: z.string().trim().min(1).max(64).optional(),
    limit: z.number().int().min(1).max(20).default(10),
  })
  .strict();
type Input = z.infer<typeof inputSchema>;

const visitSelect = {
  id: true,
  scheduledDate: true,
  occurrence: { select: { serviceDate: true } },
  windowStart: true,
  windowEnd: true,
  status: true,
  unit: { select: { label: true } },
  serviceLabel: true,
} as const;

function serializeVisit(visit: {
  id: string;
  scheduledDate: Date | null;
  occurrence: { serviceDate: Date };
  windowStart: string | null;
  windowEnd: string | null;
  status: string;
  unit: { label: string } | null;
  serviceLabel?: string | null;
}) {
  return {
    id: visit.id,
    // A stop is an HOA unit or a neighbourhood home; both have a label.
    stopLabel: visit.unit?.label ?? visit.serviceLabel ?? "Home",
    scheduledDate: visit.scheduledDate?.toISOString() ?? null,
    // Planned by the service, even when the provider has not set a time yet.
    serviceDate: visit.occurrence.serviceDate.toISOString(),
    windowStart: visit.windowStart,
    windowEnd: visit.windowEnd,
    status: visit.status,
  };
}

export const getServiceSchedule: ToolDefinition<Input> = {
  name: "get_service_schedule",
  description:
    "Upcoming service visits, soonest first. `serviceDate` is the planned day; an `unscheduled` visit has no time set yet. Providers get their own upcoming visits (no `communityId` needed). Homeowners and HOA managers get their own community unless `communityId` is given; admins must pass it. Homeowners who are not a manager of that community see only their own unit's visits.",
  parameters: {
    type: "object",
    properties: {
      communityId: {
        type: "string",
        description: "Omit to use the caller's own community. Required for admins; ignored for providers.",
      },
      limit: { type: "integer", minimum: 1, maximum: 20, description: "Max visits to return." },
    },
    additionalProperties: false,
  },
  inputSchema,
  async run(scope, input) {
    // From the start of today, so today's visits still count. A visit the
    // provider has not put on a day plan yet has no scheduledDate.
    const today = new Date(new Date().setUTCHours(0, 0, 0, 0));
    const upcoming = {
      status: { in: ["unscheduled", "scheduled", "en_route", "in_progress"] },
      occurrence: { serviceDate: { gte: today } },
    } satisfies Prisma.ServiceVisitWhereInput;
    const orderBy = { occurrence: { serviceDate: "asc" } } as const;

    if (scope.role === "provider") {
      const visits = await db.serviceVisit.findMany({
        where: { AND: [upcoming, { occurrence: { agreement: { providerUserId: scope.userId } } }] },
        orderBy,
        take: input.limit,
        select: visitSelect,
      });
      return {
        data: { visits: visits.map(serializeVisit) },
        sources: [{ type: "data", label: "Your schedule", href: "/app/provider/schedule" }],
      };
    }

    const community = await resolveCallerCommunity(scope, input.communityId);
    if ("choices" in community) return chooseCommunity(community.choices);
    const { access } = community;
    // Two kinds of stop live in this table. A manager sees the community's
    // whole schedule; a resident sees only their own home, whether that home
    // is an HOA unit or their own neighbourhood address.
    const scopeFilter = access.isManagerOrAdmin
      ? {
          OR: [
            { unit: { communityId: access.communityId } },
            { occurrence: { agreement: { communityId: access.communityId } } },
          ],
        }
      : {
          OR: [
            {
              unit: {
                communityId: access.communityId,
                id: { in: await residentUnitIds(scope.userId, access.communityId) },
              },
            },
            {
              homeownerUserId: scope.userId,
              occurrence: { agreement: { communityId: access.communityId } },
            },
          ],
        };

    const visits = await db.serviceVisit.findMany({
      where: { AND: [upcoming, scopeFilter] },
      orderBy,
      take: input.limit,
      select: visitSelect,
    });

    return {
      data: { communityId: access.communityId, visits: visits.map(serializeVisit) },
      sources: [
        {
          type: "data",
          label: `Schedule — ${access.name}`,
          href: access.isManagerOrAdmin ? "/app/hoa/dashboard" : "/app/homeowner/community",
        },
      ],
    };
  },
};
