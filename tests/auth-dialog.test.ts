import React, { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const { auth } = vi.hoisted(() => ({
  auth: { authOpen: false, authMode: "login", user: null },
}));

vi.mock("@/components/AuthProvider", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => auth,
}));

vi.mock("@/lib/language-context", () => ({
  LanguageProvider: ({ children }: { children: ReactNode }) => children,
  useLanguageContext: () => ({ languageCode: "de", level: "A2" }),
}));

import { LanguageProviderWrapper } from "@/components/LanguageProviderWrapper";

// Support the JSX runtime used by the project's component files in Vitest.
vi.stubGlobal("React", React);
afterAll(() => vi.unstubAllGlobals());

function renderApp() {
  return renderToStaticMarkup(
    createElement(LanguageProviderWrapper, null, createElement("main", null, "App content")),
  );
}

describe("global authentication dialog", () => {
  beforeEach(() => {
    auth.authOpen = false;
    auth.authMode = "login";
  });

  it("keeps app content visible without an open dialog", () => {
    const html = renderApp();
    expect(html).toContain("App content");
    expect(html).not.toContain('role="dialog"');
  });

  it("renders the login form when authentication is opened", () => {
    auth.authOpen = true;
    const html = renderApp();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('type="email"');
    expect(html).toContain('type="password"');
    expect(html).toContain("Log in");
    expect(html).toContain("Continue as Guest");
  });

  it("renders signup from the same global dialog", () => {
    auth.authOpen = true;
    auth.authMode = "signup";
    const html = renderApp();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('placeholder="Display name"');
    expect(html).toContain("Create account");
  });
});
