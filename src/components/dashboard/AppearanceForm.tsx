"use client";

import { BUTTON_SHAPES, BUTTON_SHADOWS, PAGE_FONTS, parsePageStyle, type PageFont, type PageStyle } from "@/lib/page-style";
import { PAGE_FONT_CLASS } from "@/lib/page-fonts";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { THEMES, getTheme, buildCustomThemeCSS, type ThemeId, PREMIUM_THEME_IDS } from "@/lib/themes";
import { ProfilePreview } from "./ProfilePreview";
import { AvatarCropper } from "./AvatarCropper";
import { cropFromUser, DEFAULT_AVATAR_CROP, type AvatarCrop } from "@/lib/avatar-crop";
import { useTranslations } from "next-intl";

interface Link {
  id: string;
  type: string;
  title: string;
  url?: string | null;
  showPreview?: boolean;
}

interface Props {
  user: {
    username: string;
    displayName: string | null;
    tagline: string | null;
    bio: string | null;
    avatarUrl: string | null;
    avatarSize: number;
    avatarZoom?: number;
    avatarPosX?: number;
    avatarPosY?: number;
    theme: string;
    customBgColor?: string | null;
    customBgImage?: string | null;
    customTextColor?: string | null;
    customButtonColor?: string | null;
    customButtonTextColor?: string | null;
    customCss?: string | null;
    showBranding?: boolean;
    buttonShape?: string;
    buttonShadow?: string;
    fontFamily?: string;
  };
  links: Link[];
  appUrl: string;
  bioMaxLength: number;
  isMultiTenant?: boolean;
  isPremium?: boolean;
}

function buildProfileUrl(appUrl: string, username: string, isMultiTenant: boolean) {
  if (isMultiTenant) {
    const { protocol, host } = new URL(appUrl);
    return `${protocol}//${username}.${host}`;
  }
  return `${appUrl}/${username}`;
}

export function AppearanceForm({ user, links, appUrl, bioMaxLength, isMultiTenant = false, isPremium = false }: Props) {
  const t = useTranslations("appearance");
  const router = useRouter();
  const [username, setUsername] = useState(user.username);
  const [displayName, setDisplayName] = useState(user.displayName ?? "");
  const [tagline, setTagline] = useState(user.tagline ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? "");
  const [avatarSize, setAvatarSize] = useState(user.avatarSize);
  const [avatarCrop, setAvatarCrop] = useState<AvatarCrop>(() => cropFromUser(user));
  const [theme, setTheme] = useState(user.theme);
  const [customBgColor, setCustomBgColor] = useState(user.customBgColor ?? "");
  const [customBgImage, setCustomBgImage] = useState(user.customBgImage ?? "");
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadBgError, setUploadBgError] = useState("");
  const [confirmRemoveBg, setConfirmRemoveBg] = useState(false);
  const [customTextColor, setCustomTextColor] = useState(user.customTextColor ?? "");
  const [customButtonColor, setCustomButtonColor] = useState(user.customButtonColor ?? "");
  const [customButtonTextColor, setCustomButtonTextColor] = useState(user.customButtonTextColor ?? "");
  const [customCss, setCustomCss] = useState(user.customCss ?? "");
  const [showBranding, setShowBranding] = useState(user.showBranding ?? false);
  const [pageStyle, setPageStyle] = useState<PageStyle>(() => parsePageStyle(user));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [confirmRemoveAvatar, setConfirmRemoveAvatar] = useState(false);

  const [avatarUrlInput, setAvatarUrlInput] = useState(
    user.avatarUrl?.startsWith("/api/file/") ? "" : (user.avatarUrl ?? "")
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    const usernameChanged = username !== user.username;
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username, displayName, tagline, bio, avatarUrl: avatarUrl || null, avatarSize,
        avatarZoom: avatarCrop.zoom, avatarPosX: avatarCrop.x, avatarPosY: avatarCrop.y,
        theme,
        ...(isPremium ? { showBranding, ...pageStyle } : {}),
        ...(theme === "custom" ? {
          customBgColor: customBgColor || null,
          customBgImage: customBgImage || null,
          customTextColor: customTextColor || null,
          customButtonColor: customButtonColor || null,
          customButtonTextColor: customButtonTextColor || null,
          customCss: customCss || null,
        } : {}),
      }),
    });

    setSaving(false);

    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : t("genericError"));
      return;
    }

    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    if (usernameChanged) router.refresh();
  }

  async function handleBgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadBgError("");
    if (file.size > 15 * 1024 * 1024) {
      setUploadBgError(t("theme.custom.bgImageTooLarge"));
      e.target.value = "";
      return;
    }
    setUploadingBg(true);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload/bg", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setUploadBgError(data.error ?? t("profile.uploadError"));
    } else {
      setCustomBgImage(data.url);
    }
    setUploadingBg(false);
    e.target.value = "";
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    if (file.size > 10 * 1024 * 1024) {
      setUploadError(t("profile.fileTooLarge"));
      e.target.value = "";
      return;
    }
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload/avatar", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setUploadError(data.error ?? t("profile.uploadError"));
    } else {
      setAvatarUrl(data.url);
      setAvatarUrlInput("");
      setAvatarCrop(DEFAULT_AVATAR_CROP);
    }
    setUploading(false);
    e.target.value = "";
  }

  const inputCls = "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";
  const cardCls = "bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4";

  return (
    <div className="flex gap-10 items-start">
      {/* ── Form ─────────────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="flex-1 min-w-0 space-y-6">
        {error && (
          <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-4 py-2">
            {error}
          </p>
        )}

        {/* Adresse publique */}
        <div className={cardCls}>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("publicAddress.title")}</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t("publicAddress.usernameLabel")}</label>
            <div className="flex items-center rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 focus-within:border-gray-900 dark:focus-within:border-gray-400 focus-within:ring-1 focus-within:ring-gray-900 dark:focus-within:ring-gray-400 overflow-hidden">
              {!isMultiTenant && (
                <span className="pl-3 pr-1 text-sm text-gray-400 dark:text-gray-600 whitespace-nowrap select-none">
                  {appUrl}/
                </span>
              )}
              <input
                type="text"
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                }
                minLength={3}
                maxLength={30}
                required
                className={`flex-1 py-2 text-sm bg-transparent outline-none text-gray-900 dark:text-gray-100 ${isMultiTenant ? "pl-3" : ""} pr-1`}
              />
              {isMultiTenant && (
                <span className="pr-3 pl-1 text-sm text-gray-400 dark:text-gray-600 whitespace-nowrap select-none">
                  .{new URL(appUrl).host}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-400 dark:text-gray-600">{t("publicAddress.usernameHint")}</p>
          </div>

          <a
            href={buildProfileUrl(appUrl, username, isMultiTenant)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
          >
            {buildProfileUrl(appUrl, username, isMultiTenant)} ↗
          </a>
        </div>

        {/* Profil */}
        <div className={cardCls}>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("profile.title")}</h2>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("profile.displayName")}
            <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} className={inputCls} />
          </label>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("profile.tagline")}
            <input type="text" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={100} placeholder={t("profile.taglinePlaceholder")} className={inputCls} />
          </label>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              {t("profile.bio")}
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={bioMaxLength}
                rows={8}
                className={inputCls + " resize-y font-mono"}
              />
            </label>
            <div className="mt-1 flex items-start justify-between gap-4">
              <p className="text-xs text-gray-400 dark:text-gray-600">{t("profile.bioHint")}</p>
              <span className={`text-xs tabular-nums shrink-0 ${bio.length > bioMaxLength * 0.9 ? "text-red-500" : "text-gray-400 dark:text-gray-600"}`}>
                {bio.length} / {bioMaxLength}
              </span>
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t("profile.avatar")}</p>

            <div className="flex items-center gap-2">
              <label className={`cursor-pointer shrink-0 rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${uploading ? "opacity-50 pointer-events-none" : ""}`}>
                {uploading ? t("profile.uploading") : avatarUrl ? t("profile.avatarEdit") : t("profile.chooseImage")}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                  className="sr-only"
                  onChange={handleAvatarUpload}
                  disabled={uploading}
                />
              </label>

              {avatarUrl && (
                confirmRemoveAvatar ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => { setAvatarUrl(""); setAvatarUrlInput(""); setConfirmRemoveAvatar(false); }}
                      className="text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 font-medium transition-colors"
                    >
                      {t("profile.avatarDeleteConfirm")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveAvatar(false)}
                      className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                    >
                      {t("profile.avatarDeleteCancel")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveAvatar(true)}
                    className="text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 transition-colors shrink-0"
                  >
                    {t("profile.avatarDelete")}
                  </button>
                )
              )}
            </div>

            {avatarUrl && <AvatarCropper src={avatarUrl} crop={avatarCrop} onChange={setAvatarCrop} />}

            {uploadError && <p className="mt-1 text-xs text-red-500">{uploadError}</p>}
            <p className="mt-1 text-xs text-gray-400 dark:text-gray-600">{t("profile.imageFormats")}</p>

            <div className="mt-3">
              <label className="block text-xs text-gray-500 dark:text-gray-500 mb-1">{t("profile.orEnterUrl")}</label>
              <input
                type="url"
                value={avatarUrlInput}
                onChange={(e) => { setAvatarUrlInput(e.target.value); setAvatarUrl(e.target.value); }}
                placeholder="https://…"
                className={inputCls}
              />
            </div>

            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-500 shrink-0">{t("profile.avatarSize")}</span>
              {avatarSize !== 128 && (
                <button
                  type="button"
                  onClick={() => setAvatarSize(128)}
                  className="text-xs text-gray-400 dark:text-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                >
                  ↺
                </button>
              )}
              <input
                type="range"
                min={40}
                max={256}
                step={4}
                value={avatarSize}
                onChange={(e) => setAvatarSize(Number(e.target.value))}
                className="w-20 accent-gray-900 dark:accent-gray-100"
              />
              <span className="text-xs tabular-nums text-gray-400 dark:text-gray-600 w-10">{avatarSize}px</span>
            </div>
          </div>
        </div>

        {/* Thème */}
        <div className={cardCls}>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("theme.title")}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {Object.values(THEMES).map((th) => {
              const isLocked = th.premium && !isPremium;
              const isSelected = theme === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => !isLocked && setTheme(th.id)}
                  title={isLocked ? t("theme.lockedTooltip") : undefined}
                  aria-pressed={isSelected}
                  aria-disabled={isLocked || undefined}
                  className={`relative rounded-xl text-left transition-all ${
                    isSelected
                      ? "ring-2 ring-offset-2 ring-gray-900 dark:ring-gray-100 dark:ring-offset-gray-900"
                      : isLocked
                        ? "ring-1 ring-black/5 dark:ring-white/10 cursor-not-allowed"
                        : "ring-1 ring-black/5 dark:ring-white/10 hover:ring-gray-400 dark:hover:ring-gray-500"
                  }`}
                >
                  <div className={`h-20 rounded-xl overflow-hidden p-3 flex flex-col justify-between ${th.bg} ${isLocked ? "opacity-50" : ""}`}>
                    <span className={`text-xs font-medium ${th.text}`}>{th.name}</span>
                    <div className="space-y-1.5">
                      <div className={`h-2 rounded-full ${th.card}`} />
                      <div className={`h-2 rounded-full w-2/3 ${th.card} opacity-60`} />
                    </div>
                  </div>
                  {isSelected && (
                    <span className="absolute top-2 right-2 flex items-center justify-center w-5 h-5 rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-[11px] leading-none" aria-hidden>
                      ✓
                    </span>
                  )}
                  {isLocked && (
                    <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-5 h-5 rounded-full bg-amber-400 text-amber-900 text-[10px] leading-none">
                      ★
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!isPremium && PREMIUM_THEME_IDS.size > 0 && (
            <p className="text-xs text-gray-400 dark:text-gray-600">
              <span className="inline-flex items-center gap-0.5 mr-1"><span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-amber-400 text-amber-900 text-[8px]">★</span></span>
              {t("theme.premiumNotice")}{" "}
              <a href="/premium" className="underline hover:text-amber-500 transition-colors">{t("theme.premiumCta")}</a>
            </p>
          )}
        </div>

        {/* Custom theme panel */}
        {theme === "custom" && isPremium && (
          <div className={cardCls}>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("theme.custom.sectionTitle")}</h2>

            <div className="grid grid-cols-2 gap-4">
              {(
                [
                  { label: t("theme.custom.bgColor"), value: customBgColor, set: setCustomBgColor, default: "#ffffff" },
                  { label: t("theme.custom.textColor"), value: customTextColor, set: setCustomTextColor, default: "#111111" },
                  { label: t("theme.custom.buttonColor"), value: customButtonColor, set: setCustomButtonColor, default: "#111111" },
                  { label: t("theme.custom.buttonTextColor"), value: customButtonTextColor, set: setCustomButtonTextColor, default: "#ffffff" },
                ] as { label: string; value: string; set: (v: string) => void; default: string }[]
              ).map(({ label, value, set, default: def }) => (
                <div key={label}>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={value || def}
                      onChange={(e) => set(e.target.value)}
                      className="h-9 w-12 cursor-pointer rounded border border-gray-300 dark:border-gray-700 bg-transparent p-0.5 shrink-0"
                    />
                    <input
                      type="text"
                      value={value}
                      onChange={(e) => set(e.target.value)}
                      placeholder={def}
                      maxLength={50}
                      className={inputCls + " font-mono text-xs"}
                    />
                    {value && (
                      <button type="button" onClick={() => set("")} className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 shrink-0 text-xs">✕</button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t("theme.custom.bgImage")}</label>
              <div className="flex items-center gap-2">
                <label className={`cursor-pointer shrink-0 rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${uploadingBg ? "opacity-50 pointer-events-none" : ""}`}>
                  {uploadingBg ? t("theme.custom.bgImageUploading") : customBgImage ? t("theme.custom.bgImageChange") : t("theme.custom.bgImageChoose")}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="sr-only"
                    onChange={handleBgUpload}
                    disabled={uploadingBg}
                  />
                </label>
                {customBgImage && (
                  confirmRemoveBg ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => { setCustomBgImage(""); setConfirmRemoveBg(false); }}
                        className="text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 font-medium transition-colors"
                      >
                        {t("theme.custom.bgImageRemoveConfirm")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveBg(false)}
                        className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                      >
                        {t("theme.custom.bgImageRemoveCancel")}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveBg(true)}
                      className="text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 transition-colors shrink-0"
                    >
                      {t("theme.custom.bgImageRemove")}
                    </button>
                  )
                )}
              </div>
              {uploadBgError && <p className="mt-1 text-xs text-red-500">{uploadBgError}</p>}
              <p className="mt-1 text-xs text-gray-400 dark:text-gray-600">{t("theme.custom.bgImageFormats")}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t("theme.custom.css")}</label>
              <textarea
                value={customCss}
                onChange={(e) => setCustomCss(e.target.value)}
                maxLength={10000}
                rows={6}
                placeholder={t("theme.custom.cssPlaceholder")}
                spellCheck={false}
                className={inputCls + " resize-y font-mono text-xs"}
              />
              <p className="mt-1 text-xs text-gray-400 dark:text-gray-600">{t("theme.custom.cssHint")}</p>
            </div>
          </div>
        )}

        {/* Buttons and font (Premium) */}
        <div className={cardCls}>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("style.title")}</h2>
          {(
            [
              { key: "buttonShape", label: t("style.shape"), options: BUTTON_SHAPES },
              { key: "buttonShadow", label: t("style.shadow"), options: BUTTON_SHADOWS },
              { key: "fontFamily", label: t("style.font"), options: PAGE_FONTS },
            ] as const
          ).map(({ key, label, options }) => (
            <fieldset key={key} className="space-y-1.5">
              <legend className="text-xs font-medium text-gray-600 dark:text-gray-400">{label}</legend>
              <div className="flex flex-wrap gap-2">
                {options.map((opt) => {
                  const selected = pageStyle[key] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={!isPremium}
                      aria-pressed={selected}
                      onClick={() => setPageStyle((s) => ({ ...s, [key]: opt }))}
                      className={`border px-3 py-1.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        key === "buttonShape" ? (opt === "pill" ? "rounded-full" : opt === "square" ? "rounded" : "rounded-lg") : "rounded-lg"
                      } ${key === "fontFamily" ? PAGE_FONT_CLASS[opt as PageFont] : ""} ${
                        key === "buttonShadow" && opt === "soft" ? "shadow-md" : key === "buttonShadow" && opt === "hard" ? "shadow-[3px_3px_0_0_rgba(0,0,0,0.85)]" : ""
                      } ${
                        selected ? "border-gray-900 dark:border-gray-100 text-gray-900 dark:text-gray-100" : "border-gray-200 dark:border-gray-700 text-gray-500"
                      }`}
                    >
                      {t(`style.${key}_${opt}`)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          {!isPremium && (
            <p className="text-xs text-gray-400 dark:text-gray-600">
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 mr-1 rounded-full bg-amber-400 text-amber-900 text-[8px]">★</span>
              {t("style.premiumNotice")}{" "}
              <a href="/premium" className="underline hover:text-amber-500 transition-colors">{t("theme.premiumCta")}</a>
            </p>
          )}
        </div>

        {/* "liens.app" footer: always on free pages, optional on Premium */}
        {isPremium && (
          <div className={cardCls}>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("branding.title")}</h2>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={showBranding}
                onChange={(e) => setShowBranding(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-gray-900 dark:accent-gray-100"
              />
              <span>
                <span className="block text-sm text-gray-800 dark:text-gray-200">{t("branding.label")}</span>
                <span className="block text-xs text-gray-400 dark:text-gray-600 mt-0.5">{t("branding.hint")}</span>
              </span>
            </label>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className={`rounded-lg px-6 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
            saved
              ? "bg-green-600 dark:bg-green-500 text-white cursor-default"
              : "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white"
          }`}
        >
          {saved ? t("saved") : saving ? t("saving") : t("save")}
        </button>
      </form>

      {/* ── Preview (desktop uniquement) ─────────────────────────────── */}
      <div className="hidden lg:block sticky top-8">
        <ProfilePreview
          username={username}
          displayName={displayName}
          tagline={tagline}
          bio={bio}
          avatarUrl={avatarUrl}
          avatarSize={avatarSize}
          avatarCrop={avatarCrop}
          theme={getTheme(theme as ThemeId)}
          links={links}
          appUrl={appUrl}
          isMultiTenant={isMultiTenant}
          customTheme={theme === "custom" ? { bgColor: customBgColor || null, bgImage: customBgImage || null, textColor: customTextColor || null, buttonColor: customButtonColor || null, buttonTextColor: customButtonTextColor || null, css: customCss || null } : undefined}
          pageStyle={isPremium ? pageStyle : undefined}
        />
      </div>
    </div>
  );
}
