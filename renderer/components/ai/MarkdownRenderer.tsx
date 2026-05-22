import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { ClipboardCopy, Check } from "lucide-react";
import type { Components } from "react-markdown";

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const [copiedCodeBlock, setCopiedCodeBlock] = useState<string | null>(null);

  function handleCopyCode(code: string) {
    void navigator.clipboard.writeText(code).then(() => {
      setCopiedCodeBlock(code);
      setTimeout(() => setCopiedCodeBlock(null), 2000);
    });
  }

  const components: Partial<Components> = {
    code({ className, children, ...props }) {
      const match = /language-(\w+)/.exec(className ?? "");
      const language = match ? match[1] : "";
      const codeString = String(children).replace(/\n$/, "");

      if (language) {
        return (
          <div className="group relative my-2 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
            <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-100/80 px-3 py-1.5 text-xs text-zinc-500">
              <span>{language}</span>
              <button
                className="flex items-center gap-1.5 rounded px-2 py-0.5 text-xs text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700"
                onClick={() => handleCopyCode(codeString)}
              >
                {copiedCodeBlock === codeString ? (
                  <>
                    <Check size={12} className="text-green-600" />
                    <span className="text-green-600">已复制</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy size={12} />
                    <span>复制</span>
                  </>
                )}
              </button>
            </div>
            <SyntaxHighlighter
              style={oneLight}
              language={language}
              PreTag="div"
              customStyle={{ margin: 0, borderRadius: 0, fontSize: "13px" }}
            >
              {codeString}
            </SyntaxHighlighter>
          </div>
        );
      }

      // Inline code
      return (
        <code
          className="rounded bg-zinc-100 px-1.5 py-0.5 text-sm font-mono text-zinc-800"
          {...props}
        >
          {children}
        </code>
      );
    },
    // Heading styles
    h1({ children }) {
      return <h1 className="mb-3 mt-6 text-lg font-semibold text-zinc-900 first:mt-0">{children}</h1>;
    },
    h2({ children }) {
      return <h2 className="mb-2 mt-5 text-base font-semibold text-zinc-900 first:mt-0">{children}</h2>;
    },
    h3({ children }) {
      return <h3 className="mb-2 mt-4 text-sm font-semibold text-zinc-900 first:mt-0">{children}</h3>;
    },
    // List styles
    ul({ children }) {
      return <ul className="mb-3 list-disc pl-5 text-sm text-zinc-800 space-y-0.5">{children}</ul>;
    },
    ol({ children }) {
      return <ol className="mb-3 list-decimal pl-5 text-sm text-zinc-800 space-y-0.5">{children}</ol>;
    },
    li({ children }) {
      return <li className="leading-relaxed">{children}</li>;
    },
    // Paragraph
    p({ children }) {
      return <p className="mb-3 text-sm leading-relaxed text-zinc-800 last:mb-0">{children}</p>;
    },
    // Links
    a({ href, children }) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 underline hover:text-blue-800"
        >
          {children}
        </a>
      );
    },
    // Blockquote
    blockquote({ children }) {
      return (
        <blockquote className="my-3 border-l-3 border-zinc-300 pl-4 italic text-zinc-600 text-sm leading-relaxed">
          {children}
        </blockquote>
      );
    },
    // Tables
    table({ children }) {
      return (
        <div className="my-2 overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">{children}</table>
        </div>
      );
    },
    thead({ children }) {
      return <thead className="bg-zinc-100">{children}</thead>;
    },
    th({ children }) {
      return <th className="border border-zinc-200 px-3 py-1.5 text-left font-semibold text-zinc-700">{children}</th>;
    },
    td({ children }) {
      return <td className="border border-zinc-200 px-3 py-1.5 text-zinc-800">{children}</td>;
    },
    // Horizontal rule
    hr() {
      return <hr className="my-4 border-zinc-200" />;
    },
    // Strong/em
    strong({ children }) {
      return <strong className="font-semibold text-zinc-900">{children}</strong>;
    },
    em({ children }) {
      return <em className="italic text-zinc-800">{children}</em>;
    },
  };

  return (
    <div className="markdown-body">
      <ReactMarkdown components={components}>{content}</ReactMarkdown>
    </div>
  );
}