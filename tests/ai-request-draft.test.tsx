// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { RequestDraftPreview } from "@/components/hoa/RequestDraftPreview";
import { requestDraftEvent, resolveAiNavigation } from "@/lib/ai-navigation";

it("previews wording privately and requires a separate user action to copy it into the form", () => {
  const draft = { title: "Spring pool cleaning", description: "Clean the pool before opening week." };
  const submit = vi.fn();
  const { container } = render(<form onSubmit={submit}>
    <RequestDraftPreview communityId="my-hoa" disabled={false} />
    <input name="title" aria-label="Title" defaultValue="Existing title" />
    <textarea name="description" aria-label="Scope" />
    <input name="publish" type="checkbox" defaultChecked aria-label="Publish" />
  </form>);
  const destination = resolveAiNavigation({ view: "hoa-draft", communityId: "my-hoa", draft })!;
  expect(destination.href).toBe("/app/hoa/dashboard?community=my-hoa");
  act(() => { container.querySelector(`#${destination.target}`)!.dispatchEvent(new CustomEvent(requestDraftEvent, { detail: destination.draft })); });
  expect(screen.getByText(draft.title)).toBeInTheDocument();
  expect(screen.getByLabelText("Title")).toHaveValue("Existing title");
  fireEvent.click(screen.getByRole("button", { name: "Use in form" }));
  expect(screen.getByLabelText("Title")).toHaveValue(draft.title);
  expect(screen.getByLabelText("Scope")).toHaveValue(draft.description);
  expect(screen.getByLabelText("Publish")).not.toBeChecked();
  expect(submit).not.toHaveBeenCalled();
});
