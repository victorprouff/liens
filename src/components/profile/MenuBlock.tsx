import { useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";
import { parseMenuData, formatMenuPrice, MENU_ICON_PATH, MENU_PHOTO_ICON_PATH, MENU_TAG_EMOJI, type MenuItem, type MenuTag } from "@/lib/menu";

function MenuItemRow({ item, theme, tagLabel }: { item: MenuItem; theme: Theme; tagLabel: (tag: MenuTag) => string }) {
  return (
    <>
      <span className={`flex items-baseline gap-2 text-sm ${theme.text}`}>
        <span className="font-medium">
          {item.name}
          {item.tags.map((tag) => (
            <span key={tag} className="ml-1 text-xs" title={tagLabel(tag)} aria-label={tagLabel(tag)} role="img">
              {MENU_TAG_EMOJI[tag]}
            </span>
          ))}
          {item.photo && (
            <svg className={`ml-1.5 inline-block h-3.5 w-3.5 -translate-y-px ${theme.subtext}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
              <path d={MENU_PHOTO_ICON_PATH} />
            </svg>
          )}
        </span>
        {item.price && (
          <>
            <span className="flex-1 border-b border-dotted border-current opacity-25 translate-y-[-3px]" aria-hidden />
            <span className="font-semibold tabular-nums whitespace-nowrap">{formatMenuPrice(item.price)}</span>
          </>
        )}
      </span>
      {item.description && <span className={`mt-0.5 block text-xs leading-relaxed ${theme.subtext}`}>{item.description}</span>}
    </>
  );
}

/**
 * A line with a photo is a button that opens it in a native popover (no
 * JavaScript, so it works on the server-rendered page): tapping outside,
 * Escape or the close button dismisses it.
 */
function MenuItems({ items, theme, tagLabel, idPrefix, labels }: {
  items: MenuItem[];
  theme: Theme;
  tagLabel: (tag: MenuTag) => string;
  idPrefix: string;
  labels: { show: (name: string) => string; close: string };
}) {
  return (
    <ul className="space-y-3">
      {items.map((item, i) => {
        if (!item.photo) return <li key={i}><MenuItemRow item={item} theme={theme} tagLabel={tagLabel} /></li>;
        const pid = `${idPrefix}-${i}`;
        return (
          <li key={i}>
            <button type="button" popoverTarget={pid} className="block w-full cursor-zoom-in text-left" aria-label={labels.show(item.name)}>
              <MenuItemRow item={item} theme={theme} tagLabel={tagLabel} />
            </button>
            <div
              id={pid}
              popover="auto"
              className="m-auto w-[min(92vw,640px)] overflow-visible border-0 bg-transparent p-0 backdrop:bg-black/80"
            >
              <figure className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.photo} alt={item.name} loading="lazy" className="max-h-[80vh] w-full rounded-xl bg-black/20 object-contain" />
                <figcaption className="mt-2 text-center text-sm font-medium text-white">
                  {item.name}
                  {item.price && <span className="ml-2 opacity-80">{formatMenuPrice(item.price)}</span>}
                </figcaption>
                <button
                  type="button"
                  popoverTarget={pid}
                  popoverTargetAction="hide"
                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  aria-label={labels.close}
                >
                  ✕
                </button>
              </figure>
            </div>
          </li>
        );
      })}
    </ul>
  );
}


interface Props {
  /** Block id, makes the photo popover ids unique on the page. */
  id: string;
  title: string;
  metadata: unknown;
  theme: Theme;
}

/**
 * Menu / price list (Premium). No JavaScript: sections fold with <details>,
 * photos open in a native popover,
 * so it works on the server-rendered public page and in the dashboard preview.
 */
export function MenuBlock({ id, title, metadata, theme }: Props) {
  const t = useTranslations("menu");
  const { sections, note } = parseMenuData(metadata);
  if (sections.length === 0) return null;

  const single = sections.length === 1;
  const tagLabel = (tag: MenuTag) => t(`tag_${tag}`);
  const labels = { show: (name: string) => t("showPhoto", { name }), close: t("closePhoto") };

  const usedTags = [...new Set(sections.flatMap((s) => s.items.flatMap((i) => i.tags)))];

  return (
    <section className={`rounded-xl overflow-hidden ${theme.card}`} aria-label={title || t("defaultTitle")}>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <svg className={`w-5 h-5 shrink-0 ${theme.subtext}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
          <path d={MENU_ICON_PATH} />
        </svg>
        <h2 className={`text-sm font-semibold ${theme.text}`}>{title || t("defaultTitle")}</h2>
      </div>

      {single ? (
        <div className="border-t border-current/10 px-4 py-3">
          {sections[0].title && <h3 className={`mb-2 text-xs font-semibold uppercase tracking-wider ${theme.subtext}`}>{sections[0].title}</h3>}
          <MenuItems items={sections[0].items} theme={theme} tagLabel={tagLabel} idPrefix={`menu-${id}-0`} labels={labels} />
        </div>
      ) : (
        sections.map((section, i) => (
          <details key={i} open={i === 0} className="group border-t border-current/10">
            <summary className={`flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden ${theme.text}`}>
              <span>{section.title || t("section", { n: i + 1 })}</span>
              <span className={`flex items-center gap-2 text-xs ${theme.subtext}`}>
                {section.items.length}
                <svg className="w-3.5 h-3.5 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
                  <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </summary>
            <div className="px-4 pb-4">
              <MenuItems items={section.items} theme={theme} tagLabel={tagLabel} idPrefix={`menu-${id}-${i}`} labels={labels} />
            </div>
          </details>
        ))
      )}

      {(note || usedTags.length > 0) && (
        <div className={`border-t border-current/10 px-4 py-3 space-y-1 text-xs ${theme.subtext}`}>
          {usedTags.length > 0 && (
            <p>{usedTags.map((tag) => `${MENU_TAG_EMOJI[tag]} ${t(`tag_${tag}`)}`).join(" · ")}</p>
          )}
          {note && <p className="whitespace-pre-line">{note}</p>}
        </div>
      )}
    </section>
  );
}
