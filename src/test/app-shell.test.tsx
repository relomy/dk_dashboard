import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import AppShell from "../components/AppShell";
import TopBarSlot from "../components/TopBarSlot";
import { AuthProvider } from "../context/AuthProvider";
import { ProfileProvider } from "../context/ProfileProvider";
import { stubApi } from "./appShellTestKit";

describe("top bar slot", () => {
  it("renders what a route puts into it inside the bar", async () => {
    stubApi("friend");
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/x"]}>
          <AuthProvider>
            <ProfileProvider>
              <Routes>
                <Route element={<AppShell />}>
                  <Route
                    path="/x"
                    element={<TopBarSlot>CASH 179.75</TopBarSlot>}
                  />
                </Route>
              </Routes>
            </ProfileProvider>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await within(screen.getByRole("banner")).findByText("CASH 179.75"),
    ).toBeInTheDocument();
  });
});

describe("browser tab title", () => {
  it("names the app", () => {
    expect(indexHtml).toMatch(/<title>DK Dashboard<\/title>/);
  });
});
