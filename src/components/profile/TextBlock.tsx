import type { Theme } from "@/lib/themes";
import { parseTextBlockContent } from "@/lib/text-block";
import { MarkdownBio } from "./MarkdownBio";

interface Props {
  title: string;
  metadata: unknown;
  theme: Theme;
  compact?: boolean;
}

/** Free text (Markdown) shown in a card, anywhere among the blocks. */
export function TextBlock({ title, metadata, theme, compact = false }: Props) {
  const content = parseTextBlockContent(metadata);
  if (!title && !content) return null;
  return (
    <section className={`rounded-xl ${compact ? "px-3 py-2.5 space-y-1" : "px-5 py-4 space-y-2"} ${theme.card}`}>
      {title && <h2 className={`${compact ? "text-xs" : "text-base"} font-semibold ${theme.text}`}>{title}</h2>}
      {content && (
        <div className={compact ? "text-[10px] [&_p]:text-[10px] [&_ul]:text-[10px] [&_ol]:text-[10px]" : ""}>
          <MarkdownBio content={content} textClass={theme.text} subtextClass={theme.subtext} allowLinks />
        </div>
      )}
    </section>
  );
}
