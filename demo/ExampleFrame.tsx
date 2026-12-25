import { type ReactNode, useState } from "react";

type ExampleFrameProps = {
  title: string;
  description: ReactNode;
  code: string;
  children: ReactNode;
};

export function ExampleFrame({ title, description, code, children }: ExampleFrameProps) {
  const [showCode, setShowCode] = useState(false);

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{title}</h2>
          <p className="desc">{description}</p>
        </div>
        <button
          type="button"
          className={showCode ? "pg-code-btn active" : "pg-code-btn"}
          onClick={() => setShowCode((value) => !value)}
        >
          Code
        </button>
      </div>

      <div className="example-body">{children}</div>

      {showCode ? <CodeBlock code={code} /> : null}
    </section>
  );
}

export function CodeBlock({ code, className = "demo-code" }: { code: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="code-wrap">
      <button type="button" className="code-copy-btn" onClick={() => void copyCode()}>
        {copied ? "Kopyalandı" : "Kopyala"}
      </button>
      <pre className={className}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
