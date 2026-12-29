import { execSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

function resolveBuildSha(): string {
  const commitSha = process.env.GIT_COMMIT_SHA?.trim();
  if (commitSha) {
    return commitSha.slice(0, 7);
  }
  try {
    return execSync("git rev-parse --short HEAD", {
      cwd: __dirname,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "dev";
  }
}

const BUILD_SHA = resolveBuildSha();
const BUILD_DATE = new Date().toISOString().slice(0, 10);

function isPrivateLanIPv4(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) {
    return false;
  }
  const oct = [1, 2, 3, 4].map((i) => Number(m[i]));
  if (oct.some((n) => !Number.isInteger(n) || n > 255)) {
    return false;
  }
  const [a, b] = oct;
  if (a === 10) {
    return true;
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }
  if (a === 192 && b === 168) {
    return true;
  }
  return false;
}

/** Hostnames для allowedDevOrigins (без порта). Убирает предупреждение Next про cross-origin /_next/* при заходе с LAN IP. */
function computeAllowedDevOrigins(): string[] | undefined {
  const out = new Set<string>();

  const fromEnvList =
    process.env.NEXT_ALLOWED_DEV_ORIGINS?.split(",")
      .map((s) => s.trim())
      .filter(Boolean) ?? [];
  for (const item of fromEnvList) {
    if (/^https?:\/\//i.test(item)) {
      try {
        out.add(new URL(item).hostname);
      } catch {
        /* ignore */
      }
    } else if (item) {
      out.add(item);
    }
  }

  for (const key of [
    "NEXT_PUBLIC_APP_URL",
    "NEXT_INTERNAL_APP_ORIGIN",
  ] as const) {
    const raw = process.env[key]?.trim();
    if (raw && /^https?:\/\//i.test(raw)) {
      try {
        out.add(new URL(raw).hostname);
      } catch {
        /* ignore */
      }
    }
  }

  if (process.env.NODE_ENV !== "production") {
    for (const infos of Object.values(os.networkInterfaces())) {
      if (!infos) {
        continue;
      }
      for (const info of infos) {
        if (info.internal || info.family !== "IPv4") {
          continue;
        }
        if (isPrivateLanIPv4(info.address)) {
          out.add(info.address);
        }
      }
    }
  }

  if (out.size === 0) {
    return undefined;
  }
  return Array.from(out);
}

/** Разрешённые источники для next/image: локальные `/uploads/...` и аватары с Cloudinary (`avatarUrl` = `https://res.cloudinary.com/...`). */
function uploadsRemotePatterns(): NonNullable<
  NonNullable<NextConfig["images"]>["remotePatterns"]
> {
  const patterns: NonNullable<
    NonNullable<NextConfig["images"]>["remotePatterns"]
  > = [
    {
      protocol: "http",
      hostname: "localhost",
      port: "3001",
      pathname: "/uploads/**",
    },
    {
      protocol: "http",
      hostname: "127.0.0.1",
      port: "3001",
      pathname: "/uploads/**",
    },
    { protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" },
    { protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" },
  ];

  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    process.env.BACKEND_PROXY_TARGET?.trim();
  if (!apiUrl) {
    return patterns;
  }

  try {
    const parsed = new URL(apiUrl);
    const protocol = parsed.protocol === "https:" ? "https" : "http";
    const entry: (typeof patterns)[number] = {
      protocol,
      hostname: parsed.hostname,
      pathname: "/uploads/**",
    };
    if (parsed.port) {
      entry.port = parsed.port;
    }

    const duplicate = patterns.some(
      (existing) =>
        existing.hostname === entry.hostname &&
        (existing.port ?? "") === (entry.port ?? ""),
    );
    if (!duplicate) {
      patterns.push(entry);
    }
  } catch {
    // невалидный NEXT_PUBLIC_API_URL — остаются только localhost
  }

  return patterns;
}

/** Origins для CSP сервис-воркера (`connect-src`): fetch к API и статике аватаров (Cloudinary, Google). */
function serviceWorkerConnectSrc(): string {
  const parts = new Set<string>([
    "'self'",
    "https://api.prayerpulse.io",
    "https://res.cloudinary.com",
    // Аватарки Google-аккаунтов: сервис-воркер перезапрашивает картинки через fetch(), без этого CSP их блокирует.
    "https://lh3.googleusercontent.com",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
  ]);

  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    process.env.BACKEND_PROXY_TARGET?.trim();
  if (apiUrl) {
    try {
      const parsed = new URL(apiUrl);
      parts.add(`${parsed.protocol}//${parsed.host}`);
    } catch {
      // ignore invalid URL
    }
  }

  return Array.from(parts).join(" ");
}

const allowedDevOrigins = computeAllowedDevOrigins();
const workspaceRoot = path.resolve(__dirname, "../..");

const fluriAliases: Record<string, string> = {
  "@fluritheme/fluri-react": "./node_modules/@fluritheme/fluri-react/dist/index.js",
  "@fluritheme/fluri": "./node_modules/@fluritheme/fluri/dist/index.js",
};

const nextConfig: NextConfig = {
  // Краулерам metadata нужна в <head>, а людям потоковая выдача не даёт внешним источникам задерживать страницу.
  // Это список Next по умолчанию плюс краулеры предпросмотра, которых в нём нет (Telegram, Viber и другие).
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|TelegramBot|Viber|Pinterest|Mastodon|Embedly|Iframely|Snapchat|SummalyBot|Synapse/i,
  ...(process.env.NEXT_OUTPUT === "standalone"
    ? { output: "standalone" as const }
    : {}),
  turbopack: {
    root: workspaceRoot,
    resolveAlias: fluriAliases,
  },
  /** Пакеты fluri экспортируют только условие "import": без алиаса webpack-dev падает с "Package path . is not exported". */
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      ...Object.fromEntries(Object.entries(fluriAliases).map(([k, v]) => [`${k}$`, path.resolve(__dirname, v)])),
    };
    return config;
  },
  env: {
    NEXT_PUBLIC_BUILD_SHA: BUILD_SHA,
    NEXT_PUBLIC_BUILD_DATE: BUILD_DATE,
  },
  ...(allowedDevOrigins ? { allowedDevOrigins } : {}),
  /** HTTP к Nest без CORS: браузер бьёт в тот же origin, Next проксирует на бэкенд. */
  async rewrites() {
    const target = (
      process.env.BACKEND_PROXY_TARGET?.trim() ||
      process.env.NEXT_PUBLIC_API_URL?.trim() ||
      "http://127.0.0.1:3001"
    ).replace(/\/+$/, "");
    return [
      {
        source: "/api/nest/:path*",
        destination: `${target}/:path*`,
      },
    ];
  },
  images: {
    remotePatterns: uploadsRemotePatterns(),
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        source: "/:dir(chat-bg|fonts|flock|bubbles)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self'",
              `connect-src ${serviceWorkerConnectSrc()}`,
            ].join("; "),
          },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          {
            key: "Content-Type",
            value: "application/manifest+json; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
