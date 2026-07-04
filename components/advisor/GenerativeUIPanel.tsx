import type { DisplayToolPart } from '@/lib/advisor-message-parts';

import type { CategorizationReviewCallbacks } from './advisor-tool-callbacks';
import { ToolPart } from './ToolPart';

type GenerativeUIPanelProps = {
  parts: DisplayToolPart[];
  toolCallbacks?: CategorizationReviewCallbacks;
};

/** Sticky left panel for generative tool widgets on wide screens. */
export function GenerativeUIPanel({
  parts,
  toolCallbacks,
}: GenerativeUIPanelProps) {
  return (
    <aside className="sticky top-0 hidden max-h-[calc(100dvh-4.5rem)] max-w-md flex-1 flex-col self-start overflow-y-auto border-r border-border bg-background md:flex">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
          Insights
        </h2>
        <div className="flex flex-col gap-4">
          {parts.map(({ key, part }) => (
            <ToolPart key={key} part={part} callbacks={toolCallbacks} />
          ))}
        </div>
      </div>
    </aside>
  );
}
