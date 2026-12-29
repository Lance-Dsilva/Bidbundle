// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import * as route from "@/app/api/email-unsubscribe/[token]/route";
import { EmailUnsubscribe } from "@/components/account/EmailUnsubscribe";
import { getEmailProvider } from "@/lib/server/email";
import { buildNotificationOps, deliverPendingOutbox } from "@/lib/server/notifications";

const TOKEN = "3f1c2d4e-0a1b-4c2d-8e3f-123456789abc";
const state = vi.hoisted(() => ({ profile: null as null | { notifyEmail: boolean; emailUnsubscribeToken: string }, events: [] as unknown[], updated: [] as unknown[], outbox: [] as { payload: Record<string, unknown> }[], done: [] as unknown[] }));
vi.mock("@/lib/server/db", () => ({ db: {
  $queryRaw: async () => state.events,
  outboxEvent: { updateMany: async () => ({ count: 1 }), update: async ({ data }: { data: unknown }) => { state.done.push(data); return {}; }, createMany: ({ data }: { data: typeof state.outbox }) => { state.outbox.push(...data); } },
  notification: { createMany: () => undefined },
  homeownerProfile: {
    findFirst: async () => state.profile,
    updateMany: async (input: { where: { emailUnsubscribeToken: string } }) => { state.updated.push(input); return { count: input.where.emailUnsubscribeToken === state.profile?.emailUnsubscribeToken ? 1 : 0 }; },
  },
} }));

const send = vi.fn();
beforeEach(() => {
  Object.assign(state, { profile: { notifyEmail: true, emailUnsubscribeToken: TOKEN }, events: [], updated: [], outbox: [], done: [] });
  vi.stubEnv("RESEND_API_KEY", "re_test"); vi.stubEnv("EMAIL_FROM_ADDRESS", "Bundleen <a@example.com>"); vi.stubEnv("APP_URL", "https://bundleen.example");
  send.mockReset().mockImplementation(async () => Response.json({ id: "m1" }));
  vi.stubGlobal("fetch", send);
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const event = (payload: object) => ({ id: "e1", kind: "notification_email", dedupeKey: "email:x", attempts: 0, payload: { to: "r@example.com", subject: "Hi", text: "Body", ...payload } });
const sent = () => send.mock.calls.map(([, init]) => JSON.parse(init.body));

it("marks only the emails a person may turn off", () => {
  const intent = { userId: "u1", email: "r@example.com", kind: "visit" as const, title: "T", body: "B", dedupeKey: "k" };
  buildNotificationOps([intent, { ...intent, emailPolicy: "required" }, { ...intent, vendorOutreach: true }]);
  expect(state.outbox.map((row) => row.payload.optOutUserId)).toEqual(["u1", undefined, undefined]);
});

it("adds the link and the one-click header to an email that can be turned off", async () => {
  state.events = [event({ optOutUserId: "u1" })];
  await deliverPendingOutbox();
  expect(sent()).toEqual([expect.objectContaining({
    text: `Body\n\nStop emails like this: https://bundleen.example/email-unsubscribe/${TOKEN}`,
    headers: { "List-Unsubscribe": `<https://bundleen.example/api/email-unsubscribe/${TOKEN}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  })]);
});

it("leaves required emails, and people without the setting, as they were", async () => {
  state.events = [event({})];
  await deliverPendingOutbox();
  state.profile = null;
  state.events = [event({ optOutUserId: "provider" })];
  await deliverPendingOutbox();
  expect(sent()).toHaveLength(2);
  for (const body of sent()) { expect(body.text).toBe("Body"); expect(body.headers).toBeUndefined(); }
});

it("does not send an email that was waiting when the person unsubscribed", async () => {
  state.profile = { notifyEmail: false, emailUnsubscribeToken: TOKEN };
  state.events = [event({ optOutUserId: "u1" })];
  await deliverPendingOutbox();
  expect(send).not.toHaveBeenCalled();
  expect(state.done).toEqual([expect.objectContaining({ status: "delivered", providerMessageId: null })]);
});

it("turns email off from a mail app's one-click request, and only for a real token", async () => {
  const post = (token: string) => route.POST(new Request(`https://bundleen.example/api/email-unsubscribe/${token}`, { method: "POST", headers: { Origin: "https://mail.example" }, body: "List-Unsubscribe=One-Click" }), { params: Promise.resolve({ token }) });
  expect((await post(TOKEN)).status).toBe(200);
  expect(state.updated).toEqual([{ where: { emailUnsubscribeToken: TOKEN }, data: { notifyEmail: false } }]);
  expect((await post(TOKEN.replace("3", "4"))).status).toBe(404);
  expect((await post("guess")).status).toBe(404);
  expect(state.updated).toHaveLength(2);
});

it("changes nothing when the link is only opened", async () => {
  const response = await route.GET(new Request(`https://bundleen.example/api/email-unsubscribe/${TOKEN}`), { params: Promise.resolve({ token: TOKEN }) });
  expect(response.headers.get("location")).toBe(`https://bundleen.example/email-unsubscribe/${TOKEN}`);
  render(<EmailUnsubscribe token={TOKEN} />);
  expect(state.updated).toEqual([]);
  expect(send).not.toHaveBeenCalled();
  send.mockResolvedValueOnce(Response.json({ error: "This unsubscribe link does not work." }, { status: 404 })).mockResolvedValueOnce(Response.json({ unsubscribed: true }));
  fireEvent.click(screen.getByRole("button", { name: "Stop emails" }));
  expect(await screen.findByText("This unsubscribe link does not work.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Stop emails" }));
  expect(await screen.findByRole("heading", { name: "Emails are off" })).toBeInTheDocument();
  expect(send).toHaveBeenLastCalledWith(`/api/email-unsubscribe/${TOKEN}`, { method: "POST" });
});

it("keeps plain emails unchanged at the sender", async () => {
  await getEmailProvider().send({ to: "a@example.com", subject: "S", text: "T" });
  expect(sent()[0]).not.toHaveProperty("headers");
});
