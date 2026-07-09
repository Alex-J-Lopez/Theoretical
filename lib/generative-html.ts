const HEIGHT_REPORTER = `
<script>
(function () {
  function report() {
    var h = Math.max(
      document.documentElement.scrollHeight,
      document.body ? document.body.scrollHeight : 0
    );
    parent.postMessage({ type: 'GENERATIVE_UI_HEIGHT', height: h }, '*');
  }
  window.addEventListener('load', report);
  window.addEventListener('resize', report);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(report).observe(document.documentElement);
  }
  setTimeout(report, 0);
  setTimeout(report, 100);
})();
</script>
`;

const BASE_STYLES = `
:root {
  --background: #f5f5f0;
  --foreground: #1a1a1a;
  --card: #ffffff;
  --border: #e5e5e0;
  --muted: #6b6b6b;
  --mint: #2d9f6f;
  --negative: #c44c4c;
}
html, body {
  margin: 0;
  padding: 0;
  background: var(--background);
  color: var(--foreground);
  font-family: system-ui, -apple-system, sans-serif;
}
*, *::before, *::after { box-sizing: border-box; }
`;

/**
 * Extracts a complete HTML document (or fragment) from an assistant message.
 */
export function extractGeneratedHtml(text: string): string | null {
  const fenced = text.match(/```html\s*([\s\S]*?)```/i);
  if (fenced?.[1]?.trim()) {
    return fenced[1].trim();
  }

  const doctype = text.match(/(<!DOCTYPE\s+html[\s\S]*<\/html\s*>)/i);
  if (doctype?.[1]) {
    return doctype[1].trim();
  }

  const htmlTag = text.match(/(<html[\s\S]*<\/html\s*>)/i);
  if (htmlTag?.[1]) {
    return htmlTag[1].trim();
  }

  return null;
}

/**
 * Strips a short caption that may appear before the HTML fence.
 */
export function extractCaption(text: string): string | null {
  const beforeFence = text.split(/```html/i)[0]?.trim();
  if (!beforeFence) return null;
  // Ignore if the whole message was raw HTML
  if (/^<!DOCTYPE\s+html/i.test(beforeFence) || /^<html/i.test(beforeFence)) {
    return null;
  }
  return beforeFence.slice(0, 280);
}

/**
 * Wraps a fragment or document into a sandboxed srcdoc with tokens + height reporter.
 */
export function prepareSandboxHtml(html: string): string {
  const cleaned = stripExternalResources(html);
  const withReporter = injectBeforeBodyClose(cleaned, HEIGHT_REPORTER);

  if (/<!DOCTYPE\s+html/i.test(withReporter) || /<html[\s>]/i.test(withReporter)) {
    return ensureBaseStyles(withReporter);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="${cspContent()}" />
  <style>${BASE_STYLES}</style>
</head>
<body>
  <div style="max-width:430px;margin:0 auto;padding:16px;">
    ${cleaned}
  </div>
  ${HEIGHT_REPORTER}
</body>
</html>`;
}

function cspContent(): string {
  return [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    "script-src 'unsafe-inline'",
    "img-src data:",
    "font-src 'none'",
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** Removes external script/link/img sources that would violate the sandbox CSP. */
function stripExternalResources(html: string): string {
  return html
    .replace(/<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>\s*<\/script>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/<img\b([^>]*)\bsrc\s*=\s*["']https?:[^"']+["']([^>]*)>/gi, '')
    .replace(/\s+onerror\s*=\s*["'][^"']*["']/gi, '');
}

function injectBeforeBodyClose(html: string, snippet: string): string {
  if (/<\/body\s*>/i.test(html)) {
    return html.replace(/<\/body\s*>/i, `${snippet}</body>`);
  }
  return `${html}${snippet}`;
}

function ensureBaseStyles(html: string): string {
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${cspContent()}" />`;
  const baseStyle = `<style>${BASE_STYLES}</style>`;

  if (/<head[\s>]/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>${cspMeta}${baseStyle}`);
  }

  if (/<html([^>]*)>/i.test(html)) {
    return html.replace(
      /<html([^>]*)>/i,
      `<html$1><head>${cspMeta}${baseStyle}</head>`,
    );
  }

  return html;
}
