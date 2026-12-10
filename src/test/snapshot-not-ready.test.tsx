import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SnapshotNotReady from "../components/SnapshotNotReady";

describe("SnapshotNotReady", () => {
  afterEach(cleanup);

  it("shows a loading status under the route title", () => {
    render(<SnapshotNotReady outcome={{ kind: "loading" }} title="Health" />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading snapshot...");
    expect(screen.getByRole("heading", { name: "Health" })).toHaveClass(
      "sr-only",
    );
  });

  it("shows the error message as an alert under the route title", () => {
    render(
      <SnapshotNotReady
        outcome={{ kind: "error", error: new Error("Request failed (500)") }}
        title="Shifts"
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Request failed (500)");
    expect(screen.getByRole("heading", { name: "Shifts" })).toHaveClass(
      "sr-only",
    );
  });

  it("falls back to a generic message when the error has none", () => {
    render(
      <SnapshotNotReady
        outcome={{ kind: "error", error: new Error("") }}
        title="Live"
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to load the snapshot.",
    );
  });

  it("shows the unsupported version message as a status under the route title", () => {
    render(
      <SnapshotNotReady
        outcome={{ kind: "unsupported", version: "2" }}
        title="Sport: MLB"
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Unsupported snapshot schema version: 2.",
    );
    expect(screen.getByRole("heading", { name: "Sport: MLB" })).toHaveClass(
      "sr-only",
    );
  });
});
