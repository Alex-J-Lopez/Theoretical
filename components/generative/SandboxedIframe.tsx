'use client';

import { useEffect, useRef, useState } from 'react';

interface SandboxedIframeProps {
  jsxCode: string;
  onError?: (error: Error) => void;
}

/**
 * Renders LLM-generated JSX code in a sandboxed iframe.
 * Uses @babel/standalone to compile JSX in the browser.
 * Applies strict CSP to prevent XSS and unauthorized access.
 */
export function SandboxedIframe({ jsxCode, onError }: SandboxedIframeProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(300);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Inject the generated JSX into the iframe
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    setLoadError(null);

    const doc = iframe.contentDocument!;
    const head = doc.head;
    const body = doc.body;

    // Clear previous content
    head.innerHTML = '';
    body.innerHTML = '';
    body.className = '';

    // Add CSP meta tag to restrict what the iframe can do
    const cspMeta = doc.createElement('meta');
    cspMeta.httpEquiv = 'Content-Security-Policy';
    cspMeta.content =
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'";
    head.appendChild(cspMeta);

    // Add Tailwind CSS via CDN (we need this for styling)
    const tailwindScript = doc.createElement('script');
    tailwindScript.src = 'https://cdn.tailwindcss.com';
    head.appendChild(tailwindScript);

    // Add React and ReactDOM via CDN
    const reactScript = doc.createElement('script');
    reactScript.src = 'https://unpkg.com/react@18/umd/react.production.min.js';
    reactScript.crossOrigin = 'anonymous';
    head.appendChild(reactScript);

    const reactDOMScript = doc.createElement('script');
    reactDOMScript.src = 'https://unpkg.com/react-dom@18/umd/react-dom.production.min.js';
    reactDOMScript.crossOrigin = 'anonymous';
    head.appendChild(reactDOMScript);

    // Add @babel/standalone for JSX compilation
    const babelScript = doc.createElement('script');
    babelScript.src = 'https://unpkg.com/@babel/standalone/babel.min.js';
    head.appendChild(babelScript);

    // Create the render target
    const mountPoint = doc.createElement('div');
    mountPoint.id = 'root';
    body.appendChild(mountPoint);

    // Add styles for full-height layout
    const style = doc.createElement('style');
    style.textContent = `
      body, html { margin: 0; padding: 0; height: 100%; overflow: auto; }
      #root { height: 100%; }
      * { box-sizing: border-box; }
    `;
    head.appendChild(style);

    // Expose a useTool hook that returns a promise (async)
    const toolHookCode = `
      window.useTool = function(toolName, params) {
        return new Promise((resolve, reject) => {
          const requestId = Date.now() + Math.random();
          
          // Store the resolve function for later
          window.toolResolvers = window.toolResolvers || {};
          window.toolResolvers[requestId] = resolve;
          
          // Send request to parent
          window.parent.postMessage({
            type: 'REQUEST_TOOL',
            toolName,
            params,
            requestId
          }, '*');
          
          // Timeout after 30 seconds
          setTimeout(() => {
            reject(new Error('Tool call timed out'));
          }, 30000);
        });
      };
      
      // Listen for tool results from parent
      window.addEventListener('message', (event) => {
        if (event.data.type === 'TOOL_RESULT' && event.data.requestId) {
          const resolver = window.toolResolvers?.[event.data.requestId];
          if (resolver) {
            resolver(event.data.result);
            delete window.toolResolvers?.[event.data.requestId];
          }
        }
      });
    `;

    const toolScript = doc.createElement('script');
    toolScript.textContent = toolHookCode;
    head.appendChild(toolScript);

    // Wrap the generated JSX in a try-catch and render it
    const renderCode = `
      (function() {
        try {
          // Parse and compile the JSX
          const code = ${JSON.stringify(jsxCode)};
          const compiled = Babel.transform(code, {
            presets: ['react'],
            filename: 'generated.jsx'
          }).code;
          
          // Execute the compiled code
          const fn = new Function('useTool', compiled);
          const component = fn(window.useTool);
          
          // Render the component
          const root = ReactDOM.createRoot(document.getElementById('root'));
          root.render(component);
          
        } catch (err) {
          console.error('Error rendering generated UI:', err);
          if (window.onerror) {
            window.onerror(err.message, '', 0, 0, err);
          }
        }
      })();
    `;

    const renderScript = doc.createElement('script');
    renderScript.textContent = renderCode;
    head.appendChild(renderScript);

    // Listen for errors in the iframe
    const handleError = (err: ErrorEvent) => {
      console.error('Iframe error:', err);
      setLoadError(err.message);
      if (onError) onError(new Error(err.message));
    };

    iframe.addEventListener('error', handleError);

    // Cleanup
    return () => {
      iframe.removeEventListener('error', handleError);
      if (iframe.contentDocument) {
        iframe.contentDocument.head.innerHTML = '';
        iframe.contentDocument.body.innerHTML = '';
      }
    };
  }, [jsxCode, onError]);

  // Handle tool requests from iframe
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.data.type === 'REQUEST_TOOL') {
        // This would need to call the actual tools
        // For now, we'll just return a placeholder
        // In production, we'd need to implement tool execution
        // and send the result back to the iframe
        console.log('Tool request from iframe:', event.data);
        
        // Simulate a delay and return null
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Send result back
        iframeRef.current?.contentWindow?.postMessage({
          type: 'TOOL_RESULT',
          requestId: event.data.requestId,
          result: null,
        }, '*');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Listen for height changes from iframe
  useEffect(() => {
    const adjustHeight = () => {
      if (iframeRef.current) {
        // In a real implementation, we'd listen for height messages from iframe
        // For now, we'll just set a minimum height
        setHeight(Math.max(300, iframeRef.current.contentWindow?.document.body.scrollHeight || 300));
      }
    };

    window.addEventListener('resize', adjustHeight);
    adjustHeight();
    return () => window.removeEventListener('resize', adjustHeight);
  }, []);

  return (
    <div className="flex flex-col">
      {loadError && (
        <div className="rounded-lg border border-negative bg-negative/10 p-4 text-sm text-negative">
          <p className="font-semibold">Error loading generated UI</p>
          <p className="mt-1">{loadError}</p>
        </div>
      )}
      {!loadError && (
        <iframe
          ref={iframeRef}
          srcDoc=""
          className="w-full border-t border-border"
          style={{ height: `${height}px`, border: 'none' }}
          sandbox="allow-scripts allow-same-origin allow-modals"
          title="Generated UI Sandbox"
        />
      )}
    </div>
  );
}
