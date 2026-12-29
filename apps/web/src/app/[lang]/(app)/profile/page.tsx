"use client";

import IconCredits from "@/components/IconCredits/IconCredits";
import styles from "@/app/[lang]/(app)/profile/profile.module.scss";
import { useAuth, type AuthUser } from "@/hooks/useAuth";
import { getInitials } from "@/lib/utils";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import dynamic from "next/dynamic";
import GoogleSettingsRow from "@/components/GoogleSettings/GoogleSettingsRow";
import OnboardingSettingsRow from "@/components/Onboarding/OnboardingSettingsRow";
import CollapsibleGroup from "@/components/CollapsibleGroup/CollapsibleGroup";
import AnalyticsSettingsRow from "@/components/AnalyticsSettings/AnalyticsSettingsRow";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { APP_STREAK_CHANGED_EVENT, getAppStreak, hasVisitedToday } from "@/lib/appStreak";
import StreakBadge from "@/components/StreakBadge/StreakBadge";
import { getApiErrorMessage } from "@/lib/apiError";
import { USERNAME_REGEX } from "@/lib/formValidation";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import {
  SUGGESTED_THEME_BACKGROUND,
  SUGGESTED_THEME_FOREGROUND,
} from "@/lib/userAppearance";
import { isPushSupportedInBrowser } from "@/lib/push";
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
import { createPortal } from "react-dom";
import ProfileCollection from "@/components/ProfileCollection/ProfileCollection";
import FriendsSection from "@/components/Friends/FriendsSection";
import ProfileConcept from "@/components/ProfileConcept/ProfileConcept";
import { useTranslations } from "next-intl";
import { Bell, Pencil } from "lucide-react";
import AppUpdates from "@/components/AppUpdates/AppUpdates";
import CreatorBadge from "@/components/ProfileHero/CreatorBadge";
import CrownedAvatar from "@/components/ProfileHero/CrownedAvatar";
import ProfileEditSheet from "@/components/ProfileHero/ProfileEditSheet";
import BubbleStyleSettings, { BubbleStyleRow } from "@/components/BubbleStyleSettings/BubbleStyleSettings";
import { ProfileEditRow, SnowRow } from "@/components/ChatPrefs/ChatPrefsRows";
import { canUseBubbleStyles } from "@/lib/bubbleStyles";
import ChatLayoutSettings, { ChatLayoutRow } from "@/components/ChatPrefs/ChatLayoutSettings";
import DesignBackgroundSettings, { DesignBackgroundRow } from "@/components/ChatPrefs/DesignBackgroundSettings";
import PromoRedeemModal, { PromoRedeemRow } from "@/components/PromoRedeem/PromoRedeem";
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

const PushNotificationCenter = dynamic(() => import("@/components/PushNotificationCenter/PushNotificationCenter"), { ssr: false });
const ChatBackgroundSettings = dynamic(() => import("@/components/ChatPrefs/ChatBackgroundSettings"), { ssr: false });
const FontSettings = dynamic(() => import("@/components/ChatPrefs/FontSettings"), { ssr: false });
const OnboardingSettings = dynamic(() => import("@/components/Onboarding/OnboardingSettings"), { ssr: false });

const groupClassNames = { group: styles.settingsGroup, toggle: styles.groupToggle, body: styles.groupBody };

export default function ProfilePage() {
  const t = useTranslations("profile");
  const tBubbles = useTranslations("bubbleStyles");
  const tCollection = useTranslations("profileCollection");
  const hydrated = useHydrated();
  const queryClient = useQueryClient();
  const { user, logout, refreshSession, patchUser, replaceUser } = useAuth({
    redirectIfUnauthenticated: "/",
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [bubbleSettingsOpen, setBubbleSettingsOpen] = useState(false);
  const [bgSettingsOpen, setBgSettingsOpen] = useState(false);
  const [designBgOpen, setDesignBgOpen] = useState(false);
  const [chatLayoutOpen, setChatLayoutOpen] = useState(false);
  const [fontSettingsOpen, setFontSettingsOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [pushPermission, setPushPermission] =
    useState<PushPermissionState>("unsupported");
  const [pushSyncErrorMessage, setPushSyncErrorMessage] = useState<
    string | null
  >(null);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const [isAvatarUploading, setIsAvatarUploading] = useState(false);
  const [nickEdit, setNickEdit] = useState("");
  const [handleEdit, setHandleEdit] = useState("");
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [quickEdit, setQuickEdit] = useState(false);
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
    setDayStreak(getAppStreak(user.id));
    setStreakCountedToday(hasVisitedToday(user.id));
  }, [user]);

  useEffect(() => {
    if (!user) {
      return;
    }
    const sync = () => {
      setDayStreak(getAppStreak(user.id));
      setStreakCountedToday(hasVisitedToday(user.id));
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        sync();
      }
    };
    window.addEventListener("focus", sync);
    window.addEventListener(APP_STREAK_CHANGED_EVENT, sync);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener(APP_STREAK_CHANGED_EVENT, sync);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [user]);

  const subScreenOpenRef = useRef(false);
  subScreenOpenRef.current = bubbleSettingsOpen || chatLayoutOpen || designBgOpen || bgSettingsOpen || fontSettingsOpen || howOpen || promoOpen;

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
    /* Esc закрывает модалку настроек, но не вложенные экраны (у них свой слой и свой Esc). */
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !subScreenOpenRef.current) setIsSettingsOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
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
    setQuickEdit(false);
  };

  /** Карандаш в профиле: форма открывается с тем, что сейчас сохранено. */
  const openQuickEdit = () => {
    if (!user) return;
    setNickEdit(user.nickname ?? user.username);
    setHandleEdit(user.username);
    setBioEdit(user.bio?.trim() ? user.bio : "");
    setQuickEdit(true);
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

  /** Строка «Редактировать профиль» в «Настройках»: открывает форму над блоком и прокручивает к ней. */
  const openProfileEditFromSettings = () => {
    setShowProfileEdit(true);
    window.requestAnimationFrame(() => {
      document.getElementById("profile-edit")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const openSettingsModal = () => setIsSettingsOpen(true);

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
      setQuickEdit(false);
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
    <section className={`${styles.profile} ${styles.concept}`}>
      <div className={styles.header} data-weather-ignore>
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
            {user ? <FriendsSection /> : null}
            <button
              className={styles.settingsBtn}
              id="settings"
              data-onboard="profile-settings"
              aria-label={t("settingsAria")}
              aria-haspopup="dialog"
              aria-expanded={isSettingsOpen}
              onClick={openSettingsModal}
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
            <AppUpdates buttonClassName={`${styles.settingsBtn} ${styles.bell}`} icon={<Bell size={22} aria-hidden />} />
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
        <div className={styles.avatarColumn}>
          <CrownedAvatar vip={Boolean(user?.isVip)} label="VIP">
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
          </CrownedAvatar>
          <StreakBadge className={styles.streakUnder} streak={hydrated ? dayStreak : 0} countedToday={hydrated && streakCountedToday} />
        </div>
        <div className={styles.info}>
          <span className={styles.username}>{user?.nickname ?? user?.username}</span>
          <span className={styles.userHandle}>@{user?.username}</span>
          {user?.isCreator ? <CreatorBadge /> : null}
          {user?.bio?.trim() ? <p className={styles.userBio}>{user.bio.trim()}</p> : null}
        </div>
        <button type="button" className={styles.editBtn} onClick={openQuickEdit} aria-label={t("editProfile")} title={t("editProfile")}>
          <Pencil size={19} aria-hidden />
        </button>
      </div>

      <p className={styles.onlinePill}>
        <i aria-hidden />
        {t("online")}
      </p>

      {quickEdit ? (
        <ProfileEditSheet
          nick={nickEdit}
          handle={handleEdit}
          bio={bioEdit}
          saving={profileSaving}
          onNick={setNickEdit}
          onHandle={setHandleEdit}
          onBio={setBioEdit}
          onSave={handleSaveProfile}
          onClose={() => setQuickEdit(false)}
        />
      ) : null}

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

      {user ? <ProfileConcept userId={user.id} /> : null}

      <div id="concept-verses">{user ? <ProfileCollection userId={user.id} editable /> : null}</div>

      {isSettingsOpen && hydrated
        ? createPortal(
            <div className={styles.settingsModal} role="dialog" aria-modal="true" aria-label={tBubbles("settingsTitle")} data-prefs-app-bg>
              <header className={styles.settingsModalHead}>
                <button
                  type="button"
                  className={styles.settingsModalBack}
                  onClick={closeSettingsMenu}
                  aria-label={tCollection("settingsClose")}
                  autoFocus
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m15 6-6 6 6 6" />
                  </svg>
                </button>
                <h2 className={styles.settingsModalTitle}>{tBubbles("settingsTitle")}</h2>
              </header>
              <div className={styles.settingsModalBody}>
                <div className={styles.settingsModalInner}>
                  <CollapsibleGroup title={t("settingsMain")} storageKey="christapp:settingsMainCollapsed" classNames={groupClassNames}>
                    <ProfileEditRow
                      onOpen={() => {
                        closeSettingsMenu();
                        openProfileEditFromSettings();
                      }}
                    />
                    {canUseBubbleStyles() ? <BubbleStyleRow onOpen={() => setBubbleSettingsOpen(true)} /> : null}
                    <SnowRow />
                    <DesignBackgroundRow onOpen={() => setDesignBgOpen(true)} />
                    <ChatLayoutRow onOpen={() => setChatLayoutOpen(true)} />
                    <ChatBackgroundRow onOpen={() => setBgSettingsOpen(true)} />
                    <FontRow onOpen={() => setFontSettingsOpen(true)} />
                    <GoogleSettingsRow />
                    <AnalyticsSettingsRow />
                    <PromoRedeemRow onOpen={() => setPromoOpen(true)} />
                    <OnboardingSettingsRow onOpen={() => setHowOpen(true)} />
                  </CollapsibleGroup>

                  <CollapsibleGroup title={t("settingsOther")} storageKey="christapp:settingsOtherCollapsed" classNames={groupClassNames}>
                    <button type="button" className={styles.menuItem} onClick={openNotificationsFromMenu}>
                      <span>{t("menuNotifications")}</span>
                      <span className={styles.menuHint}>{pushHint}</span>
                    </button>
                    <button type="button" className={styles.menuItem} disabled={isClearingCache} onClick={() => void handleClearCacheFromMenu()}>
                      <span>{isClearingCache ? t("menuClearCacheBusy") : t("menuClearCache")}</span>
                      <span className={styles.menuHint}>{t("menuClearCacheHint")}</span>
                    </button>
                    <button type="button" className={`${styles.menuItem} ${styles.menuItemDanger}`} onClick={handleLogoutFromMenu}>
                      <span>{t("menuLogout")}</span>
                    </button>
                  </CollapsibleGroup>

                  <section className={styles.settingsGroup} aria-label={t("supportTitle")}>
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
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {bubbleSettingsOpen ? <BubbleStyleSettings onClose={() => setBubbleSettingsOpen(false)} /> : null}
      {chatLayoutOpen ? <ChatLayoutSettings onClose={() => setChatLayoutOpen(false)} /> : null}
      {designBgOpen ? <DesignBackgroundSettings onClose={() => setDesignBgOpen(false)} username={user?.username} /> : null}
      {bgSettingsOpen ? <ChatBackgroundSettings scope={{ kind: "default" }} onClose={() => setBgSettingsOpen(false)} /> : null}
      {fontSettingsOpen ? <FontSettings onClose={() => setFontSettingsOpen(false)} /> : null}
      {promoOpen ? <PromoRedeemModal onClose={() => setPromoOpen(false)} /> : null}
      {howOpen ? <OnboardingSettings onClose={() => setHowOpen(false)} closeSettings={closeSettingsMenu} /> : null}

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
