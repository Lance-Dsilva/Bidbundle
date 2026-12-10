// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ServiceInterestButton } from "@/components/marketing/ServiceInterestButton";
import { ComingSoonServices } from "@/components/homeowner/ComingSoonServices";

const fetchMock = vi.fn();
function reply(status: number, body: unknown) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
}

beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("homepage I'm interested", () => {
  it("records a signed-in resident in one click", async () => {
    fetchMock.mockImplementation(() => reply(200, { ok: true }));
    render(<ServiceInterestButton serviceKey="pet_waste" serviceName="Pet waste removal" />);
    fireEvent.click(screen.getByRole("button", { name: "I'm interested" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Pet waste removal launches");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/homeowner/service-interest");
  });

  it("asks a visitor for an email and address, then saves it", async () => {
    fetchMock.mockImplementationOnce(() => reply(401, { error: "Authentication required." }))
      .mockImplementationOnce(() => reply(201, { received: true }));
    render(<ServiceInterestButton serviceKey="pet_waste" serviceName="Pet waste removal" />);
    fireEvent.click(screen.getByRole("button", { name: "I'm interested" }));
    await screen.findByRole("form", { name: "Get notified about Pet waste removal" });

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "jo@example.com" } });
    fireEvent.change(screen.getByLabelText("Street address"), { target: { value: "12 Oak St" } });
    fireEvent.change(screen.getByLabelText("ZIP code"), { target: { value: "926" } });
    fireEvent.click(screen.getByRole("button", { name: "Notify me" }));
    expect(await screen.findByText("Enter a 5-digit ZIP code.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText("ZIP code"), { target: { value: "92618" } });
    fireEvent.click(screen.getByRole("button", { name: "Notify me" }));
    await screen.findByRole("status");
    expect(fetchMock.mock.calls[1][0]).toBe("/api/service-interest");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 Oak St", postalCode: "92618" });
  });
});

describe("resident dashboard coming-soon list", () => {
  it("adds and removes interest", async () => {
    fetchMock.mockImplementation((_url: string, init?: RequestInit) => init?.method
      ? reply(200, { ok: true })
      : reply(200, { services: [{ key: "pet_waste", name: "Pet waste removal", comingSoon: true, interested: false }] }));
    render(<ComingSoonServices />);
    const button = await screen.findByRole("button", { name: "I'm interested" });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("button", { pressed: true })).toHaveTextContent("Remove"));
    expect(fetchMock.mock.calls[1][1].method).toBe("POST");
    fireEvent.click(screen.getByRole("button", { pressed: true }));
    await screen.findByRole("button", { name: "I'm interested" });
    expect(fetchMock.mock.calls[2][1].method).toBe("DELETE");
  });
});
