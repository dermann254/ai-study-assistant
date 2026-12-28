"use client";

import { LanguageProvider } from "@/lib/language-context";
import { AuthProvider } from "@/components/AuthProvider";
import { AuthModal } from "@/components/AuthModal";
import { HistoricBackground } from "@/components/HistoricBackground";
import { MediaPlayerProvider } from "@/components/MediaPlayerProvider";

export function LanguageProviderWrapper({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <AuthProvider>
        <div className="app-shell">
        <HistoricBackground />
        <MediaPlayerProvider>{children}</MediaPlayerProvider>
        <AuthModal />
        </div>
      </AuthProvider>
    </LanguageProvider>
  );
}
