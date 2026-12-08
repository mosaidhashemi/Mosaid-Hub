import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Sichere Markdown-Darstellung (kein rohes HTML). Für SKILL.md und README.
 * Relative Links/Bilder werden auf die GitHub-Quelle umgebogen, wenn `baseUrl` gesetzt ist.
 */
export function Markdown({
  children,
  baseUrl,
  imageBaseUrl,
}: {
  children: string;
  /** Basis für relative Links (z. B. https://github.com/o/r/blob/main/) */
  baseUrl?: string;
  /** Basis für relative Bilder (z. B. https://raw.githubusercontent.com/o/r/main/) */
  imageBaseUrl?: string;
}) {
  const resolve = (src: string | undefined, base: string | undefined) => {
    if (!src || !base || /^(https?:|mailto:|#|data:)/.test(src)) return src;
    try {
      return new URL(src.replace(/^\.\//, ""), base.endsWith("/") ? base : `${base}/`).toString();
    } catch {
      return src;
    }
  };
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ href, children: content }) => (
            <a href={resolve(href, baseUrl)} target="_blank" rel="noopener noreferrer">
              {content}
            </a>
          ),
          img: ({ src, alt }) => (
            // eslint-disable-next-line @next/next/no-img-element -- fremde Bilder aus README/SKILL.md
            <img src={resolve(typeof src === "string" ? src : undefined, imageBaseUrl ?? baseUrl)} alt={alt ?? ""} loading="lazy" />
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
