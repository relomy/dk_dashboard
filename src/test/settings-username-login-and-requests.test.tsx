import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  field,
  heldResponses,
  renderSettings,
  resultsWith,
  server,
} from "./settingsUsernameTestKit";

const claim = /Found in|No entries found/;
const using = "Using your login name, friend.";

describe("with no saved name", () => {
  it("says in how many contests the login name was found", async () => {
    server.results = resultsWith("Friend", "friend (2/3)", "other");
    renderSettings();

    expect(
      await screen.findByText(`${using} Found in 2 contests, last 30 days.`),
    ).toBeInTheDocument();
  });

  it("says when it was not found, without a spelling hint", async () => {
    server.results = resultsWith("other");
    renderSettings();

    expect(
      await screen.findByText("No entries found for it in the last 30 days."),
    ).toBeInTheDocument();
    expect(screen.getByText(using)).toBeInTheDocument();
    expect(screen.queryByText(/Check the spelling/)).not.toBeInTheDocument();
  });

  it.each([
    ["load", () => new Promise<Response>(() => {})],
    ["fail", () => Promise.resolve(new Response("{}", { status: 500 }))],
  ])("makes no claim while the results %s", async (_, results) => {
    const answer = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((input, init) =>
      String(input).includes("/api/results") ? results() : answer(input, init),
    );
    renderSettings();

    expect(await screen.findByText(using)).toBeInTheDocument();
    expect(screen.queryByText(claim)).not.toBeInTheDocument();
  });
});

const type = async (value: string) =>
  fireEvent.change(await field(), { target: { value } });
const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

describe("slow requests", () => {
  it("keeps text typed while the saved name loads", async () => {
    server.saved = "Old_Name";
    const held = heldResponses("GET");
    renderSettings();

    await type("typed");
    await held.release();

    expect(
      await screen.findByRole("button", { name: "Save" }),
    ).toBeInTheDocument();
    expect(await field()).toHaveValue("typed");
  });

  it('keeps text typed while a save is on its way, without "Saved."', async () => {
    renderSettings();
    await screen.findByText(using);
    const held = heldResponses("POST");

    await type("first");
    submit();
    await type("first_and_more");
    await held.release();

    expect(
      await screen.findByRole("button", { name: "Use login name instead" }),
    ).toBeInTheDocument();
    expect(await field()).toHaveValue("first_and_more");
    expect(screen.queryByText("Saved.")).not.toBeInTheDocument();
  });

  it("sends a second save only after the first has answered", async () => {
    renderSettings();
    await screen.findByText(using);
    const held = heldResponses("POST");

    await type("first");
    submit();
    await type("second");
    submit();
    await vi.waitFor(() => expect(held.count()).toBe(1));
    await held.release();
    await vi.waitFor(() => expect(held.count()).toBe(1));
    await held.release();

    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(server.saved).toBe("second");
    expect(await field()).toHaveValue("second");
  });

  it('drops "Saved." once the text changes', async () => {
    renderSettings();
    await screen.findByText(using);
    await type("first");
    submit();
    await screen.findByText("Saved.");

    await type("firs");

    expect(screen.queryByText("Saved.")).not.toBeInTheDocument();
  });

  it("shows a failed save in ink", async () => {
    renderSettings();
    await screen.findByText(using);
    server.saveFails = true;
    await type("first");
    submit();

    const error = await screen.findByText("Server error");
    expect(error).not.toHaveClass("text-muted-foreground");
    expect(await field()).toHaveValue("first");
  });
});
