import { inter, geistMono, bodoniModa } from "@/styles/fonts";
import "@/styles/globals.scss";
import type { ReactNode } from "react";
import HtmlBootstrapSync from "@/components/HtmlBootstrapSync/HtmlBootstrapSync";
import ClientErrorReporter from "@/components/ClientErrorReporter/ClientErrorReporter";
import { DESIGN_BG_BASE_COLORS } from "@/lib/designBackground";
import { getDirectApiOrigin, getHttpApiBase } from "@/lib/apiBase";

/**
 * Блокуючий скрипт у <head>: тема (і окрема тема екранів входу `authTheme`, за замовчуванням світла) застосовується до першого paint, інакше сторінка
 * встигає намалюватися темною і лише потім перемкнутися на світлу (спалах при завантаженні).
 */
const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t="dark";document.documentElement.setAttribute("data-theme",t);}catch(e){}try{if(localStorage.getItem("authTheme")==="dark")document.documentElement.setAttribute("data-auth-theme","dark");}catch(e){}try{var p=JSON.parse(localStorage.getItem("christapp:fontPrefs")||"null"),h=document.documentElement;if(p&&p.size&&p.size!=="md")h.setAttribute("data-text-size",String(p.size));}catch(e){}})();`;

/**
 * Новый дизайн (`<html data-design="v2">`) включён по умолчанию на всех хостах.
 * `?design=off` выключает (запоминается в localStorage), `?design=v2` включает обратно. Новый дизайн всегда тёмный.
 * Выполняется до первого paint, после скрипта темы.
 */
const DESIGN_BOOTSTRAP_SCRIPT = `(function(){try{var h=document.documentElement,q=new URLSearchParams(location.search).get("design"),on=true,v=null;try{if(q==="v2"||q==="off")localStorage.setItem("design",q);v=localStorage.getItem("design");}catch(e){}if(v==="off")on=false;if(on){h.setAttribute("data-design","v2");try{var br=Number(localStorage.getItem("christapp:designBgBrightness"));if(br>=40&&br<=130){h.style.setProperty("--design-bg-dim",String(br<100?(100-br)/100*1.1:0));h.style.setProperty("--design-bg-lift",String(br>100?(br-100)/100*1.2:0));}}catch(e){}var bl=8;try{var bs=localStorage.getItem("christapp:designBgBlur");if(bs!==null&&isFinite(Number(bs)))bl=Number(bs);}catch(e){}if(bl>0&&bl<=24)h.style.setProperty("--design-bg-blur","blur("+bl+"px)");h.setAttribute("data-design-bg","scene-cabin");try{if(localStorage.getItem("christapp:designBgCabin")!=="1"){localStorage.setItem("christapp:designBg","scene-cabin");localStorage.setItem("christapp:designBgCabin","1");}}catch(e){}try{var g=localStorage.getItem("christapp:designBg");if(g==="plum"||g==="night"||g==="forest"||g==="desert"||g==="aurora"||/^live-(ice-night|aurora|frost-lavender|winter-amber|snow-haze|fir|space|crimson|ocean)$/.test(g)||/^grad-(morning-sky|peach-dawn|lavender|mint|sea-breeze|azure|golden-dawn|rose-pearl|amethyst|twilight|lagoon|ruby-sunset)$/.test(g)||/^scene-(forest|sunset|night|sky|lavender|desert|sea|mountains|autumn|winter|moonlake|cabin)$/.test(g))h.setAttribute("data-design-bg",g);}catch(e){}}}catch(e){}})();`;

/**
 * Критичний CSS, який фарбує html/body у колір теми ще до того, як завантажиться і
 * розпарситься основний stylesheet — без нього перший кадр малюється білим за замовчуванням.
 * Дублює `--background` з `globals.scss` (dark = дефолт, light — під атрибутом теми).
 */
const CRITICAL_THEME_CSS = `html,body{background:#17151a;color-scheme:dark}html[data-theme="light"],html[data-theme="light"] body{background:#f8f2e9;color-scheme:light}html[data-design="v2"],html[data-design="v2"] body{background:#0a1326;color-scheme:dark}html[data-design="v2"][data-theme="light"],html[data-design="v2"][data-theme="light"] body{background:#e6edf8;color-scheme:light}html[data-design="v2"][data-theme="dark"][data-design-bg="plum"],html[data-design="v2"][data-theme="dark"][data-design-bg="plum"] body{background:#160e1f}` +
  Object.entries(DESIGN_BG_BASE_COLORS)
    .map(([id, [dark, light]]) => {
      const sel = (theme: string) => `html[data-design="v2"][data-theme="${theme}"][data-design-bg="${id}"],html[data-design="v2"][data-theme="${theme}"][data-design-bg="${id}"] body`;
      return `${sel("dark")}{background:${dark}}${sel("light")}{background:${light}}`;
    })
    .join("");

/**
 * Health-check бекенду стартує тут, у <head>, ще до завантаження React-бандла —
 * саме це визначає, чи встигнемо вкластися в паузу перед показом ServerStartupScreen
 * (`useServerStartupBoot` читає `window.__earlyHealthCheck` замість повторного запиту).
 */
const EARLY_HEALTH_CHECK_SCRIPT = `(function(){try{var startedAt=Date.now();var ctrl=new AbortController();var timer=setTimeout(function(){ctrl.abort();},8000);var promise=fetch(${JSON.stringify(`${getHttpApiBase()}/health`)},{method:"GET",cache:"no-store",signal:ctrl.signal}).then(function(res){clearTimeout(timer);if(!res.ok)return false;var ct=res.headers.get("content-type")||"";if(ct.indexOf("application/json")!==-1){return res.json().then(function(b){return !!(b&&b.ok===true);}).catch(function(){return false;});}return true;}).catch(function(){clearTimeout(timer);return false;});window.__earlyHealthCheck={startedAt:startedAt,promise:promise};}catch(e){}})();`;

/** Прямий origin Nest (WebSocket/презенс): преконект, щоб TLS/TCP не чекали на React-бандл. */
function resolvePreconnectOrigin(): string | null {
  try {
    const url = new URL(getDirectApiOrigin());
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Спільна `<html>`-оболонка: шрифти та глобальні стилі. `lang` задається сервером за локаллю сторінки
 * (en/ru/uk), тому правильний і без JS. Підключається в `app/[lang]/layout.tsx` та `app/(root)/layout.tsx`.
 */
export default function RootHtml({
  lang,
  children,
}: {
  lang: string;
  children: ReactNode;
}) {
  const preconnectOrigin = resolvePreconnectOrigin();

  return (
    <html lang={lang} suppressHydrationWarning data-theme="dark">
      <head>
        {/* suppressHydrationWarning: розширення браузера (напр. з `body[unresolved]{…}`) вставляють свій <style>
            першим у <head>, і React звіряє з ним наш критичний стиль — без цього прапора dev падає з hydration error. */}
        <style suppressHydrationWarning dangerouslySetInnerHTML={{ __html: CRITICAL_THEME_CSS }} />
        {/* Next 16 генерує лише сучасний `mobile-web-app-capable` для appleWebApp.capable;
            старий vendor-tag лишаємо вручну під iOS-версії, що ще не знають новий. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        {/* Овечка заставки грузится заранее: SVG-<image> иначе начинает качать её только после разбора разметки. */}
        <link rel="preload" as="image" href="/sheep-bubble.webp" type="image/webp" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: DESIGN_BOOTSTRAP_SCRIPT }} />
        {preconnectOrigin ? (
          <>
            <link rel="preconnect" href={preconnectOrigin} />
            <link rel="dns-prefetch" href={preconnectOrigin} />
          </>
        ) : null}
        <script
          dangerouslySetInnerHTML={{ __html: EARLY_HEALTH_CHECK_SCRIPT }}
        />
      </head>
      <body
        className={`${inter.variable} ${geistMono.variable} ${bodoniModa.variable}`}
      >
        <HtmlBootstrapSync />
        <ClientErrorReporter />
        {children}
      </body>
    </html>
  );
}
