import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, Lock, Plus, Search } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { channelKeys, channelsFetch, mediaUrl, type ChannelSummary } from "@/lib/channels/api";
import { useMyChannels } from "@/lib/channels/hooks";
import ChannelForm from "./ChannelForm";
import ChannelRules from "./ChannelRules";
import SavedPosts from "./SavedPosts";
import s from "./Channels.module.scss";

/** Вкладка «Каналы» в мессенджере: свои и подписки, поиск публичных, создание. */
export default function ChannelsPanel() {
  const t = useTranslations("channels");
  const router = useRouter();
  const mine = useMyChannels();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  const found = useQuery({
    queryKey: channelKeys.search(search),
    queryFn: () => channelsFetch<ChannelSummary[]>(`/search?q=${encodeURIComponent(search)}`),
    enabled: search.length > 1,
  });
  const searching = search.length > 1;
  const [savedOpen, setSavedOpen] = useState(false);
  const list = (searching ? found.data : mine.data) ?? [];

  return (
    <div className={s.panel} id="chat-tab-panel" role="tabpanel" aria-labelledby="chat-tab-channels">
      <div className={s.panelTop}>
        <label className={s.search}>
          <Search size={16} aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} />
        </label>
        <button type="button" className={s.primary} onClick={() => setCreating(true)}>
          <Plus size={16} aria-hidden /> {t("createShort")}
        </button>
      </div>
      <button type="button" className={s.chip} aria-pressed={savedOpen} onClick={() => setSavedOpen((v) => !v)}>
        <Bookmark size={14} aria-hidden /> {t("saved")}
      </button>
      {savedOpen ? (
        <SavedPosts />
      ) : (
        <>
          {(searching ? found : mine).isLoading ? <p className={s.hint}>{t("loading")}</p> : null}
          {(searching ? found : mine).isError ? <p className={s.error}>{t("errors.failed")}</p> : null}
          {!(searching ? found : mine).isLoading && !list.length ? <p className={s.empty}>{searching ? t("nothingFound") : t("empty")}</p> : null}
          <ul className={s.channelList}>
            {list.map((c) => (
              <li key={c.id}>
                <Link href={`/channels/${c.username}`} className={s.channelRow} style={{ "--channel": c.accent } as React.CSSProperties} prefetch={false}>
                  <span className={s.channelAvatar}>
                    {c.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={mediaUrl(c.avatarUrl)} alt="" loading="lazy" />
                    ) : (
                      c.title.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className={s.channelInfo}>
                    <strong>
                      {c.title} {c.isPublic ? null : <Lock size={12} aria-label={t("private")} />}
                    </strong>
                    <small>{c.description || `@${c.username}`}</small>
                    <small>{t("subscribersCount", { count: c.subscribers })}</small>
                  </span>
                  {c.unread ? <span className={s.unread} aria-label={t("newPosts")} /> : null}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <ChannelRules />
      {creating ? (
        <ChannelForm
          onClose={() => setCreating(false)}
          onSaved={(username) => {
            setCreating(false);
            router.push(`/channels/${username}`);
          }}
        />
      ) : null}
    </div>
  );
}
