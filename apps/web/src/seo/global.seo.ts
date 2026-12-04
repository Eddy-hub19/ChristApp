import type { Metadata } from "next";
import { siteOrigin } from "@/lib/siteOrigin";
import { appleStartupImages } from "./appleSplash";

/** Картинка превью ссылки (Open Graph / Twitter): 1600x900, файл public/og/christapp.jpg. Относительный url разворачивается через metadataBase. */
export const OG_IMAGE = {
  url: "/og/christapp.jpg",
  width: 1600,
  height: 900,
  alt: "ChristApp - всё христианское сообщество в одном приложении: общение, Christ Radio, Киношка и игра Отари",
  type: "image/jpeg",
};

export const globalSeo: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: "Christ App",
  description: "Bible reader and chat with Jesus",
  openGraph: {
    type: "website",
    siteName: "ChristApp",
    title: "Christ App",
    description: "Bible reader and chat with Jesus",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Christ App",
    description: "Bible reader and chat with Jesus",
    images: [OG_IMAGE.url],
  },
  applicationName: "Christ App",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black",
    title: "Christ App",
    startupImage: appleStartupImages,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};
