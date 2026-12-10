// Dev-only info line under the toolbar: each artwork's reaction total in the fake backend and the most-reacted one.
import { getMostReactedSlot, totalReactions } from '../components/gallery3d/utils/reactions.js';

const MAX_TITLE = 22;

function shortTitle(title) {
  const text = title || 'Untitled';
  return text.length > MAX_TITLE ? `${text.slice(0, MAX_TITLE - 1)}…` : text;
}

// items: exhibition.items as the fake backend has them right now (the room catches up at its next refresh).
export default function ReactionStats({ items }) {
  const ordered = [...items].sort((a, b) => a.slot - b.slot);
  const topSlot = getMostReactedSlot(ordered);
  const top = ordered.find((item) => item.slot === topSlot);

  return (
    <div className="flex items-center gap-3 overflow-x-auto border-b border-cream-dark bg-cream px-4 py-1.5 text-[11px] whitespace-nowrap text-ink-soft">
      <span className="font-medium text-ink">Most reacted: {top ? top.artwork.title : 'none'}</span>
      <span aria-hidden="true">·</span>
      {ordered.map((item) => (
        <span
          key={item.artwork.itemKey ?? item.slot}
          title={item.artwork.title}
          className={item.slot === topSlot ? 'text-brass' : undefined}
        >
          {shortTitle(item.artwork.title)}{' '}
          <span className="tabular-nums">{totalReactions(item.reactions)}</span>
        </span>
      ))}
    </div>
  );
}
