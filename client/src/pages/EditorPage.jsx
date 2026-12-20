// Exhibition editor (/exhibitions/new and /exhibitions/:id/edit). Only the curator and admins may open an
// existing exhibition here; anyone else gets "Exhibition not found". The form sits on top, the artwork picker
// on the left and the room plan on the right (stacked on phones). Artworks (Met ones or the user's PhotoStudio
// photos) are dragged onto places (mouse or keyboard), or tapped and then a place tapped. "3D preview" opens
// the room with the editor's current state. Saving: a new exhibition is created as a draft (POST) and the
// address becomes /exhibitions/:id/edit; after that every save is a PATCH. Leaving with unsaved changes (a
// link in the app, reload or closing the tab) asks first.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useLocation, useNavigate, useParams } from 'react-router';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { createExhibition, updateExhibition } from '../api/exhibitions.js';
import { getApiError } from '../api/http.js';
import { getUserArtworkUsage, updateUserArtwork } from '../api/userArtworks.js';
import ArtworkPicker, { DragPreview } from '../components/editor/ArtworkPicker.jsx';
import { AutoArrangeBar, MovementGuide } from '../components/editor/CuratorialAssistant.jsx';
import ExhibitionForm from '../components/editor/ExhibitionForm.jsx';
import PhotoStudio from '../components/editor/PhotoStudio.jsx';
import WallSlots from '../components/editor/WallSlots.jsx';
import WallTextEditor from '../components/editor/WallTextEditor.jsx';
import ExhibitionAccessPanel from '../components/exhibitions/ExhibitionAccessPanel.jsx';
import ExhibitionNotFound from '../components/exhibitions/ExhibitionNotFound.jsx';
import { GalleryScene } from '../components/gallery3d/index.js';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Modal from '../components/ui/Modal.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { HIGHLIGHTS } from '../config/collection.js';
import { useAuth } from '../hooks/useAuth.js';
import { useCollectionSearch } from '../hooks/useCollectionSearch.js';
import { useExhibition } from '../hooks/useExhibition.js';
import { useMyArtworks } from '../hooks/useMyArtworks.js';
import {
  MOVEMENTS,
  measureItemsColors,
  suggestRoomLayout,
} from '../utils/curatorialLayout.js';
import {
  MIN_ITEMS_TO_PUBLISH,
  artworkKey,
  emptyEditor,
  fromExhibition,
  fromUserArtwork,
  placeArtwork,
  placeLabel,
  placedItems,
  removeItem,
  slotOf,
  toEditorErrors,
  toPayload,
  toPreviewExhibition,
  validateEditor,
  withoutUserArtwork,
  withUpdatedArtwork,
} from '../utils/editorState.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const ARROWS = {
  ArrowRight: { x: 1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowUp: { x: 0, y: -1 },
};

const center = (rect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

// Keyboard dragging: each arrow key jumps to the nearest place in that direction (instead of moving a few
// pixels), so the room plan can be walked with the keyboard.
function placeKeyboardCoordinates(event, { context }) {
  const direction = ARROWS[event.code];
  const { collisionRect, droppableRects, droppableContainers } = context;
  if (!direction || !collisionRect) return undefined;
  event.preventDefault();

  const from = center(collisionRect);
  let best = null;
  for (const container of droppableContainers.getEnabled()) {
    const rect = droppableRects.get(container.id);
    if (!rect) continue;
    const to = center(rect);
    const along = (to.x - from.x) * direction.x + (to.y - from.y) * direction.y;
    if (along < 4) continue; // not in that direction
    const across = Math.abs((to.x - from.x) * direction.y - (to.y - from.y) * direction.x);
    const score = along + across * 2;
    if (!best || score < best.score) best = { rect, score };
  }
  if (!best) return undefined;
  return {
    x: best.rect.left + (best.rect.width - collisionRect.width) / 2,
    y: best.rect.top + (best.rect.height - collisionRect.height) / 2,
  };
}

const titleOf = (active) => `“${active.data.current?.artwork?.title || 'Untitled'}”`;
const placeOf = (over) => placeLabel(over.data.current.slot);

const ACCESSIBILITY = {
  screenReaderInstructions: {
    draggable:
      'Press Space to pick up the artwork. Use the arrow keys to move between the places on the room ' +
      'plan, then press Space or Enter to hang it there, or Escape to cancel. You can also press Enter on ' +
      'an artwork and then on a place.',
  },
  announcements: {
    onDragStart: ({ active }) => `Picked up ${titleOf(active)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${titleOf(active)} is over ${placeOf(over)}.`
        : `${titleOf(active)} is not over a place.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${titleOf(active)} now hangs on ${placeOf(over)}.`
        : `${titleOf(active)} was dropped outside the room plan.`,
    onDragCancel: ({ active }) => `Stopped moving ${titleOf(active)}.`,
  },
};

function EditorSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true">
      <Spinner label="Loading the exhibition…" />
      <div className="h-10 w-1/2 rounded bg-cream-dark" />
      <div className="h-32 rounded-xl bg-cream-dark" />
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="h-96 rounded-xl bg-cream-dark" />
        <div className="h-96 rounded-xl bg-cream-dark" />
      </div>
    </div>
  );
}

function SaveState({ isNew, dirty, status, children }) {
  const statusText = status === 'published' ? 'Published' : 'Draft';
  const saveText = isNew ? 'Not saved yet' : dirty ? 'Unsaved changes' : 'Saved';
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft sm:text-sm">
      <span
        className={`rounded-full px-2 py-0.5 text-xs ${
          status === 'published' ? 'bg-ink text-cream' : 'border border-ink/25 text-ink'
        }`}
      >
        {statusText}
      </span>
      <span role="status" className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${isNew || dirty ? 'bg-brass' : 'bg-ink/30'}`}
        />
        {saveText}
      </span>
      {children}
    </div>
  );
}

// exhibitionId: null for a new exhibition. initial: editor state (utils/editorState.js).
function Editor({
  exhibitionId = null,
  initial,
  initialStatus = 'draft',
  initialInviteToken = null,
  initialInvitedUsers = [],
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [state, setState] = useState(initial);
  const [status, setStatus] = useState(initialStatus);
  const [inviteToken, setInviteToken] = useState(initialInviteToken);
  const [invitedUsers, setInvitedUsers] = useState(initialInvitedUsers);
  const [savedPayload, setSavedPayload] = useState(() => JSON.stringify(toPayload(initial)));
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState(location.state?.notice ?? '');
  const [busy, setBusy] = useState(null); // 'save' | 'publish' | 'unpublish' while a request runs
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [armed, setArmed] = useState(null); // artwork waiting for a tap on a place
  const [dragged, setDragged] = useState(null); // artwork under the pointer
  const [query, setQuery] = useState('');
  const [movementId, setMovementId] = useState(null);
  const [activeStrategy, setActiveStrategy] = useState(null);
  const [arranging, setArranging] = useState(false);
  const [layoutNote, setLayoutNote] = useState('');
  const [previousItems, setPreviousItems] = useState(null);
  const [pickerTab, setPickerTab] = useState('collection'); // 'collection' | 'photos'
  const [studioOpen, setStudioOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState(null); // a My photos artwork open in PhotoStudio
  const [previewOpen, setPreviewOpen] = useState(false);
  const planRef = useRef(null);
  const leavingAfterSave = useRef(false); // our own navigation after a save is not "leaving unsaved work"

  const activeMovement = useMemo(
    () => MOVEMENTS.find((m) => m.id === movementId) ?? null,
    [movementId]
  );

  const search = useCollectionSearch(
    query
      ? { q: query, departmentId: activeMovement?.departmentId || '', limit: 12 }
      : activeMovement
        ? { q: activeMovement.query, departmentId: activeMovement.departmentId, limit: 12 }
        : { ...HIGHLIGHTS, limit: 12 }
  );
  const myPhotos = useMyArtworks(user?.username);

  const payload = useMemo(() => toPayload(state), [state]);
  const isNew = exhibitionId === null;
  const savedTitle = useMemo(() => JSON.parse(savedPayload).title, [savedPayload]);
  useDocumentTitle(isNew ? 'New exhibition' : `Edit “${savedTitle || 'Untitled'}”`);
  const dirty = isNew || JSON.stringify(payload) !== savedPayload;
  const placed = placedItems(state.items);
  const count = placed.length;
  const published = status === 'published';
  const tooFewToPublish = count < MIN_ITEMS_TO_PUBLISH;

  // Leaving the page with unsaved work asks first: the browser's own dialog for a reload or closing the tab,
  // ours (below) for links inside the app
  const hasWork = !isNew || count > 0 || state.title.trim() || state.description.trim();
  const unsaved = Boolean(dirty && hasWork);
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = ''; // older browsers show the dialog only with this
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);
  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }) =>
        unsaved && !leavingAfterSave.current && currentLocation.pathname !== nextLocation.pathname,
      [unsaved]
    )
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Space picks up; Enter stays a click, which arms the artwork for tap-to-place
    useSensor(KeyboardSensor, {
      coordinateGetter: placeKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    })
  );

  const setField = useCallback((field, value) => {
    setState((old) => ({ ...old, [field]: value }));
    setErrors(({ [field]: _removed, ...rest }) => rest);
  }, []);

  const clearWallTextErrors = () =>
    setErrors((old) =>
      Object.fromEntries(Object.entries(old).filter(([key]) => !key.startsWith('wallText.')))
    );

  const handleSearchChange = useCallback(
    (nextQuery) => {
      setQuery(nextQuery);
      if (activeMovement && nextQuery !== activeMovement.query) {
        setMovementId(null);
      }
    },
    [activeMovement]
  );

  function handleSelectMovement(movement) {
    setMovementId(movement.id);
    setQuery(movement.query);
    setPickerTab('collection');
    // For a fresh empty exhibition, also apply the movement's natural room atmosphere right away
    if (isNew && count === 0) {
      setField('roomTheme', movement.roomTheme);
    }
  }

  function handleClearMovement() {
    setMovementId(null);
    setQuery('');
  }

  async function handleAutoFillMovement() {
    if (!activeMovement || search.items.length < 2 || arranging) return;
    const picks = search.items.slice(0, 6);
    const seedItems = {};
    picks.forEach((artwork, index) => {
      seedItems[index] = { artwork, wallText: '' };
    });

    const snapshot = state.items;
    const strategy = activeMovement.recommendedStrategy || 'focal';
    setArranging(true);
    try {
      const colorsByKey = strategy === 'color' ? await measureItemsColors(seedItems) : {};
      const { items: arranged, summary } = suggestRoomLayout(seedItems, strategy, {
        coverMetObjectId: picks[0]?.metObjectId ?? null,
        colorsByKey,
      });
      setPreviousItems(snapshot);
      setActiveStrategy(strategy);
      setState((old) => ({
        ...old,
        roomTheme: activeMovement.roomTheme,
        items: arranged,
      }));
      setSelectedSlot(null);
      setLayoutNote(`${activeMovement.label}: ${summary}`);
      clearWallTextErrors();
    } finally {
      setArranging(false);
    }
  }

  async function handleAutoArrange(strategy) {
    if (count < 2 || arranging) return;
    const snapshot = state.items;
    const selectedArtworkKey =
      selectedSlot !== null && state.items[selectedSlot]
        ? artworkKey(state.items[selectedSlot].artwork)
        : null;

    setArranging(true);
    try {
      const colorsByKey = strategy === 'color' ? await measureItemsColors(snapshot) : {};
      const { items: arranged, summary } = suggestRoomLayout(snapshot, strategy, {
        coverMetObjectId: state.coverMetObjectId,
        colorsByKey,
      });
      setPreviousItems(snapshot);
      setActiveStrategy(strategy);
      setState((old) => ({ ...old, items: arranged }));
      if (selectedArtworkKey) {
        setSelectedSlot(slotOf(arranged, selectedArtworkKey));
      }
      setLayoutNote(summary);
      clearWallTextErrors();
    } finally {
      setArranging(false);
    }
  }

  function handleUndoArrange() {
    if (!previousItems) return;
    setState((old) => ({ ...old, items: previousItems }));
    setPreviousItems(null);
    setActiveStrategy(null);
    setLayoutNote('Restored your previous wall arrangement.');
  }

  function hang(artwork, slot) {
    setState((old) => ({ ...old, items: placeArtwork(old.items, artwork, slot) }));
    setSelectedSlot(slot);
    setArmed(null);
    clearWallTextErrors();
    setErrors(({ items: _removed, ...rest }) => rest);
  }

  function handlePick(artwork) {
    const key = artworkKey(artwork);
    setArmed((old) => (old && artworkKey(old) === key ? null : artwork));
  }

  function handleSelectSlot(slot) {
    if (armed) hang(armed, slot);
    else setSelectedSlot(slot);
  }

  function handleRemove(slot) {
    const removed = state.items[slot];
    setState((old) => ({ ...old, items: removeItem(old.items, slot) }));
    if (removed && armed && artworkKey(armed) === artworkKey(removed.artwork)) setArmed(null);
    clearWallTextErrors();
  }

  function handleWallText(slot, text) {
    setState((old) => ({
      ...old,
      items: { ...old.items, [slot]: { ...old.items[slot], wallText: text } },
    }));
    setErrors(({ [`wallText.${slot}`]: _removed, ...rest }) => rest);
  }

  // An edited photo keeps its id: the list and every place it hangs here show the new version at once
  // (its image address has a new ?v=, so the browser and the 3D preview load the new picture)
  function showEditedPhoto(saved) {
    const artwork = fromUserArtwork(saved, user?.username);
    myPhotos.replace(artwork);
    setState((old) => ({ ...old, items: withUpdatedArtwork(old.items, artwork) }));
    if (armed?.userArtworkId === artwork.userArtworkId) setArmed(artwork);
  }

  async function handleRenamePhoto(artwork, title) {
    showEditedPhoto(await updateUserArtwork(artwork.userArtworkId, { title }));
  }

  function closeStudio() {
    setStudioOpen(false);
    setEditingPhoto(null);
  }

  // A new photo saved in PhotoStudio waits for a tap on a place (it can also be dragged from My photos)
  function handlePhotoSaved(saved) {
    if (editingPhoto) {
      showEditedPhoto(saved);
      closeStudio();
      return;
    }
    const artwork = fromUserArtwork(saved, user?.username);
    setStudioOpen(false);
    myPhotos.add(artwork);
    setPickerTab('photos');
    setSelectedSlot(null);
    setArmed(artwork);
  }

  // The server also takes the photo off every exhibition's walls, so it leaves this one and its saved state.
  // If that leaves this published exhibition with too few artworks, the server makes it a draft again.
  async function handleDeletePhoto(artwork) {
    await myPhotos.remove(artwork.userArtworkId);
    const key = artworkKey(artwork);
    const slot = slotOf(state.items, key);
    if (slot !== null) setState((old) => ({ ...old, items: removeItem(old.items, slot) }));
    const saved = JSON.parse(savedPayload);
    const savedAfter = withoutUserArtwork(saved, artwork.userArtworkId);
    setSavedPayload(JSON.stringify(savedAfter));
    const wasHere = savedAfter.items.length < saved.items.length;
    if (published && wasHere && savedAfter.items.length < MIN_ITEMS_TO_PUBLISH) {
      setStatus('draft');
    }
    if (armed && artworkKey(armed) === key) setArmed(null);
  }

  function handleDragEnd({ active, over }) {
    setDragged(null);
    if (over) hang(active.data.current.artwork, over.data.current.slot);
  }

  async function save(action) {
    const clientErrors = validateEditor(state);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setSaveError('');
      return;
    }
    const nextStatus = { publish: 'published', unpublish: 'draft' }[action];
    setBusy(action);
    setSaveError('');
    setErrors({});

    try {
      if (isNew) {
        const { coverMetObjectId, ...fields } = payload;
        const created = await createExhibition(fields);
        // The create endpoint takes no cover or status: those follow in a second request
        const followUp = {};
        if (coverMetObjectId !== null && coverMetObjectId !== created.coverMetObjectId) {
          followUp.coverMetObjectId = coverMetObjectId;
        }
        if (nextStatus === 'published') followUp.status = 'published';
        let notice = '';
        if (Object.keys(followUp).length > 0) {
          try {
            await updateExhibition(created._id, followUp);
          } catch (err) {
            notice = `Saved as a draft, but the last step failed: ${getApiError(err).message}`;
          }
        }
        leavingAfterSave.current = true;
        if (nextStatus === 'published' && !notice) navigate(`/exhibitions/${created._id}`);
        else navigate(`/exhibitions/${created._id}/edit`, { replace: true, state: { notice } });
        return;
      }

      const result = await updateExhibition(
        exhibitionId,
        nextStatus ? { ...payload, status: nextStatus } : payload
      );
      if (nextStatus === 'published') {
        leavingAfterSave.current = true;
        navigate(`/exhibitions/${exhibitionId}`);
        return;
      }
      setStatus(result.status);
      if (result.inviteToken !== undefined) setInviteToken(result.inviteToken);
      setSavedPayload(JSON.stringify(payload));
    } catch (err) {
      const apiError = getApiError(err);
      const fieldErrors = toEditorErrors(apiError.fieldErrors, payload);
      setErrors(fieldErrors);
      setSaveError(Object.keys(fieldErrors).length > 0 ? '' : apiError.message);
    } finally {
      setBusy(null);
    }
  }

  const slotOfKey = useCallback((key) => slotOf(state.items, key), [state.items]);
  const coverOptions = placed.filter((item) => item.artwork.source === 'met');
  const selectedItem = selectedSlot === null ? undefined : state.items[selectedSlot];
  const movingSelected =
    Boolean(armed && selectedItem) && artworkKey(armed) === artworkKey(selectedItem.artwork);
  const publishHint = published
    ? tooFewToPublish && `A published exhibition needs at least ${MIN_ITEMS_TO_PUBLISH} artworks.`
    : tooFewToPublish &&
      `Add at least ${MIN_ITEMS_TO_PUBLISH} artworks to publish (${count}/${MIN_ITEMS_TO_PUBLISH} placed).`;

  return (
    <DndContext
      sensors={sensors}
      accessibility={ACCESSIBILITY}
      onDragStart={({ active }) => {
        setDragged(active.data.current.artwork);
        setArmed(null);
      }}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragged(null)}
    >
      <div className="sticky top-16 z-20 -mx-4 border-b border-ink/10 bg-cream/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="font-serif text-xl whitespace-nowrap text-ink sm:text-3xl">
            {isNew ? 'New exhibition' : 'Edit exhibition'}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPreviewOpen(true)}
              disabled={count === 0}
              title={count === 0 ? 'Place an artwork to preview the room' : undefined}
            >
              {/* Shorter labels on phones keep the buttons on one row */}
              <span className="sm:hidden">Preview</span>
              <span className="hidden sm:inline">3D preview</span>
            </Button>
            {!isNew && (
              <Button variant="ghost" size="sm" to={`/exhibitions/${exhibitionId}`}>
                View
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => save('save')}
              loading={busy === 'save'}
              disabled={Boolean(busy) || (published && tooFewToPublish)}
              aria-describedby={publishHint ? 'editor-publish-hint' : undefined}
            >
              {published ? (
                <>
                  <span className="sm:hidden">Save</span>
                  <span className="hidden sm:inline">Save changes</span>
                </>
              ) : (
                'Save draft'
              )}
            </Button>
            {published ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => save('unpublish')}
                loading={busy === 'unpublish'}
                disabled={Boolean(busy)}
              >
                Unpublish
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => save('publish')}
                loading={busy === 'publish'}
                disabled={Boolean(busy) || tooFewToPublish}
                aria-describedby={publishHint ? 'editor-publish-hint' : undefined}
              >
                Publish
              </Button>
            )}
          </div>
        </div>
        <SaveState isNew={isNew} dirty={dirty} status={status}>
          {publishHint && <span id="editor-publish-hint">{publishHint}</span>}
        </SaveState>
      </div>

      {/* Field errors show under their fields; this box points to them while any is left */}
      <ErrorMessage
        message={
          saveError ||
          (Object.keys(errors).length > 0 &&
            'Some fields need a fix before saving. See the messages below.')
        }
        className="mt-4"
      />

      <section aria-labelledby="editor-details" className="mt-6">
        <h2 id="editor-details" className="sr-only">
          Exhibition details
        </h2>
        <ExhibitionForm
          values={state}
          coverOptions={coverOptions}
          errors={errors}
          onChange={setField}
        />
        <ExhibitionAccessPanel
          exhibitionId={exhibitionId}
          visibility={state.visibility}
          status={status}
          title={state.title}
          inviteToken={inviteToken}
          invitedUsers={invitedUsers}
          onInviteTokenChange={setInviteToken}
          onInvitedUsersChange={setInvitedUsers}
        />
      </section>

      <MovementGuide
        activeId={movementId}
        roomTheme={state.roomTheme}
        canAutoFill={search.items.length >= 2 && !search.loading}
        autoFillLoading={search.loading || arranging}
        onSelect={handleSelectMovement}
        onApplyTheme={(theme) => setField('roomTheme', theme)}
        onAutoFill={handleAutoFillMovement}
        onClear={handleClearMovement}
      />

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
        <section aria-labelledby="editor-picker">
          <h2 id="editor-picker" className="mb-3 font-serif text-2xl text-ink">
            Artworks
          </h2>
          <ArtworkPicker
            search={{ ...search, query, onSearch: handleSearchChange }}
            photos={{
              items: myPhotos.items,
              max: myPhotos.max,
              loading: myPhotos.loading,
              error: myPhotos.error,
              onRetry: myPhotos.reload,
            }}
            tab={pickerTab}
            onTabChange={setPickerTab}
            slotOfKey={slotOfKey}
            armedKey={armed ? artworkKey(armed) : null}
            onPick={handlePick}
            onUpload={() => setStudioOpen(true)}
            loadPhotoUsage={(artwork) => getUserArtworkUsage(artwork.userArtworkId)}
            onDeletePhoto={handleDeletePhoto}
            onEditPhoto={(artwork) => {
              setEditingPhoto(artwork);
              setStudioOpen(true);
            }}
            onRenamePhoto={handleRenamePhoto}
          />
        </section>

        <section ref={planRef} aria-labelledby="editor-plan" className="scroll-mt-48">
          <h2 id="editor-plan" className="font-serif text-2xl text-ink">
            Room plan
          </h2>
          <p className="mt-1 mb-4 text-sm text-ink-soft">
            {count} of 12 places filled. Drag artworks onto the walls; drag one onto another to swap
            them.
          </p>
          <AutoArrangeBar
            count={count}
            activeStrategy={activeStrategy}
            recommendedStrategy={activeMovement?.recommendedStrategy ?? null}
            busy={arranging}
            note={layoutNote}
            canUndo={Boolean(previousItems)}
            onArrange={handleAutoArrange}
            onUndo={handleUndoArrange}
          />
          {errors.items && <p className="mb-3 text-sm text-red-700">{errors.items}</p>}
          <WallSlots
            items={state.items}
            selectedSlot={selectedSlot}
            armed={Boolean(armed)}
            onSelectSlot={handleSelectSlot}
          />
          <div className="mt-6">
            <WallTextEditor
              slot={selectedSlot}
              item={selectedItem}
              error={selectedSlot === null ? undefined : errors[`wallText.${selectedSlot}`]}
              moving={movingSelected}
              onChangeText={handleWallText}
              onMove={() => setArmed(movingSelected ? null : selectedItem.artwork)}
              onRemove={handleRemove}
            />
          </div>
        </section>
      </div>

      {/* Tap-to-place: on phones the plan is further down, so the hint stays at the bottom of the screen */}
      {armed && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-brass/50 bg-cream/95 px-4 py-3 shadow-2xl backdrop-blur lg:inset-x-auto lg:right-6 lg:bottom-6 lg:max-w-sm lg:rounded-xl lg:border"
        >
          <p className="text-sm text-ink">
            Tap a place on the plan to hang{' '}
            <span className="font-medium">“{armed.title || 'Untitled'}”</span>.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              className="lg:hidden"
              onClick={() => planRef.current?.scrollIntoView({ behavior: 'smooth' })}
            >
              Show plan
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setArmed(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <PhotoStudio
        open={studioOpen}
        onClose={closeStudio}
        onSave={handlePhotoSaved}
        editArtwork={editingPhoto}
        saveLabel={editingPhoto ? 'Save changes' : 'Save and hang'}
      />

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="3D preview" fullScreen>
        {previewOpen && (
          <GalleryScene
            exhibition={toPreviewExhibition(state, {
              id: exhibitionId ?? 'preview',
              username: user?.username,
            })}
            onExit={() => setPreviewOpen(false)}
          />
        )}
      </Modal>

      <Modal
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Leave without saving?"
      >
        <p className="text-ink-soft">
          This exhibition has changes that are not saved yet. If you leave now, they will be lost.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => blocker.reset?.()}>
            Stay and keep editing
          </Button>
          <Button variant="danger" onClick={() => blocker.proceed?.()}>
            Leave without saving
          </Button>
        </div>
      </Modal>

      <DragOverlay dropAnimation={null}>
        {dragged ? <DragPreview artwork={dragged} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

// Someone else's exhibition that the visitor may see (it is published) but not change. A draft of someone
// else stays "not found" (the server answers 404), so its existence never leaks.
function NotYourExhibition({ exhibition }) {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <p className="text-xs tracking-[0.3em] text-ink-soft uppercase">Not yours</p>
      <h1 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">
        You can only edit your own exhibitions.
      </h1>
      <p className="mt-3 text-ink-soft">
        “{exhibition.title}” was curated by {exhibition.owner?.username ?? 'someone else'}. You can
        still visit it, or start an exhibition of your own.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button to={`/exhibitions/${exhibition._id}`}>Visit the exhibition</Button>
        <Button to="/exhibitions/new" variant="secondary">
          New exhibition
        </Button>
      </div>
    </div>
  );
}

function ExistingExhibitionEditor({ id }) {
  const { exhibition, loading, error, notFound, reload } = useExhibition(id);
  const showsEditor = Boolean(exhibition?.canEdit) && !notFound && !error;
  const notYours = Boolean(exhibition) && !exhibition.canEdit;
  // The editor sets its own title once it is on screen
  useDocumentTitle(
    showsEditor
      ? null
      : notFound
        ? 'Exhibition not found'
        : notYours
          ? "Can't edit this exhibition"
          : 'Edit exhibition'
  );

  if (notFound) return <ExhibitionNotFound />;
  if (notYours) return <NotYourExhibition exhibition={exhibition} />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;
  if (loading || !exhibition) return <EditorSkeleton />;
  return (
    <Editor
      exhibitionId={id}
      initial={fromExhibition(exhibition)}
      initialStatus={exhibition.status}
      initialInviteToken={exhibition.inviteToken ?? null}
      initialInvitedUsers={exhibition.invitedUsers ?? []}
    />
  );
}

export default function EditorPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const defaultVisibility = user?.settings?.defaultExhibitionVisibility ?? 'public';

  return (
    <main className="mx-auto max-w-6xl px-4 pt-2 pb-32 lg:pb-12">
      {id ? (
        <ExistingExhibitionEditor key={id} id={id} />
      ) : (
        <Editor key="new" initial={{ ...emptyEditor(), visibility: defaultVisibility }} />
      )}
    </main>
  );
}
