"use client";

import IconCredits from "@/components/IconCredits/IconCredits";
import styles from "@/app/[lang]/(app)/profile/profile.module.scss";
import { useAuth, type AuthUser } from "@/hooks/useAuth";
import { getInitials } from "@/lib/utils";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import GoogleSettingsRow from "@/components/GoogleSettings/GoogleSettingsRow";
import AnalyticsSettingsRow from "@/components/AnalyticsSettings/AnalyticsSettingsRow";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { getAppStreak, hasVisitedToday } from "@/lib/appStreak";
import StreakBadge from "@/components/StreakBadge/StreakBadge";
import { getApiErrorMessage } from "@/lib/apiError";
import { USERNAME_REGEX } from "@/lib/formValidation";
import PushNotificationCenter from "@/components/PushNotificationCenter/PushNotificationCenter";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import {
  SUGGESTED_THEME_BACKGROUND,
  SUGGESTED_THEME_FOREGROUND,
} from "@/lib/userAppearance";
import { isPushSupportedInBrowser } from "@/lib/push";
import { patchMyProfile } from "@/lib/patchProfile";
import {
  fetchPushStatusForQuery,
  pushStatusQueryKey,
} from "@/lib/queries/pushQueries";
import { getHttpApiBase } from "@/lib/apiBase";
import { clearUserCaches } from "@/lib/clearUserCaches";
import { BUILD_DATE } from "@/lib/buildInfo";
import { currentUserQueryKey } from "@/lib/queries/authQueries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  avatarLikesMeQueryKey,
  fetchMyAvatarLikesReceived,
} from "@/lib/queries/avatarLikesQueries";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useHydrated } from "@/hooks/useHydrated";
import LanguageSwitcher from "@/components/LanguageSwitcher/LanguageSwitcher";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import BubbleStyleSettings, { BubbleStyleRow } from "@/components/BubbleStyleSettings/BubbleStyleSettings";
import { ProfileEditRow, SnowRow } from "@/components/ChatPrefs/ChatPrefsRows";
import { canUseBubbleStyles } from "@/lib/bubbleStyles";
import ChatBackgroundSettings from "@/components/ChatPrefs/ChatBackgroundSettings";
import ChatLayoutSettings, { ChatLayoutRow } from "@/components/ChatPrefs/ChatLayoutSettings";
import DesignBackgroundSettings, { DesignBackgroundRow } from "@/components/ChatPrefs/DesignBackgroundSettings";
import FontSettings from "@/components/ChatPrefs/FontSettings";
import { ChatBackgroundRow, FontRow } from "@/components/ChatPrefs/ChatPrefsRows";

type PushPermissionState = NotificationPermission | "unsupported";

function getPushPermissionState(): PushPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }

  return Notification.permission;
}

function effectiveThemeForegroundHex(
  user: { themeForegroundHex?: string | null } | null,
): string {
  const raw = user?.themeForegroundHex?.trim() ?? "";
  return /^#[0-9a-f]{6}$/i.test(raw)
    ? raw.toLowerCase()
    : SUGGESTED_THEME_FOREGROUND.toLowerCase();
}

export default function ProfilePage() {
  const t = useTranslations("profile");
  const tBubbles = useTranslations("bubbleStyles");
  const lang = useLocale();
  const dateLangTag =
    lang === "ua" ? "uk-UA" : lang === "en" ? "en-US" : "ru-RU";
  const hydrated = useHydrated();
  const queryClient = useQueryClient();
  const { user, logout, refreshSession, patchUser, replaceUser } = useAuth({
    redirectIfUnauthenticated: "/",
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [bubbleSettingsOpen, setBubbleSettingsOpen] = useState(false);
  const [bgSettingsOpen, setBgSettingsOpen] = useState(false);
  const [designBgOpen, setDesignBgOpen] = useState(false);
  /* Блок «Настройки» по умолчанию свёрнут; выбор помним в этом браузере (читаем после монтирования, чтобы не ломать гидрацию). */
  const [settingsCollapsed, setSettingsCollapsed] = useState(true);
  useEffect(() => {
    try {
      setSettingsCollapsed(window.localStorage.getItem("christapp:profileSettingsCollapsed") !== "0");
    } catch {}
  }, []);
  const toggleSettingsCollapsed = () => {
    setSettingsCollapsed((v) => {
      try {
        window.localStorage.setItem("christapp:profileSettingsCollapsed", v ? "0" : "1");
      } catch {}
      return !v;
    });
  };
  const [chatLayoutOpen, setChatLayoutOpen] = useState(false);
  const [fontSettingsOpen, setFontSettingsOpen] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [pushPermission, setPushPermission] =
    useState<PushPermissionState>("unsupported");
  const [pushSyncErrorMessage, setPushSyncErrorMessage] = useState<
    string | null
  >(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const [isAvatarUploading, setIsAvatarUploading] = useState(false);
  const [nickEdit, setNickEdit] = useState("");
  const [handleEdit, setHandleEdit] = useState("");
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [avatarCacheBust, setAvatarCacheBust] = useState(0);
  const [dayStreak, setDayStreak] = useState(0);
  const [themeBgInput, setThemeBgInput] = useState(SUGGESTED_THEME_BACKGROUND);
  const [bioEdit, setBioEdit] = useState("");
  /** Сьогоднішній день уже зараховано до серії (вогник яскравий) чи ще ні (сірий). */
  const [streakCountedToday, setStreakCountedToday] = useState(false);

  useEffect(() => {
    setPushPermission(getPushPermissionState());
  }, []);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  useEffect(() => {
    if (!user) {
      return;
    }
    setDayStreak(getAppStreak());
    setStreakCountedToday(hasVisitedToday());
  }, [user]);

  useEffect(() => {
    if (!user) {
      return;
    }
    const sync = () => {
      setDayStreak(getAppStreak());
      setStreakCountedToday(hasVisitedToday());
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        sync();
      }
    };
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [user]);

  const pushStatusQuery = useQuery({
    queryKey: pushStatusQueryKey(user?.id),
    queryFn: fetchPushStatusForQuery,
    enabled: Boolean(user?.id),
    staleTime: 45_000,
  });

  const isPushConfigured = Boolean(pushStatusQuery.data?.enabled);
  const hasPushSubscription = Boolean(pushStatusQuery.data?.hasSubscription);

  useEffect(() => {
    if (!user) {
      return;
    }
    setNickEdit(user.nickname ?? user.username);
    setHandleEdit(user.username);
    setThemeBgInput(user.themeBackgroundHex || SUGGESTED_THEME_BACKGROUND);
    setBioEdit(user.bio?.trim() ? user.bio : "");
  }, [user]);

  useEffect(() => {
    if (!isNotificationsOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsNotificationsOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isNotificationsOpen]);

  useEffect(() => {
    if (!isSettingsOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (settingsRef.current && !settingsRef.current.contains(target)) {
        setIsSettingsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSettingsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isSettingsOpen]);

  const refreshPushState = useCallback(async () => {
    const permission = getPushPermissionState();
    setPushPermission(permission);

    if (!user?.id || !isPushSupportedInBrowser()) {
      setPushSyncErrorMessage(null);
      return;
    }

    const pushStatus = await queryClient.fetchQuery({
      queryKey: pushStatusQueryKey(user.id),
      queryFn: fetchPushStatusForQuery,
      staleTime: 45_000,
    });
    if (
      pushStatus?.hasSubscription ||
      !pushStatus?.enabled ||
      permission !== "granted"
    ) {
      setPushSyncErrorMessage(null);
    }
  }, [queryClient, user?.id]);

  useEffect(() => {
    if (!isSettingsOpen) {
      return;
    }

    void refreshPushState();
  }, [isSettingsOpen, refreshPushState]);

  const formattedDate = useMemo(() => {
    if (!user?.createdAt) {
      return "";
    }
    const date = new Date(user.createdAt);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleDateString(dateLangTag, {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    });
  }, [user?.createdAt, dateLangTag]);
  const initials = getInitials(user?.nickname ?? user?.username);
  const avatarPhotoSrc = useMemo(() => {
    if (avatarPreviewUrl) {
      return avatarPreviewUrl;
    }
    const base = resolvePublicAvatarUrl(user?.avatarUrl);
    if (!base) {
      return undefined;
    }
    if (avatarCacheBust) {
      return `${base}${base.includes("?") ? "&" : "?"}v=${avatarCacheBust}`;
    }
    return base;
  }, [avatarPreviewUrl, user?.avatarUrl, avatarCacheBust]);

  const API_URL = getHttpApiBase();

  const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

  const handleAvatarFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !API_URL) return;

    if (!file.type.startsWith("image/")) {
      window.alert(t("alertImageOnly"));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      window.alert(t("alertImageTooBig"));
      return;
    }

    setAvatarPreviewUrl((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
      }
      return URL.createObjectURL(file);
    });

    setIsAvatarUploading(true);
    try {
      const token = getAuthToken();
      if (!token) return;

      const formData = new FormData();
      formData.append("avatar", file);

      const response = await apiFetch(`${API_URL}/users/me/avatar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!response.ok) {
        // Причину не прячем: 413 - файл больше лимита сервера, 503 - хранилище фото не настроено на сервере (Cloudinary).
        const detail = await response.text().catch(() => "");
        console.warn("avatar upload failed", response.status, detail.slice(0, 300));
        window.alert(
          t(
            response.status === 413
              ? "alertImageTooBig"
              : response.status === 503
                ? "alertAvatarUploadUnavailable"
                : "alertAvatarUploadFail",
          ),
        );
        return;
      }

      await refreshSession();
      setAvatarCacheBust(Date.now());
      setAvatarPreviewUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return null;
      });
    } finally {
      setIsAvatarUploading(false);
    }
  };

  const closeProfileEdit = () => {
    setShowProfileEdit(false);
  };

  type SaveProfileVars = {
    body: Record<string, string>;
    optimisticPatch: Partial<AuthUser>;
  };

  const saveProfileMutation = useMutation({
    mutationFn: async ({ body }: SaveProfileVars) => {
      const token = getAuthToken();
      if (!token || !API_URL) {
        throw new Error(t("noAuth"));
      }
      const res = await apiFetch(`${API_URL}/users/me`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(getApiErrorMessage(errData, t("saveFailed")));
      }
      return (await res.json()) as AuthUser;
    },
    onMutate: async (variables: SaveProfileVars) => {
      if (!user) {
        return { previousUser: null as AuthUser | null };
      }
      await queryClient.cancelQueries({
        queryKey: currentUserQueryKey(user.id),
      });
      const previousUser = { ...user };
      patchUser(variables.optimisticPatch);
      return { previousUser };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previousUser) {
        replaceUser(ctx.previousUser);
      }
      window.alert(err instanceof Error ? err.message : t("saveFailed"));
    },
    onSuccess: (serverUser) => {
      replaceUser(serverUser);
      closeProfileEdit();
    },
  });

  const resetAppearanceMutation = useMutation({
    mutationFn: async () => {
      const token = getAuthToken();
      if (!token || !API_URL) {
        throw new Error(t("noAuth"));
      }
      const res = await apiFetch(`${API_URL}/users/me`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          themeForegroundHex: "",
          themeBackgroundHex: "",
          themeFontKey: "",
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          getApiErrorMessage(errData, t("resetAppearanceFailed")),
        );
      }
      return (await res.json()) as AuthUser;
    },
    onMutate: async () => {
      if (!user) {
        return { previousUser: null as AuthUser | null };
      }
      await queryClient.cancelQueries({
        queryKey: currentUserQueryKey(user.id),
      });
      const previousUser = { ...user };
      patchUser({
        themeForegroundHex: null,
        themeBackgroundHex: null,
        themeFontKey: null,
      });
      setThemeBgInput(SUGGESTED_THEME_BACKGROUND);
      return { previousUser };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previousUser) {
        replaceUser(ctx.previousUser);
        setThemeBgInput(
          ctx.previousUser.themeBackgroundHex || SUGGESTED_THEME_BACKGROUND,
        );
      }
      window.alert(
        err instanceof Error ? err.message : t("resetAppearanceFailed"),
      );
    },
    onSuccess: (serverUser) => {
      replaceUser(serverUser);
      setThemeBgInput(SUGGESTED_THEME_BACKGROUND);
    },
  });

  const profileSaving = saveProfileMutation.isPending;
  const appearanceSaving = resetAppearanceMutation.isPending;

  const { data: myAvatarLikes } = useQuery({
    queryKey: avatarLikesMeQueryKey,
    queryFn: fetchMyAvatarLikesReceived,
    enabled: Boolean(user) && hydrated && Boolean(getAuthToken()),
  });

  /** Строка «Редактировать профиль» в «Настройках»: открывает форму над блоком и прокручивает к ней. */
  const openProfileEditFromSettings = () => {
    setShowProfileEdit(true);
    window.requestAnimationFrame(() => {
      document.getElementById("profile-edit")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  /** «Звонки» и «Звук звонка»: сразу применяем локально, на сервер уходит PATCH; при ошибке откатываем. */
  const toggleCallPref = useCallback(
    async (key: "callsEnabled" | "callRingtone") => {
      const prev = user?.[key] !== false;
      patchUser({ [key]: !prev });
      try {
        await patchMyProfile({ [key]: !prev }, t("callsSaveFailed"));
      } catch {
        patchUser({ [key]: prev });
      }
    },
    [patchUser, t, user],
  );

  const toggleSettingsMenu = () => setIsSettingsOpen((prev) => !prev);

  const closeSettingsMenu = () => setIsSettingsOpen(false);

  const pushHint = useMemo(() => {
    if (!hydrated) {
      return "\u2014";
    }

    if (!isPushSupportedInBrowser()) {
      return t("pushUnavailable");
    }

    if (pushPermission === "default") {
      return t("pushNeedPermission");
    }

    if (pushPermission === "denied") {
      return t("pushBlocked");
    }

    if (pushSyncErrorMessage) {
      return pushSyncErrorMessage;
    }

    if (!isPushConfigured) {
      return t("pushServerUnset");
    }

    return hasPushSubscription ? t("pushActive") : t("pushNotConnected");
  }, [
    hydrated,
    hasPushSubscription,
    isPushConfigured,
    pushPermission,
    pushSyncErrorMessage,
    t,
  ]);

  const openNotificationsFromMenu = useCallback(() => {
    setIsSettingsOpen(false);
    setIsNotificationsOpen(true);
    void refreshPushState();
  }, [refreshPushState]);

  /** Локальні кеші стираємо без виходу з акаунта; перезавантаження підтягує свіжі дані з сервера. */
  const handleClearCacheFromMenu = async () => {
    if (isClearingCache) return;
    setIsClearingCache(true);
    queryClient.clear();
    await clearUserCaches();
    window.location.reload();
  };

  const handleLogoutFromMenu = () => {
    setIsSettingsOpen(false);
    logout();
  };

  const handleSaveProfile = () => {
    if (!API_URL || !user) {
      return;
    }

    const token = getAuthToken();
    if (!token) {
      return;
    }

    const nextNick = nickEdit.trim();
    const nextHandle = handleEdit.trim().toLowerCase();

    if (!nextNick) {
      window.alert(t("alertNickEmpty"));
      return;
    }

    if (!USERNAME_REGEX.test(nextHandle)) {
      window.alert(t("alertUsernameRules"));
      return;
    }

    const nextBio = bioEdit.trim();
    if (nextBio.length > 500) {
      window.alert(t("bioTooLong"));
      return;
    }

    const hexFg = effectiveThemeForegroundHex(user);
    const hexBg = themeBgInput.trim().toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(hexBg)) {
      window.alert(t("alertBgInvalid"));
      return;
    }

    const body: {
      nickname?: string;
      username?: string;
      themeForegroundHex: string;
      themeBackgroundHex: string;
      bio?: string;
    } = {
      themeForegroundHex: hexFg,
      themeBackgroundHex: hexBg,
    };
    if (nextNick !== (user.nickname ?? user.username)) {
      body.nickname = nextNick;
    }
    if (nextHandle !== user.username) {
      body.username = nextHandle;
    }

    const userBg = (user.themeBackgroundHex ?? "").toLowerCase();
    const effBg = userBg || SUGGESTED_THEME_BACKGROUND.toLowerCase();
    const sameTheme = hexBg === effBg;
    const sameNick = nextNick === (user.nickname ?? user.username);
    const sameHandle = nextHandle === user.username;
    const existingBio = (user.bio ?? "").trim();
    const sameBio = nextBio === existingBio;
    if (sameNick && sameHandle && sameTheme && sameBio) {
      return;
    }

    if (!sameBio) {
      body.bio = nextBio;
    }

    const optimisticPatch: Partial<AuthUser> = {
      themeForegroundHex: hexFg,
      themeBackgroundHex: hexBg,
    };
    if (!sameNick) {
      optimisticPatch.nickname = nextNick;
    }
    if (!sameHandle) {
      optimisticPatch.username = nextHandle;
    }
    if (!sameBio) {
      optimisticPatch.bio = nextBio || null;
    }

    saveProfileMutation.mutate({
      body: body as Record<string, string>,
      optimisticPatch,
    });
  };

  const handleResetAppearance = () => {
    if (!API_URL || !user) {
      return;
    }
    if (!getAuthToken()) {
      return;
    }
    resetAppearanceMutation.mutate();
  };

  return (
    <section className={styles.profile}>
      <div className={styles.header}>
        <div className={styles.profileHeaderBar}>
          <Image
            src="/christ-app-sheep-outline.svg"
            alt=""
            width={44}
            height={44}
            className={styles.sheepLogo}
            aria-hidden
          />
          <h1>{t("title")}</h1>
          <div className={styles.headerActions}>
            <LanguageSwitcher variant="inline" />
            <div className={styles.settingsColumn} ref={settingsRef}>
              <button
                className={`${styles.settingsBtn} ${isSettingsOpen ? styles.settingsBtnActive : ""}`}
                id="settings"
                aria-label={t("settingsAria")}
                aria-haspopup="menu"
                aria-expanded={isSettingsOpen}
                aria-controls="settings-menu"
                onClick={toggleSettingsMenu}
                type="button"
              >
                <Image
                  className={styles.settingsIcon}
                  src={"/icon-settings.svg"}
                  alt={t("settingsAlt")}
                  width={24}
                  height={24}
                />
              </button>

              <div
                className={`${styles.settingsMenu} ${isSettingsOpen ? styles.show : ""}`}
                id="settings-menu"
                role="menu"
              >
                <p className={styles.menuTitle}>{t("menuQuick")}</p>

                <button
                  type="button"
                  className={styles.menuItem}
                  role="menuitem"
                  onClick={openNotificationsFromMenu}
                >
                  <span>{t("menuNotifications")}</span>
                  <span className={styles.menuHint}>{pushHint}</span>
                </button>

                <button
                  type="button"
                  className={styles.menuItem}
                  role="menuitemcheckbox"
                  aria-checked={user?.callsEnabled !== false}
                  onClick={() => void toggleCallPref("callsEnabled")}
                >
                  <span>{t("menuCalls")}</span>
                  <span className={styles.menuHint}>
                    {user?.callsEnabled !== false ? t("menuCallsOn") : t("menuCallsOff")}
                  </span>
                </button>

                <button
                  type="button"
                  className={styles.menuItem}
                  role="menuitemcheckbox"
                  aria-checked={user?.callRingtone !== false}
                  disabled={user?.callsEnabled === false}
                  onClick={() => void toggleCallPref("callRingtone")}
                >
                  <span>{t("menuCallRingtone")}</span>
                  <span className={styles.menuHint}>
                    {user?.callRingtone !== false ? t("menuCallRingtoneOn") : t("menuCallRingtoneOff")}
                  </span>
                </button>

                <button
                  type="button"
                  className={styles.menuItem}
                  role="menuitem"
                  disabled={isClearingCache}
                  onClick={() => void handleClearCacheFromMenu()}
                >
                  <span>
                    {isClearingCache ? t("menuClearCacheBusy") : t("menuClearCache")}
                  </span>
                  <span className={styles.menuHint}>{t("menuClearCacheHint")}</span>
                </button>

                <button
                  type="button"
                  className={`${styles.menuItem} ${styles.menuItemDanger}`}
                  role="menuitem"
                  onClick={handleLogoutFromMenu}
                >
                  <span>{t("menuLogout")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.userInfo}>
        <input
          ref={avatarFileRef}
          type="file"
          accept="image/*"
          className={styles.avatarFileInput}
          aria-hidden
          tabIndex={-1}
          onChange={(event) => void handleAvatarFile(event)}
        />
        <button
          type="button"
          className={styles.avatarButton}
          onClick={() => avatarFileRef.current?.click()}
          disabled={isAvatarUploading}
          aria-label={avatarPhotoSrc ? t("avatarChange") : t("avatarUpload")}
        >
          <AvatarWithFallback
            src={avatarPhotoSrc ?? undefined}
            initials={initials}
            colorSeed={user?.id ?? "profile"}
            width={128}
            height={128}
            imageClassName={styles.avatarImage}
            fallbackClassName={styles.avatarInitials}
            fallbackTag="span"
            fallbackTint="always"
          />
        </button>
        <div className={styles.info}>
          <span className={styles.username}>
            {user?.nickname ?? user?.username}
          </span>
          <span className={styles.userHandle}>@{user?.username}</span>
          {user?.bio?.trim() ? (
            <p className={styles.userBio}>{user.bio.trim()}</p>
          ) : null}
          <div className={styles.metaRow}>
            <span>{t("memberSince", { date: formattedDate })}</span>
            <span className={styles.avatarLikesLine}>
              {t("avatarLikesReceived", {
                count: myAvatarLikes?.receivedCount ?? 0,
              })}
            </span>
          </div>
        </div>
        <StreakBadge
          className={styles.streakCorner}
          streak={hydrated ? dayStreak : 0}
          countedToday={hydrated && streakCountedToday}
        />
      </div>

      {showProfileEdit ? (
        <div className={styles.profileEdit} id="profile-edit">
          <label className={styles.profileLabel}>
            {t("nick")}
            <input
              className={styles.profileInput}
              value={nickEdit}
              onChange={(event) => setNickEdit(event.target.value)}
              autoComplete="nickname"
              maxLength={40}
            />
          </label>
          <label className={styles.profileLabel}>
            {t("username")}
            <input
              className={styles.profileInput}
              value={handleEdit}
              onChange={(event) => setHandleEdit(event.target.value)}
              autoComplete="username"
              spellCheck={false}
              maxLength={20}
            />
          </label>

          <label className={styles.profileLabel}>
            {t("bio")}
            <textarea
              className={styles.profileTextarea}
              value={bioEdit}
              onChange={(event) => setBioEdit(event.target.value)}
              maxLength={500}
              rows={4}
              placeholder={t("bioPlaceholder")}
              spellCheck={true}
            />
            <span className={styles.bioHint}>{t("bioHint")}</span>
          </label>

          <label className={`${styles.profileLabel} ${styles.bgColorField}`}>
            {t("bgColor")}
            <span className={styles.colorRow}>
              <input
                className={styles.colorInput}
                type="color"
                value={
                  themeBgInput.startsWith("#") && themeBgInput.length === 7
                    ? themeBgInput
                    : SUGGESTED_THEME_BACKGROUND
                }
                onChange={(event) => setThemeBgInput(event.target.value)}
                aria-label={t("bgColorAria")}
              />
              <input
                className={styles.profileInput}
                value={themeBgInput}
                onChange={(event) => setThemeBgInput(event.target.value)}
                spellCheck={false}
                maxLength={7}
                placeholder={SUGGESTED_THEME_BACKGROUND}
              />
            </span>
          </label>

          <div className={styles.profileEditActions}>
            <button
              type="button"
              className={styles.profileCancel}
              onClick={closeProfileEdit}
              disabled={profileSaving}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              className={styles.profileSave}
              onClick={handleSaveProfile}
              disabled={profileSaving || appearanceSaving}
            >
              {profileSaving ? t("saving") : t("save")}
            </button>
            <button
              type="button"
              className={styles.profileCancel}
              onClick={() => void handleResetAppearance()}
              disabled={profileSaving || appearanceSaving}
            >
              {appearanceSaving ? t("resetting") : t("resetAppearance")}
            </button>
          </div>
        </div>
      ) : null}

      {/* «Налаштування»: строки всегда видны (без аккордеонов). «Вигляд повідомлень» при BUBBLE_STYLES_ACCESS = "admin" (тестовый режим) - только админу;
          «Фон чату» и «Шрифт» - всем. Каждая строка открывает свой экран с кнопкой «Назад». */}
      <section className={styles.settingsSection} aria-label={tBubbles("settingsTitle")}>
        <button
          type="button"
          className={styles.settingsToggle}
          onClick={toggleSettingsCollapsed}
          aria-expanded={!settingsCollapsed}
        >
          <span className={styles.settingsSectionTitle}>{tBubbles("settingsTitle")}</span>
          <svg className={`${styles.settingsChevron} ${settingsCollapsed ? styles.settingsChevronCollapsed : ""}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {settingsCollapsed ? null : (
          <>
        <ProfileEditRow onOpen={openProfileEditFromSettings} />
        {canUseBubbleStyles(user?.username) ? <BubbleStyleRow onOpen={() => setBubbleSettingsOpen(true)} /> : null}
        <SnowRow />
        <DesignBackgroundRow onOpen={() => setDesignBgOpen(true)} />
        <ChatLayoutRow onOpen={() => setChatLayoutOpen(true)} />
        <ChatBackgroundRow onOpen={() => setBgSettingsOpen(true)} />
        <FontRow onOpen={() => setFontSettingsOpen(true)} />
        <GoogleSettingsRow />
        <AnalyticsSettingsRow />
          </>
        )}
      </section>
      <section className={styles.settingsSection} aria-label={t("supportTitle")}>
        <h2 className={styles.settingsSectionTitle}>{t("supportTitle")}</h2>
        <a className={styles.supportLink} href="https://t.me/EEddy25" target="_blank" rel="noopener noreferrer">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M21.9 4.3 18.7 19.4c-.2 1-.8 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.8 8.8-8c.4-.3-.1-.5-.6-.2L6.6 13.2 2 11.8c-1-.3-1-1 .2-1.5L20.2 3.4c.9-.3 1.6.2 1.7.9Z" />
          </svg>
          <span className={styles.supportText}>
            <span>{t("supportText")}</span>
            <span className={styles.supportHandle}>@EEddy25</span>
          </span>
        </a>
      </section>
      {bubbleSettingsOpen ? <BubbleStyleSettings onClose={() => setBubbleSettingsOpen(false)} /> : null}
      {chatLayoutOpen ? <ChatLayoutSettings onClose={() => setChatLayoutOpen(false)} /> : null}
      {designBgOpen ? <DesignBackgroundSettings onClose={() => setDesignBgOpen(false)} username={user?.username} /> : null}
      {bgSettingsOpen ? <ChatBackgroundSettings scope={{ kind: "default" }} onClose={() => setBgSettingsOpen(false)} /> : null}
      {fontSettingsOpen ? <FontSettings onClose={() => setFontSettingsOpen(false)} /> : null}

      {isNotificationsOpen ? (
        <div className={styles.notificationsPanel}>
          <div className={styles.notificationsPanelHeader}>
            <h2 className={styles.notificationsTitle}>
              {t("notificationsTitle")}
            </h2>
            <button
              type="button"
              className={styles.notificationsClose}
              onClick={() => setIsNotificationsOpen(false)}
              aria-label={t("notificationsCloseAria")}
            >
              ×
            </button>
          </div>
          <PushNotificationCenter />
        </div>
      ) : null}

      <IconCredits className={styles.iconCredits} />

      {/* Непомітний рядок версії білда — щоб на телефоні бачити, яка збірка відкрита в PWA. */}
      <p className={styles.buildInfo}>
        {t("buildInfo", { date: BUILD_DATE })}
      </p>
    </section>
  );
}
