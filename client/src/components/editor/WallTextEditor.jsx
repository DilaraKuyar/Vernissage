// Under the room plan: the selected place's artwork, its wall text (500 characters at most) and the buttons to
// move it to another place or take it off the wall.
import { useId } from 'react';
import { apiAssetUrl } from '../../api/collection.js';
import { LIMITS, placeLabel } from '../../utils/editorState.js';
import Button from '../ui/Button.jsx';

// slot: the selected place (null: none); item: what hangs there; moving: it waits for a tap on another place.
export default function WallTextEditor({
  slot,
  item,
  error,
  moving,
  onChangeText,
  onMove,
  onRemove,
}) {
  const textId = useId();
  const counterId = useId();
  const errorId = useId();

  if (slot === null) {
    return (
      <p className="rounded-xl border border-dashed border-ink/20 p-4 text-sm text-ink-soft">
        Select a place on the plan to write its wall text.
      </p>
    );
  }

  if (!item) {
    return (
      <div className="rounded-xl border border-dashed border-ink/20 p-4 text-sm text-ink-soft">
        <p className="font-medium text-ink">{placeLabel(slot)} is empty</p>
        <p className="mt-1">
          Drag an artwork here, or tap an artwork in the list and then tap this place.
        </p>
      </div>
    );
  }

  const { artwork, wallText } = item;
  const left = LIMITS.wallTextMax - wallText.length;

  return (
    <div className="rounded-xl border border-ink/15 bg-cream p-4">
      <div className="flex gap-3">
        <img
          src={apiAssetUrl(artwork.imageUrl)}
          alt=""
          className="h-16 w-16 shrink-0 rounded-md object-cover"
        />
        <div className="min-w-0">
          <p className="text-xs tracking-[0.2em] text-ink-soft uppercase">{placeLabel(slot)}</p>
          <p className="line-clamp-2 font-serif text-lg leading-snug text-ink">
            {artwork.title || 'Untitled'}
          </p>
          <p className="line-clamp-1 text-sm text-ink-soft">{artwork.artist || 'Unknown artist'}</p>
        </div>
      </div>

      <label htmlFor={textId} className="mt-4 mb-1 block text-sm font-medium text-ink">
        Wall text
      </label>
      <textarea
        id={textId}
        value={wallText}
        onChange={(event) => onChangeText(slot, event.target.value)}
        maxLength={LIMITS.wallTextMax}
        rows={4}
        placeholder="What should visitors notice in this piece?"
        aria-invalid={error ? true : undefined}
        aria-describedby={[counterId, error && errorId].filter(Boolean).join(' ')}
        className={`block w-full resize-y rounded-lg border bg-cream px-3 py-2 text-base text-ink placeholder:text-ink-soft/60 focus:outline-2 focus:outline-offset-0 ${
          error
            ? 'border-red-700 focus:outline-red-700'
            : 'border-ink/20 focus:border-brass focus:outline-brass'
        }`}
      />
      <p id={counterId} className={`mt-1 text-xs ${left < 20 ? 'text-red-700' : 'text-ink-soft'}`}>
        {left} {left === 1 ? 'character' : 'characters'} left
      </p>
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={onMove} aria-pressed={moving}>
          {moving ? 'Cancel move' : 'Move to another place'}
        </Button>
        <Button variant="dangerGhost" size="sm" onClick={() => onRemove(slot)}>
          Remove from room
        </Button>
      </div>
    </div>
  );
}
