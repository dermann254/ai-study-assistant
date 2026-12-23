import type { Metadata, Viewport } from "next";
import { Archivo_Black, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { LanguageProviderWrapper } from "@/components/LanguageProviderWrapper";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const archivoBlack = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-archivo-black",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Say It Again — voice-first language tutor",
    template: "%s · Say It Again",
  },
  description:
    "Talk naturally with a voice-first language tutor. It waits through your pauses, jokes about the mistake, gives the fix, speaks it, and brings every fix back for review.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b0b0b",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${archivoBlack.variable} ${spaceGrotesk.variable} min-h-screen w-full overflow-x-hidden`}>
      <body className="min-h-screen w-full overflow-x-hidden font-sans antialiased" suppressHydrationWarning><LanguageProviderWrapper><ErrorBoundary>{children}</ErrorBoundary></LanguageProviderWrapper><ServiceWorkerRegister /></body>
    </html>
  );
}
