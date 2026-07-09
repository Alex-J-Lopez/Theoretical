'use client';

import { useEffect, useRef, useState } from 'react';

import { prepareSandboxHtml } from '@/lib/generative-html';

type SandboxedHtmlFrameProps = {
  html: string;
  onError?: (error: Error) => void;
};

/**
 * Renders LLM-generated HTML in a sandboxed iframe via srcdoc.
 * No Babel/React — the browser runs the document directly under a strict CSP.
 */
export function SandboxedHtmlFrame({ html, onError }: SandboxedHtmlFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(320);
  const [loadError, setLoadError] = useState<string | null>(null);

  const srcDoc = prepareSandboxHtml(html);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type !== 'GENERATIVE_UI_HEIGHT') return;
      const next = Number(event.data.height);
      if (Number.isFinite(next) && next > 0) {
        setHeight(Math.min(Math.max(next, 120), 2400));
      }
    }

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    setLoadError(null);
    setHeight(320);
  }, [html]);

  return (
    <div className="flex flex-col">
      {loadError && (
        <div className="rounded-lg border border-negative bg-negative/10 p-4 text-sm text-negative">
          <p className="font-semibold">Error loading generated UI</p>
          <p className="mt-1">{loadError}</p>
        </div>
      )}
      <iframe
        ref={iframeRef}
        srcDoc={srcDoc}
        className="w-full border-0 bg-background"
        style={{ height: `${height}px` }}
        sandbox="allow-scripts"
        title="Generated UI"
        onError={() => {
          const err = new Error('Failed to load generated UI');
          setLoadError(err.message);
          onError?.(err);
        }}
      />
    </div>
  );
}
