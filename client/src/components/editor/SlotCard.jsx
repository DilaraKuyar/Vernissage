// One place on the editor's room plan. It is a drop target; when an artwork hangs there it shows a small picture
// and the title, and can itself be dragged to another place (the two swap). Clicking selects the place.
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { apiAssetUrl } from '../../api/collection.js';
import { placeLabel } from '../../utils/editorState.js';

// slot: number (0-11); item: { artwork, wallText } or undefined; armed: an artwork waits to be placed by a tap.
export default function SlotCard({ slot, item, selected, armed, onSelect, className = '', style }) {
  const drop = useDroppable({ id: `slot:${slot}`, data: { slot } });
  const drag = useDraggable({
    id: `placed:${slot}`,
    data: { artwork: item?.artwork },
    disabled: !item,
  });
  const setRef = (node) => {
    drop.setNodeRef(node);
    drag.setNodeRef(node);
  };

  const title = item ? item.artwork.title || 'Untitled' : '';
  const label = item ? `${placeLabel(slot)}: ${title}` : `${placeLabel(slot)}: empty`;
  const outline = drop.isOver
    ? 'border-brass ring-2 ring-brass'
    : selected
      ? 'border-ink ring-2 ring-ink'
      : armed
        ? 'border-dashed border-brass'
        : item
          ? 'border-ink/20'
          : 'border-dashed border-ink/30';

  return (
    <button
      ref={setRef}
      type="button"
      // Drag attributes only for a filled place: an empty one is not draggable, and must not read as disabled
      {...(item ? drag.attributes : {})}
      {...(drag.listeners ?? {})}
      onClick={() => onSelect(slot)}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      style={style}
      className={`group w-12 touch-manipulation text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass sm:w-20 ${
        drag.isDragging ? 'opacity-40' : ''
      } ${className}`}
    >
      <span
        className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border-2 bg-cream transition-colors ${outline} ${
          item ? '' : 'group-hover:bg-cream-dark'
        }`}
      >
        {item ? (
          <img
            src={apiAssetUrl(item.artwork.imageUrl)}
            alt=""
            draggable={false}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-[10px] text-ink-soft sm:text-xs">Empty</span>
        )}
        <span className="absolute top-0 left-0 rounded-br-md bg-ink px-1 text-[10px] leading-4 text-cream sm:text-xs sm:leading-5">
          {slot + 1}
        </span>
      </span>
      {item && (
        <span className="mt-0.5 line-clamp-1 text-[10px] leading-tight text-ink sm:line-clamp-2 sm:text-xs">
          {title}
        </span>
      )}
    </button>
  );
}
