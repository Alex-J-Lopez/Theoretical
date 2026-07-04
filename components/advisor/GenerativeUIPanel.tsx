import type { DisplayToolPart } from '@/lib/advisor-message-parts';

import { ToolPart } from './ToolPart';

type GenerativeUIPanelProps = {
  parts: DisplayToolPart[];
};

/** Sticky left panel for generative tool widgets on wide screens. */
export function GenerativeUIPanel({ parts }: GenerativeUIPanelProps) {
  return (
    <aside className="sticky top-0 flex h-dvh max-w-md flex-1 flex-col border-r border-border bg-background">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
          Insights
        </h2>
        <div className="flex flex-col gap-4">
          {parts.map(({ key, part }) => (
            <ToolPart key={key} part={part} />
          ))}
        </div>
      </div>
    </aside>
  );
}
