import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/server/db";

const cookie = "bundleen_chatty";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function tokenFor(req: NextRequest) {
  const token = req.cookies.get(cookie)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
export function begin(req: NextRequest) {
  return tokenFor(req) ?? randomBytes(32).toString("hex");
}
export function reply(data: unknown, status = 200, token?: string) {
  const response = NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
  if (token)
    response.cookies.set(cookie, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/chatty",
      maxAge: 86400,
    });
  return response;
}
export function sameOrigin(req: NextRequest) {
  return req.headers.get("origin") === new URL(req.url).origin;
}
// Atomic reservations across instances. A cleared visitor cookie cannot reset the site cap.
export async function reserve(
  req: NextRequest,
  token: string,
  category: "chat" | "audio",
) {
  const day = new Date().toISOString().slice(0, 10);
  const ip =
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "local";
  const caps: [string, number][] = [
    ["site", category === "chat" ? 200 : 240],
    ["ip:" + hash(ip), 60],
    ["visitor:" + hash(token), 30],
  ];
  try {
    await db.$transaction(async (tx) => {
      for (const [key, cap] of caps) {
        const bucket = [day, category, key].join("/");
        const rows = await tx.$queryRaw<
          { used: number }[]
        >`INSERT INTO "ChattyBudget" ("bucket","used") VALUES (${bucket},1)
          ON CONFLICT ("bucket") DO UPDATE SET "used"="ChattyBudget"."used"+1 WHERE "ChattyBudget"."used"<${cap} RETURNING "used"`;
        if (!rows.length) throw new Error("chatty_limit");
      }
    });
    return true;
  } catch (error) {
    if (error instanceof Error && error.message === "chatty_limit")
      return false;
    throw error;
  }
}
