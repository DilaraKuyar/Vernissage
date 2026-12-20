// Top of the editor: title, the curator's text, the room theme and the cover artwork (one of the Met artworks
// on the walls, never a user's photo; without a choice the server uses the first Met one). Limits are the server's (utils/editorState.js).
import { useId } from 'react';
import { apiAssetUrl } from '../../api/collection.js';
import { THEMES } from '../../config/galleryThemes.js';
import { LIMITS, ROOM_THEMES, VISIBILITY_MODES, placeLabel } from '../../utils/editorState.js';
import Input from '../ui/Input.jsx';

const VISIBILITY_OPTIONS = {
  public: {
    label: 'Public',
    detail: 'Visible in Explore and on your curator page.',
  },
  unlisted: {
    label: 'Unlisted / Invite link',
    detail: 'Hidden from Explore. Accessible only via your secret link.',
  },
  private: {
    label: 'Private',
    detail: 'Only you and people you explicitly invite can view it.',
  },
};

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm text-red-700">
      {message}
    </p>
  );
}

// values: { title, description, roomTheme, coverMetObjectId }; coverOptions: [{ slot, artwork }] (Met artworks
// in the room, by place); errors: { field: message }; onChange(field, value).
export default function ExhibitionForm({ values, coverOptions, errors, onChange }) {
  const descriptionId = useId();
  const descriptionHintId = useId();
  const descriptionErrorId = useId();
  const themeErrorId = useId();
  const visibilityErrorId = useId();
  const coverId = useId();
  const coverHintId = useId();
  const coverErrorId = useId();

  const chosenCover = coverOptions.find(
    (option) => option.artwork.metObjectId === values.coverMetObjectId
  );
  const shownCover = chosenCover ?? coverOptions[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-5">
        <Input
          label="Title"
          value={values.title}
          onChange={(event) => onChange('title', event.target.value)}
          maxLength={LIMITS.titleMax}
          error={errors.title}
          hint={`${LIMITS.titleMin}–${LIMITS.titleMax} characters · ${values.title.trim().length}/${LIMITS.titleMax}`}
          placeholder="For example: Light on the Water"
        />
        <div>
          <label htmlFor={descriptionId} className="mb-1 block text-sm font-medium text-ink">
            Curator&apos;s text
          </label>
          <textarea
            id={descriptionId}
            value={values.description}
            onChange={(event) => onChange('description', event.target.value)}
            maxLength={LIMITS.descriptionMax}
            rows={4}
            placeholder="What ties these works together?"
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={[descriptionHintId, errors.description && descriptionErrorId]
              .filter(Boolean)
              .join(' ')}
            className={`block w-full resize-y rounded-lg border bg-cream px-3 py-2 text-base text-ink placeholder:text-ink-soft/60 focus:outline-2 focus:outline-offset-0 ${
              errors.description
                ? 'border-red-700 focus:outline-red-700'
                : 'border-ink/20 focus:border-brass focus:outline-brass'
            }`}
          />
          <p id={descriptionHintId} className="mt-1 text-xs text-ink-soft">
            {LIMITS.descriptionMax - values.description.length} characters left
          </p>
          <FieldError id={descriptionErrorId} message={errors.description} />
        </div>
      </div>

      <div className="space-y-5">
        <fieldset aria-describedby={errors.roomTheme ? themeErrorId : undefined}>
          <legend className="mb-1 text-sm font-medium text-ink">Room theme</legend>
          <div className="grid grid-cols-3 gap-2">
            {ROOM_THEMES.map((theme) => (
              <label
                key={theme}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border p-2 text-sm text-ink has-focus-visible:outline-2 has-focus-visible:outline-brass ${
                  values.roomTheme === theme
                    ? 'border-ink ring-1 ring-ink'
                    : 'border-ink/20 hover:border-ink/40'
                }`}
              >
                <input
                  type="radio"
                  name="roomTheme"
                  value={theme}
                  checked={values.roomTheme === theme}
                  onChange={() => onChange('roomTheme', theme)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className="h-8 w-full rounded border border-ink/15"
                  style={{ background: THEMES[theme].swatch }}
                />
                {THEMES[theme].label}
              </label>
            ))}
          </div>
          <FieldError id={themeErrorId} message={errors.roomTheme} />
        </fieldset>

        <div>
          <label htmlFor={coverId} className="mb-1 block text-sm font-medium text-ink">
            Cover artwork
          </label>
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-ink/15 bg-cream-dark">
              {shownCover && (
                <img
                  src={apiAssetUrl(shownCover.artwork.imageUrl)}
                  alt=""
                  className="h-full w-full object-cover"
                />
              )}
            </span>
            <select
              id={coverId}
              value={chosenCover ? String(values.coverMetObjectId) : ''}
              onChange={(event) =>
                onChange('coverMetObjectId', event.target.value ? Number(event.target.value) : null)
              }
              disabled={coverOptions.length === 0}
              aria-invalid={errors.coverMetObjectId ? true : undefined}
              aria-describedby={[coverHintId, errors.coverMetObjectId && coverErrorId]
                .filter(Boolean)
                .join(' ')}
              className="block w-full min-w-0 rounded-lg border border-ink/20 bg-cream px-3 py-2 text-base text-ink focus:border-brass focus:outline-2 focus:outline-brass disabled:opacity-60"
            >
              <option value="">
                {coverOptions.length === 0
                  ? 'Add a Met artwork first'
                  : 'First Met artwork in the room (default)'}
              </option>
              {coverOptions.map(({ slot, artwork }) => (
                <option key={artwork.metObjectId} value={artwork.metObjectId}>
                  {placeLabel(slot)} · {artwork.title || 'Untitled'}
                </option>
              ))}
            </select>
          </div>
          <p id={coverHintId} className="mt-1 text-xs text-ink-soft">
            Only artworks from the Met collection can be the cover, not your own photos.
          </p>
          <FieldError id={coverErrorId} message={errors.coverMetObjectId} />
        </div>

        <fieldset aria-describedby={errors.visibility ? visibilityErrorId : undefined}>
          <legend className="mb-1.5 text-sm font-medium text-ink">Visibility</legend>
          <div className="grid gap-2">
            {VISIBILITY_MODES.map((mode) => {
              const active = (values.visibility || 'public') === mode;
              const opt = VISIBILITY_OPTIONS[mode];
              return (
                <label
                  key={mode}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brass ${
                    active
                      ? 'border-ink bg-sand/55 ring-1 ring-ink'
                      : 'border-ink/20 bg-ivory/70 hover:border-ink/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="visibility"
                    value={mode}
                    checked={active}
                    onChange={() => onChange('visibility', mode)}
                    className="mt-1 accent-ink"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">{opt.label}</span>
                    <span className="block text-xs text-ink-soft">{opt.detail}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <FieldError id={visibilityErrorId} message={errors.visibility} />
        </fieldset>
      </div>
    </div>
  );
}
