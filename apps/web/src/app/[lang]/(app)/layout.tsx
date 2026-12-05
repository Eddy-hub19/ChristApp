import type { Metadata, Viewport } from "next";
import DesignBackdrop from "@/components/DesignBackdrop/DesignBackdrop";
import AppBackground from "@/components/ChatBackground/ChatBackground";
import AdaptiveMain from "@/components/AdaptiveMain/AdaptiveMain";
import CinemaProvider from "@/components/Cinema/CinemaProvider";
import AppWhatsNew from "@/components/AppWhatsNew/AppWhatsNew";
import AnnouncementBanner from "@/components/AnnouncementBanner/AnnouncementBanner";
import OtaraAnnouncement from "@/components/OtaraAnnouncement/OtaraAnnouncement";
import AuthSessionSync from "@/components/AuthSessionSync/AuthSessionSync";
import PresenceSocket from "@/components/PresenceSocket/PresenceSocket";
import PlayerAutoPause from "@/components/SheepPlayer/PlayerAutoPause";
import PwaInstallPrompt from "@/components/PwaInstallPrompt/PwaInstallPrompt";
import PwaRegistration from "@/components/PwaRegistration/PwaRegistration";
import PushAutoSync from "@/components/PushAutoSync/PushAutoSync";
import HutBackgroundOffer from "@/components/HutBackgroundOffer/HutBackgroundOffer";
import PushEnablePrompt from "@/components/PushEnablePrompt/PushEnablePrompt";
import BackgroundGuard from "@/components/BackgroundGuard/BackgroundGuard";
import SnowEffect from "@/components/SnowEffect/SnowEffect";
import SplashScreen from "@/components/SplashScreen/SplashScreen";
import TabBar from "@/components/TabBar/TabBar";
import ThemeToggle from "@/components/ThemeToggle/ThemeToggle";
import Providers from "@/providers/providers";
import { globalSeo } from "@/seo/global.seo";

export const metadata: Metadata = globalSeo;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  // Android: клавіатура стискає контент, а не накриває його.
  interactiveWidget: "resizes-content",
  // Приложение по умолчанию тёмное («Зелёный лес»): "light dark" давал белый холст до загрузки CSS на телефонах со светлой системной
  // темой (белая вспышка при запуске PWA). Светлую тему приложения включает CSS (color-scheme на html), а не мета-тег.
  colorScheme: "dark",
  themeColor: "#06120d",
};

/**
 * Оболонка застосунку (авторизація, сокети, навбар, сплеш). Публічні сторінки
 * (лендинг, Privacy Policy, Terms) живуть у групі `(site)` і цю оболонку не підключають —
 * тому не залежать від сесії, localStorage і клієнтського JS.
 */
export default function AppShellLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SplashScreen />
      <Providers>
        <AuthSessionSync />
        <PwaRegistration />
        <PwaInstallPrompt />
        <PushAutoSync />
        <AppWhatsNew />
        <PresenceSocket>
          <CinemaProvider>
            <PlayerAutoPause />
            <OtaraAnnouncement />
            <AnnouncementBanner />
            <PushEnablePrompt />
            <HutBackgroundOffer />
            <DesignBackdrop />
            <SnowEffect />
            <BackgroundGuard />
            <AppBackground />
            <ThemeToggle />
            <AdaptiveMain>{children}</AdaptiveMain>
            <TabBar />
          </CinemaProvider>
        </PresenceSocket>
      </Providers>
    </>
  );
}
