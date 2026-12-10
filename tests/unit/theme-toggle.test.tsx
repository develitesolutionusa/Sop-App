import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { ThemeToggle } from "@/components/shared/theme-toggle";

beforeAll(() => {
  // jsdom has no matchMedia; next-themes reads the system preference through it.
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

beforeEach(() => {
  window.localStorage.setItem("theme", "light");
});

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
  window.localStorage.clear();
});

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

describe("ThemeToggle", () => {
  it("switches the document to dark mode and updates its label", async () => {
    renderToggle();
    fireEvent.click(await screen.findByRole("button", { name: "Switch to dark mode" }));
    await waitFor(() => {
      expect(document.documentElement).toHaveClass("dark");
    });
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });

  it("switches back to light mode", async () => {
    window.localStorage.setItem("theme", "dark");
    renderToggle();
    fireEvent.click(await screen.findByRole("button", { name: "Switch to light mode" }));
    await waitFor(() => {
      expect(document.documentElement).not.toHaveClass("dark");
    });
  });
});
