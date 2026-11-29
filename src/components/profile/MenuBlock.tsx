import { useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";
import { parseMenuData, formatMenuPrice, MENU_ICON_PATH, MENU_TAG_EMOJI, type MenuItem, type MenuTag } from "@/lib/menu";

function MenuItems({ items, theme, tagLabel }: { items: MenuItem[]; theme: Theme; tagLabel: (tag: MenuTag) => string }) {
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={i}>
          <div className={`flex items-baseline gap-2 text-sm ${theme.text}`}>
            <span className="font-medium">
              {item.name}
              {item.tags.map((tag) => (
                <span key={tag} className="ml-1 text-xs" title={tagLabel(tag)} aria-label={tagLabel(tag)} role="img">
                  {MENU_TAG_EMOJI[tag]}
                </span>
              ))}
            </span>
            {item.price && (
              <>
                <span className="flex-1 border-b border-dotted border-current opacity-25 translate-y-[-3px]" aria-hidden />
                <span className="font-semibold tabular-nums whitespace-nowrap">{formatMenuPrice(item.price)}</span>
              </>
            )}
          </div>
          {item.description && <p className={`mt-0.5 text-xs leading-relaxed ${theme.subtext}`}>{item.description}</p>}
        </li>
      ))}
    </ul>
  );
}


interface Props {
  title: string;
  metadata: unknown;
  theme: Theme;
}

/**
 * Menu / price list (Premium). No JavaScript: sections fold with <details>,
 * so it works on the server-rendered public page and in the dashboard preview.
 */
export function MenuBlock({ title, metadata, theme }: Props) {
  const t = useTranslations("menu");
  const { sections, note } = parseMenuData(metadata);
  if (sections.length === 0) return null;

  const single = sections.length === 1;
  const tagLabel = (tag: MenuTag) => t(`tag_${tag}`);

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
          <MenuItems items={sections[0].items} theme={theme} tagLabel={tagLabel} />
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
              <MenuItems items={section.items} theme={theme} tagLabel={tagLabel} />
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
