/** Де живе база (за хостом з DATABASE_URL; пароль і логін не читаємо й не віддаємо). */
export type DbLocation = {
  host: string;
  /** Сейчас всегда `postgres`. */
  vendor: string;
  /** Регіон хмари, якщо його видно з хоста (для власного сервера - null). */
  region: string | null;
  /** Через пулер ли идёт подключение; null - неизвестно. */
  pooled: boolean | null;
  /** База на этом же сервере: localhost или имя сервиса docker (хост без точки, например `db`). */
  local: boolean;
};

/** Хост з DATABASE_URL (без логіна й пароля). */
export function describeDatabaseUrl(
  url: string | undefined = process.env.DATABASE_URL,
): DbLocation | null {
  let host: string;
  try {
    host = new URL(url ?? '').hostname;
  } catch {
    return null;
  }
  const local =
    host === 'localhost' || host === '127.0.0.1' || host === '::1' || !host.includes('.');
  return { host, vendor: 'postgres', region: null, pooled: null, local };
}

export type ServerLocation = {
  /** Хостинг: `SERVER_PROVIDER` (по умолчанию hetzner). */
  provider: string;
  /** Площадка из `SERVER_REGION` (например fsn1, nbg1, hel1); null - не задана. */
  region: string | null;
};

export function describeServerLocation(
  env: NodeJS.ProcessEnv = process.env,
): ServerLocation {
  const provider = env.SERVER_PROVIDER?.trim().toLowerCase() || 'hetzner';
  const region = env.SERVER_REGION?.trim().toLowerCase() || null;
  return { provider, region };
}

/** Налаштування пулу pg (Prisma 7 + driver adapter ігнорує connection_limit / pool_timeout з URL - діють лише ці). */
export type PoolSettings = {
  max: number;
  connectionTimeoutMillis: number;
  idleTimeoutMillis: number;
};

const positiveInt = (raw: string | undefined, fallback: number) => {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export function resolvePoolSettings(
  env: NodeJS.ProcessEnv = process.env,
): PoolSettings {
  return {
    max: positiveInt(env.DB_POOL_MAX, 10),
    // без ліміту черга на з'єднання росла б безмежно, поки база повільна; 10 с - і клієнт отримує помилку
    connectionTimeoutMillis: positiveInt(
      env.DB_POOL_CONNECT_TIMEOUT_MS,
      10_000,
    ),
    // 30 с замість 10 с за замовчуванням pg: нове з'єднання (TLS + авторизація) коштує кілька RTT
    idleTimeoutMillis: positiveInt(env.DB_POOL_IDLE_MS, 30_000),
  };
}
