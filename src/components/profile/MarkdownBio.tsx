import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";

interface Props {
  content: string;
  textClass: string;
  subtextClass: string;
}

export function MarkdownBio({ content, textClass, subtextClass }: Props) {
  return (
    <div className="space-y-2">
      <ReactMarkdown
        remarkPlugins={[remarkBreaks]}
        allowedElements={["p", "strong", "em", "hr", "br", "ul", "ol", "li"]}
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
