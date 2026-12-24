"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/Logo";
import { ProfilePreview } from "@/components/dashboard/ProfilePreview";
import { cleanSocialUrl } from "@/lib/block-metadata";
import { mailtoHref, telHref } from "@/lib/contact";
import { MAIN_NETWORKS, PAGE_PURPOSES, asksContact, socialUrl, type PagePurpose } from "@/lib/guided-start";
import { SOCIAL_NETWORKS } from "@/lib/socials";
import { PREMIUM_THEME_IDS, THEMES, getTheme, type ThemeId } from "@/lib/themes";
import { finishStartAction, skipStartAction } from "../actions";

interface Answers {
  step: number;
  purpose: PagePurpose | null;
  /** Ticked networks, in the order they will have on the page. */
  networks: string[];
  handles: Record<string, string>;
  website: string;
  phone: string;
  email: string;
  displayName: string;
  tagline: string;
  theme: string;
}

interface Props {
  username: string;
  appUrl: string;
  initial: Pick<Answers, "purpose" | "displayName" | "tagline" | "theme"> & { avatarUrl: string };
}

const FREE_THEMES = Object.values(THEMES).filter((t) => !PREMIUM_THEME_IDS.has(t.id));

// 16 px text: below that, iPhones zoom in when a field gets the focus.
const inputCls =
  "block w-full min-h-12 rounded-lg border bg-white dark:bg-gray-900 px-3 text-base text-gray-900 dark:text-gray-100 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-300";
const focusCls = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-gray-200";
const primaryCls = `min-h-12 rounded-lg bg-gray-900 dark:bg-white px-6 font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-200 disabled:opacity-60 transition-colors ${focusCls}`;

function Field({ id, label, hint, error, ...input }: { id: string; label: string; hint?: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium text-gray-900 dark:text-gray-100">{label}</label>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${inputCls} ${error ? "border-red-600 dark:border-red-400" : "border-gray-300 dark:border-gray-700"}`}
        {...input}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700 dark:text-red-400">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-gray-600 dark:text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function GuidedStart({ username, appUrl, initial }: Props) {
  const t = useTranslations("start");
  const tContact = useTranslations("contact");
  const [a, setA] = useState<Answers>({
    step: 1,
    purpose: initial.purpose,
    networks: [],
    handles: {},
    website: "",
    phone: "",
    email: "",
    displayName: initial.displayName,
    tagline: initial.tagline,
    theme: FREE_THEMES.some((th) => th.id === initial.theme) ? initial.theme : "default",
  });
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const restored = useRef(false);
  const draftKey = `start:${username}`;

  const set = (patch: Partial<Answers>) => setA((prev) => ({ ...prev, ...patch }));

  // Phones often reload the tab after a trip to Instagram to copy a username:
  // the answers wait in this tab until the page is created.
  useEffect(() => {
    if (!restored.current) {
      restored.current = true;
      try {
        const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "null") as Answers | null;
        // Read after the first render, so the server and the browser agree on it.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (draft) { setA((prev) => ({ ...prev, ...draft })); return; }
      } catch { /* storage blocked: the form works without it */ }
    }
    try { sessionStorage.setItem(draftKey, JSON.stringify(a)); } catch { /* same */ }
  }, [a, draftKey]);

  function goTo(step: number, patch: Partial<Answers> = {}) {
    set({ ...patch, step });
    setErrors({});
    window.scrollTo(0, 0);
    // Screen readers announce the new question.
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  const main = MAIN_NETWORKS[a.purpose ?? "personal"];
  const shown = SOCIAL_NETWORKS
    .filter((n) => showAll || main.includes(n.id) || a.networks.includes(n.id))
    .sort((x, y) => rank(x.id) - rank(y.id));
  function rank(id: string) {
    const i = main.indexOf(id);
    return i === -1 ? main.length : i;
  }
  const withContact = asksContact(a.purpose);
  // A ticked network left empty is ignored rather than refused.
  const filledNetworks = a.networks.filter((id) => a.handles[id]?.trim());

  function checkLinks() {
    const found: Record<string, string> = {};
    for (const id of filledNetworks) {
      if (!socialUrl(id, a.handles[id])) found[id] = t(id === "whatsapp" ? "links.errorWhatsapp" : id === "mastodon" ? "links.errorMastodon" : "links.errorNetwork");
    }
    if (a.website.trim() && !cleanSocialUrl(a.website)) found.website = t("links.errorWebsite");
    if (withContact && a.phone.trim() && !telHref(a.phone)) found.phone = t("links.errorPhone");
    if (withContact && a.email.trim() && !mailtoHref(a.email)) found.email = t("links.errorEmail");
    const first = Object.keys(found)[0];
    if (!first) return goTo(3);
    setErrors(found);
    document.getElementById(`start-${first}`)?.focus();
  }

  async function uploadPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setPhotoError(false);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload/avatar", { method: "POST", body });
      if (!res.ok) throw new Error();
      setAvatarUrl(((await res.json()) as { url: string }).url);
    } catch {
      setPhotoError(true);
    } finally {
      setUploading(false);
    }
  }

  function finish() {
    if (!a.purpose) return goTo(1);
    const purpose = a.purpose;
    setFailed(false);
    startSaving(async () => {
      try {
        // Redirects to the last screen when it works.
        const res = await finishStartAction({
          purpose,
          socials: filledNetworks.map((id) => ({ id, value: a.handles[id] })),
          website: a.website,
          phone: withContact ? a.phone : "",
          email: withContact ? a.email : "",
          displayName: a.displayName,
          tagline: a.tagline,
          theme: a.theme,
        });
        if (res?.error) setFailed(true);
      } catch (e) {
        if (e instanceof Error && "digest" in e && String(e.digest).startsWith("NEXT_REDIRECT")) throw e;
        setFailed(true);
      }
    });
  }

  const previewLinks = [
    ...(a.website.trim() && cleanSocialUrl(a.website) ? [{ id: "website", type: "link", title: t("links.website"), url: cleanSocialUrl(a.website) }] : []),
    ...filledNetworks.map((id) => ({ id, type: "link", title: SOCIAL_NETWORKS.find((n) => n.id === id)!.name, url: socialUrl(id, a.handles[id]) })),
    ...(withContact && (a.phone.trim() || a.email.trim())
      ? [{ id: "contact", type: "contact", title: tContact("defaultTitle"), metadata: { contact: { phone: a.phone, email: a.email }, quickActions: true } }]
      : []),
  ];

  const title = (key: "purpose" | "links" | "look") => (
    <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold text-gray-900 dark:text-gray-100 focus:outline-none">{t(`${key}.title`)}</h1>
  );
  const back = (
    <button type="button" onClick={() => goTo(a.step - 1)} disabled={saving} className={`min-h-12 rounded-lg px-4 font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors ${focusCls}`}>
      {t("back")}
    </button>
  );

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 px-4 py-6">
      <div className={`mx-auto space-y-8 ${a.step === 3 ? "max-w-xl lg:max-w-4xl" : "max-w-xl"}`}>
        <header className="flex items-center justify-between gap-4">
          <Logo size={28} textClassName="text-lg font-semibold text-gray-900 dark:text-gray-100" />
          <form action={skipStartAction}>
            <button type="submit" className={`min-h-11 rounded-lg px-2 text-sm text-gray-600 dark:text-gray-400 underline underline-offset-4 hover:text-gray-900 dark:hover:text-gray-100 ${focusCls}`}>
              {t("skip")}
            </button>
          </form>
        </header>

        <p className="!mb-2 text-sm text-gray-600 dark:text-gray-400">{t("step", { step: a.step })}</p>

        {a.step === 1 && (
          <section className="space-y-6">
            {title("purpose")}
            <div className="grid gap-3">
              {PAGE_PURPOSES.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={a.purpose === p}
                  onClick={() => goTo(2, { purpose: p })}
                  className={`min-h-16 rounded-xl border bg-white dark:bg-gray-900 px-4 py-3 text-left transition-colors hover:border-gray-900 dark:hover:border-gray-300 ${focusCls} ${
                    a.purpose === p ? "border-gray-900 dark:border-gray-300 ring-1 ring-gray-900 dark:ring-gray-300" : "border-gray-300 dark:border-gray-700"
                  }`}
                >
                  <span className="block font-medium text-gray-900 dark:text-gray-100">{t(`purpose.${p}.label`)}</span>
                  <span className="block text-sm text-gray-600 dark:text-gray-400">{t(`purpose.${p}.desc`)}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {a.step === 2 && (
          <form noValidate onSubmit={(e) => { e.preventDefault(); checkLinks(); }} className="space-y-6">
            <div>
              {title("links")}
              <p className="mt-2 text-gray-600 dark:text-gray-400">{t("links.hint")}</p>
            </div>

            <fieldset>
              <legend className="sr-only">{t("links.networks")}</legend>
              <div className="flex flex-wrap gap-2">
                {shown.map((n) => {
                  const on = a.networks.includes(n.id);
                  return (
                    <label
                      key={n.id}
                      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border pl-2 pr-4 text-gray-900 dark:text-gray-100 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gray-900 dark:has-focus-visible:outline-gray-200 ${
                        on ? "border-gray-900 dark:border-gray-200 bg-gray-200 dark:bg-gray-700" : "border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-gray-500"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() => set({ networks: on ? a.networks.filter((id) => id !== n.id) : [...a.networks, n.id] })}
                      />
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: n.color }} aria-hidden>
                        <svg width={14} height={14} viewBox="0 0 24 24" fill={n.lightIcon ? "#000" : "#fff"}><path d={n.icon} /></svg>
                      </span>
                      {n.name}
                      {on && (
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden><path d="M5 13l4 4L19 7" /></svg>
                      )}
                    </label>
                  );
                })}
                {!showAll && (
                  <button type="button" onClick={() => setShowAll(true)} className={`min-h-11 rounded-full px-3 text-gray-700 dark:text-gray-300 underline underline-offset-4 ${focusCls}`}>
                    {t("links.more")}
                  </button>
                )}
              </div>
            </fieldset>

            {a.networks.map((id) => {
              const n = SOCIAL_NETWORKS.find((s) => s.id === id)!;
              return (
                <Field
                  key={id}
                  id={`start-${id}`}
                  label={n.name}
                  placeholder={id === "whatsapp" ? "+33 6 12 34 56 78" : id === "mastodon" ? "@marie@mastodon.social" : id === "discord" ? "https://discord.gg/…" : t("links.handle")}
                  inputMode={id === "whatsapp" ? "tel" : undefined}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={a.handles[id] ?? ""}
                  onChange={(e) => set({ handles: { ...a.handles, [id]: e.target.value } })}
                  error={errors[id]}
                />
              );
            })}

            <Field
              id="start-website"
              label={t("links.website")}
              placeholder={t("links.websitePlaceholder")}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              value={a.website}
              onChange={(e) => set({ website: e.target.value })}
              error={errors.website}
            />

            {withContact && (
              <>
                <Field id="start-phone" label={t("links.phone")} hint={t("links.public")} type="tel" autoComplete="tel" value={a.phone} onChange={(e) => set({ phone: e.target.value })} error={errors.phone} />
                <Field id="start-email" label={t("links.email")} hint={t("links.public")} type="email" autoComplete="email" value={a.email} onChange={(e) => set({ email: e.target.value })} error={errors.email} />
              </>
            )}

            {/* The import needs the source of the Linktree page: only doable on a computer. */}
            <p className="hidden sm:block text-sm text-gray-600 dark:text-gray-400">
              {t("links.linktree")}{" "}
              <Link href="/dashboard/settings#linktree" className={`underline underline-offset-4 hover:text-gray-900 dark:hover:text-gray-100 ${focusCls}`}>{t("links.linktreeCta")}</Link>
            </p>

            <div className="flex items-center justify-between gap-3">
              {back}
              <button type="submit" className={primaryCls}>{t("next")}</button>
            </div>
          </form>
        )}

        {a.step === 3 && (
          <form onSubmit={(e) => { e.preventDefault(); finish(); }} className="lg:grid lg:grid-cols-[1fr_auto] lg:grid-rows-[auto_1fr] lg:gap-x-12">
            <div className="space-y-6">
              <div>
                {title("look")}
                <p className="mt-2 text-gray-600 dark:text-gray-400">{t("look.hint")}</p>
              </div>

              <div className="flex items-center gap-4">
                <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900" aria-hidden>
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <svg className="h-8 w-8 text-gray-400" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></svg>
                  )}
                </span>
                <div>
                  <label className="inline-flex min-h-12 cursor-pointer items-center rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 font-medium text-gray-900 dark:text-gray-100 hover:border-gray-500 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gray-900 dark:has-focus-visible:outline-gray-200">
                    {uploading ? t("look.uploading") : avatarUrl ? t("look.changePhoto") : t("look.addPhoto")}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => { void uploadPhoto(e.target.files?.[0]); e.target.value = ""; }}
                    />
                  </label>
                  {photoError && <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-400">{t("look.errorPhoto")}</p>}
                </div>
              </div>

              <Field id="start-name" label={t("look.name")} placeholder={t(`look.namePlaceholder.${a.purpose ?? "personal"}`)} maxLength={60} autoComplete="off" value={a.displayName} onChange={(e) => set({ displayName: e.target.value })} />
              <Field id="start-tagline" label={t("look.tagline")} placeholder={t(`look.taglinePlaceholder.${a.purpose ?? "personal"}`)} maxLength={100} autoComplete="off" value={a.tagline} onChange={(e) => set({ tagline: e.target.value })} />

              <fieldset>
                <legend className="mb-2 font-medium text-gray-900 dark:text-gray-100">{t("look.theme")}</legend>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {FREE_THEMES.map((th) => (
                    <label
                      key={th.id}
                      className={`cursor-pointer overflow-hidden rounded-lg ring-1 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gray-900 dark:has-focus-visible:outline-gray-200 ${
                        a.theme === th.id ? "ring-3 ring-gray-900 dark:ring-white" : "ring-gray-300 dark:ring-gray-700"
                      }`}
                    >
                      <input type="radio" name="theme" value={th.id} checked={a.theme === th.id} onChange={() => set({ theme: th.id })} className="sr-only" />
                      <span className={`flex h-14 items-center justify-center px-1 text-center text-xs font-medium ${th.bg} ${th.text}`}>{th.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            {/* On a phone the preview comes right under the colours, before the last button. */}
            <div className="mt-8 lg:mt-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start" role="img" aria-label={t("look.preview")}>
              <ProfilePreview
                phoneOnly
                username={username}
                displayName={a.displayName}
                tagline={a.tagline}
                bio=""
                avatarUrl={avatarUrl}
                avatarSize={128}
                theme={getTheme(a.theme as ThemeId)}
                links={previewLinks}
                appUrl={appUrl}
              />
            </div>

            <div className="mt-8 space-y-3 self-start">
              {failed && <p role="alert" className="text-red-700 dark:text-red-400">{t("look.error")}</p>}
              <div className="flex items-center justify-between gap-3">
                {back}
                <button type="submit" disabled={saving || uploading} className={primaryCls}>{saving ? t("look.saving") : t("look.finish")}</button>
              </div>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
