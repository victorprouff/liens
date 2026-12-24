import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";

interface Props {
  content: string;
  textClass: string;
  subtextClass: string;
  /** Text blocks also render [links](https://…), opened in a new tab. */
  allowLinks?: boolean;
}

const BASE_ELEMENTS = ["p", "strong", "em", "hr", "br", "ul", "ol", "li"];

export function MarkdownBio({ content, textClass, subtextClass, allowLinks = false }: Props) {
  return (
    <div className="space-y-2">
      <ReactMarkdown
        remarkPlugins={[remarkBreaks]}
        allowedElements={allowLinks ? [...BASE_ELEMENTS, "a"] : BASE_ELEMENTS}
        unwrapDisallowed
        components={{
          p: ({ children }) => (
            <p className={`text-sm leading-relaxed ${subtextClass}`}>{children}</p>
          ),
          strong: ({ children }) => (
            <strong className={`font-semibold ${textClass}`}>{children}</strong>
          ),
          em: ({ children }) => (
            <em className={subtextClass}>{children}</em>
          ),
          hr: () => (
            <hr className="border-current opacity-20 my-2" />
          ),
          ul: ({ children }) => (
            <ul className={`text-sm list-disc list-inside space-y-0.5 ${subtextClass}`}>{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className={`text-sm list-decimal list-inside space-y-0.5 ${subtextClass}`}>{children}</ol>
          ),
          a: ({ href, children }) =>
            href && /^(https?:|mailto:|tel:)/i.test(href) ? (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className={`underline underline-offset-2 ${textClass}`}>{children}</a>
            ) : (
              <>{children}</>
            ),
          li: ({ children }) => (
            <li className="leading-relaxed">{children}</li>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
