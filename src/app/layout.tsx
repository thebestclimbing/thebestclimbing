import type { Metadata, Viewport } from "next";
import { Jua, Noto_Sans_KR } from "next/font/google";
import "./globals.css";
import { SplashProvider } from "@/components/SplashProvider";
import { AppShell } from "@/components/AppShell";
import { GamificationGate } from "@/components/gamification/GamificationGate";
import { NoticePopup } from "@/components/NoticePopup";

const notoSans = Noto_Sans_KR({
  variable: "--font-climb-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

/** 시안의 제목 글꼴 */
const jua = Jua({ variable: "--font-climb-display", weight: "400", preload: false });

export const metadata: Metadata = {
  title: "베스트클라이밍",
  description: "베스트클라이밍 - 오늘의 완등자, 운동일지, 출석체크",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.png", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "베스트클라이밍",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#117c46",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={`${notoSans.variable} ${jua.variable}`}>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      </head>
      <body className="min-h-screen bg-[var(--background)] text-[var(--foreground)] antialiased">
        <SplashProvider>
          <AppShell>{children}</AppShell>
          <NoticePopup />
          <GamificationGate />
        </SplashProvider>
      </body>
    </html>
  );
}
