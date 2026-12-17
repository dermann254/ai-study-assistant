"use client";

import { LanguageProvider } from "@/lib/language-context";
import { AuthProvider } from "@/components/AuthProvider";

export function LanguageProviderWrapper({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <AuthProvider>{children}</AuthProvider>
    </LanguageProvider>
  );
}
