// The visitor-facing 3D exhibition room: owns walk/focus/tour state and layers the HTML controls over the canvas.
/*
 * Usage (e.g. in pages/ExhibitionPage.jsx):
 *   import { GalleryScene } from '../components/gallery3d/index.js';
 *   // Phones: most of the screen (4rem = the navbar's height); wider screens: a 70vh section.
 *   <div className="h-[calc(100dvh-4rem)] sm:h-[70vh]">
 *     <GalleryScene
 *       exhibition={exhibition}
 *       onExit={() => setView('list')}
 *       onReact={(itemKey, type) => reactToItem(exhibition._id, itemKey, type)}
 *       onRefresh={reloadExhibition}
 *     />
 *   </div>
 *
 * Props
 * - exhibition (required): the exhibition detail exactly as GET /api/exhibitions/:id returns it (plan section 6):
 *     { _id, title, description, roomTheme, owner: { username },
 *       items: [{ slot, wallText, artwork: { source, itemKey, metObjectId, title, artist, date, imageUrl },
 *                 reactions, myReaction }] }
 *   - each artwork hangs on item.slot (config/roomLayout.js); the info panel shows item.wallText
 *   - room colors follow exhibition.roomTheme ('white' | 'dark' | 'warm'); the visitor cannot change them
 *   - the south wall shows exhibition.title and the curator's username
 *   - item.reactions ({ moving, surprising, thoughtful }) and item.myReaction (one of those types or null)
 *     feed the info panel's reaction buttons; the artwork with the most reactions gets a brass halo, a gold
 *     leaf strip and gold sparkles (none when every total is 0 or the top is shared). Counts that rise with a
 *     refresh are shown as reactions from other visitors (brass flash and "+1").
 * - onExit (optional): called by the "Exit room" button, e.g. to switch the page to ListView or close the
 *   editor's 3D preview modal. Without it the button is hidden.
 * - onReact (optional): (itemKey, type) => Promise<{ counts: { moving, surprising, thoughtful }, myReaction }>,
 *   type is 'moving' | 'surprising' | 'thoughtful'. The page sends POST /api/exhibitions/:id/items/:itemKey/reactions
 *   (with visitorId for guests) and resolves with the response body; the same type again removes the
 *   reaction, another type replaces it. The panel updates at once and rolls back with a short message if the
 *   promise rejects. Without onReact the counts are shown but the buttons are inactive.
 * - onRefresh (optional): () => void | Promise. The page refetches GET /api/exhibitions/:id and passes the new
 *   exhibition in. Called every REACTION_REFRESH_MS (config/gallerySettings.js) while the info panel is open
 *   and the browser tab is visible, so reactions from other devices show up. Without it nothing is refreshed.
 * - onFocusChange (optional): (itemKey | null) => void, called when the info panel opens on another artwork or
 *   closes. Pages do not need it (the dev page uses it to simulate visitors); ExhibitionPage can leave it out.
 *
 * Notes
 * - Fills its parent (h-full w-full): give the parent a height, ideally the screen below the navbar on every
 *   width, e.g. h-[calc(100dvh-<navbar height>)]. On phones the info panel opens as a bottom sheet over the lower
 *   part and the camera frames the artwork in the space above it; on wide screens the side panel needs the height
 *   for its pinned reaction row. A short room (70vh) leaves only a small picture. Use dvh, not vh: dvh follows
 *   Safari's toolbars, vh is taller than the visible area while they are shown.
 * - The sheet's buttons keep clear of the iPhone home bar when the page's viewport meta has viewport-fit=cover.
 * - Fetches nothing: the page loads the exhibition and passes it in.
 * - Use useCanRender3D() to decide whether to open this or ListView first (false on phones / without WebGL).
 * - Honors the system "reduce motion" setting: no sparkle drift, breathing or button animations.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import GalleryCanvas from './GalleryCanvas.jsx';
import SceneErrorBoundary from './SceneErrorBoundary.jsx';
import LoadingScreen from './LoadingScreen.jsx';
import HelpCard from './HelpCard.jsx';
import TourControls from './TourControls.jsx';
import InfoPanel from './InfoPanel.jsx';
import TourEndCard from './TourEndCard.jsx';
import Crosshair from './Crosshair.jsx';
import StartWalkButton from './StartWalkButton.jsx';
import { useDeviceProfile } from './hooks/useDeviceProfile.js';
import { usePointerLock } from './hooks/usePointerLock.js';
import { useGuidedTour } from './hooks/useGuidedTour.js';
import { useFocusKeyboard } from './hooks/useFocusKeyboard.js';
import { useReactions } from './hooks/useReactions.js';
import { useReactionRefresh } from './hooks/useReactionRefresh.js';
import { useMeasuredBox } from './hooks/useMeasuredBox.js';
import { useWalkingSound } from './hooks/useWalkingSound.js';
import { getOrderedItems } from './utils/exhibitionItems.js';
import { getMostReactedSlot } from './utils/reactions.js';
import { SLOTS } from '../../config/roomLayout.js';
import { DEFAULT_THEME, THEMES } from '../../config/galleryThemes.js';
import { CLICK_MOVE_TOLERANCE } from '../../config/gallerySettings.js';

export default function GalleryScene({ exhibition, onExit, onReact, onRefresh, onFocusChange }) {
  // Artworks in slot order; "index" below always means a position in this list (used by previous/next and the tour).
  const orderedItems = useMemo(() => getOrderedItems(exhibition?.items), [exhibition?.items]);
  // Same list with the reaction counts to show (this visitor's unsaved clicks included).
  const { items, react, isPending, failedKey, liveIncrease } = useReactions(orderedItems, onReact);
  const mostReactedSlot = useMemo(() => getMostReactedSlot(items), [items]);
  const theme = THEMES[exhibition?.roomTheme] ?? THEMES[DEFAULT_THEME];
  const title = exhibition?.title ?? '';
  const curatorName = exhibition?.owner?.username;

  const { isTouch, isNarrow, sheetLayout, reducedMotion } = useDeviceProfile();
  const [focusedIndex, setFocusedIndex] = useState(null);
  // Phones: the info sheet starts compact; "More about this work" expands it until another artwork opens.
  const [infoExpanded, setInfoExpanded] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState(focusedIndex);
  if (expandedIndex !== focusedIndex) {
    setExpandedIndex(focusedIndex);
    setInfoExpanded(false);
  }
  const [touring, setTouring] = useState(false);
  const [hoveredSlot, setHoveredSlot] = useState(null);
  const [helpOpen, setHelpOpen] = useState(true);
  const [tourEnded, setTourEnded] = useState(false); // the tour played to its end: closing card is open
  const [soundEnabled, setSoundEnabled] = useState(true);
  const walkingSound = useWalkingSound({ enabled: soundEnabled });
  const controlsRef = useRef(null);
  const {
    isLocked,
    lockUnavailable,
    requestPointerLock,
    exitPointerLock,
    handleLock,
    handleUnlock,
  } = usePointerLock(controlsRef);
  const dragStart = useRef(null);

  // Without pointer lock (refused by the browser, e.g. inside some iframes) walking falls back to WASD + drag-to-look.
  const freeWalk = lockUnavailable && !isTouch;
  const total = items.length;
  const focusedItem = focusedIndex === null ? null : (items[focusedIndex] ?? null);
  // 'tourEnd': the closing card is open and the camera glides home; walking and picking wait until it closes.
  const mode = focusedItem ? 'focus' : tourEnded ? 'tourEnd' : 'walk';
  const focusedSlot = focusedItem ? SLOTS[focusedItem.slot] : null;

  // Phones: the camera frames the artwork between the top buttons and the compact sheet, as measured. The
  // sheet's size is frozen while it is expanded, so reading more does not move the camera.
  const [sheetRef, sheetBox] = useMeasuredBox({ paused: infoExpanded });
  const [topBarRef, topBarBox] = useMeasuredBox();
  const framing = useMemo(
    () => ({ sheet: sheetLayout, top: topBarBox?.bottom ?? 0, bottom: sheetBox?.height ?? null }),
    [sheetLayout, topBarBox, sheetBox]
  );

  // If the page passes a shorter exhibition (e.g. an artwork was removed), drop a focus that no longer exists.
  useEffect(() => {
    if (focusedIndex !== null && focusedIndex >= total) {
      setFocusedIndex(null);
      setTouring(false);
    }
  }, [focusedIndex, total]);

  // --- Focus mode ---
  const focusSlot = useCallback(
    (slot) => {
      const index = items.findIndex((item) => item.slot === slot);
      if (index === -1) return;
      exitPointerLock();
      setFocusedIndex(index);
    },
    [items, exitPointerLock]
  );

  const showPrevious = useCallback(() => {
    if (total === 0) return;
    setFocusedIndex((i) => (i === null ? 0 : (i - 1 + total) % total));
  }, [total]);

  const showNext = useCallback(() => {
    if (total === 0) return;
    setFocusedIndex((i) => (i === null ? 0 : (i + 1) % total));
  }, [total]);

  const leaveFocus = useCallback(() => {
    setTouring(false);
    setFocusedIndex(null);
  }, []);

  // The close button is a real click, so we may re-enter pointer lock right away.
  const closeAndWalk = useCallback(() => {
    leaveFocus();
    if (!isTouch && !lockUnavailable) requestPointerLock();
  }, [leaveFocus, isTouch, lockUnavailable, requestPointerLock]);

  // --- Guided tour ---
  const startTour = useCallback(() => {
    if (total === 0) return;
    exitPointerLock();
    setTourEnded(false);
    setTouring(true);
    setFocusedIndex(0);
  }, [total, exitPointerLock]);

  // The visitor stopped the tour (drag, Esc, "Stop tour"): stay on the current artwork, no closing card.
  const stopTour = useCallback(() => setTouring(false), []);

  // The tour played past its last artwork: leave focus, glide back to the start and open the closing card.
  const finishTour = useCallback(() => {
    setTouring(false);
    setFocusedIndex(null);
    setTourEnded(true);
  }, []);

  const closeTourEnd = useCallback(() => setTourEnded(false), []);

  // Opening the details during the tour stops it, so the visitor can read without the tour moving on.
  const toggleDetails = useCallback(() => {
    if (!infoExpanded) setTouring(false);
    setInfoExpanded(!infoExpanded);
  }, [infoExpanded]);

  // "Explore freely" is a real click, so on desktop we can go straight back to pointer-lock walking.
  const exploreFreely = useCallback(() => {
    setTourEnded(false);
    if (!isTouch && !lockUnavailable) requestPointerLock();
  }, [isTouch, lockUnavailable, requestPointerLock]);

  useGuidedTour({
    touring,
    focusedIndex,
    total,
    onAdvance: setFocusedIndex,
    onFinish: finishTour,
  });
  // Reactions: the panel's buttons act on the focused artwork; counts refresh while the panel is open.
  const reactToFocused = useCallback((type) => react(focusedItem, type), [react, focusedItem]);
  useReactionRefresh({ enabled: focusedItem !== null, onRefresh });
  const focusedKey = focusedItem?.artwork.itemKey ?? null;
  const focusedIncrease = focusedKey && liveIncrease?.byKey[focusedKey];

  const latestOnFocusChange = useRef(onFocusChange);
  useEffect(() => {
    latestOnFocusChange.current = onFocusChange;
  }, [onFocusChange]);
  useEffect(() => {
    latestOnFocusChange.current?.(focusedKey);
  }, [focusedKey]);

  useFocusKeyboard({
    enabled: mode === 'focus',
    touring,
    onPrevious: showPrevious,
    onNext: showNext,
    onStopTour: stopTour,
    onClose: leaveFocus,
  });

  // Dragging on the canvas during the tour means the user wants control back.
  const handleCanvasPointerDown = (event) => {
    dragStart.current = { x: event.clientX, y: event.clientY };
  };
  const handleCanvasPointerMove = (event) => {
    if (!touring || !dragStart.current || event.buttons === 0) return;
    const moved = Math.hypot(
      event.clientX - dragStart.current.x,
      event.clientY - dragStart.current.y
    );
    if (moved > CLICK_MOVE_TOLERANCE) stopTour();
  };
  const handleCanvasPointerUp = () => {
    dragStart.current = null;
  };

  const hasArtworks = total > 0;
  const showStartButton = !isTouch && !freeWalk && mode === 'walk' && !isLocked;
  const helpVariant = isTouch ? 'touch' : freeWalk ? 'dragMouse' : 'pointerLock';

  return (
    <div className="relative h-full w-full overflow-hidden bg-cream font-sans">
      <div
        className="absolute inset-0"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
      >
        <SceneErrorBoundary onExit={onExit}>
          <GalleryCanvas
            items={items}
            theme={theme}
            title={title}
            curatorName={curatorName}
            isTouch={isTouch}
            isNarrow={isNarrow}
            reducedMotion={reducedMotion}
            mode={mode}
            focusedSlot={focusedSlot}
            framing={framing}
            isLocked={isLocked}
            freeWalk={freeWalk}
            hoveredSlot={hoveredSlot}
            mostReactedSlot={mostReactedSlot}
            controlsRef={controlsRef}
            walkingSound={walkingSound}
            onLock={handleLock}
            onUnlock={handleUnlock}
            onHoverChange={setHoveredSlot}
            onSelectSlot={focusSlot}
          />
        </SceneErrorBoundary>
      </div>

      {helpOpen && !isLocked && (
        <HelpCard variant={helpVariant} onClose={() => setHelpOpen(false)} />
      )}

      {!isLocked && (
        <div
          ref={topBarRef}
          className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2 sm:flex-row sm:items-center"
        >
          <TourControls
            touring={touring}
            currentIndex={focusedIndex}
            total={total}
            disabled={!hasArtworks}
            onStart={startTour}
            onStop={stopTour}
          />
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute walking sound' : 'Unmute walking sound'}
            className="inline-flex items-center gap-1.5 border border-cream-dark bg-cream/95 px-3 py-2 text-xs tracking-wide text-ink shadow-md backdrop-blur transition hover:bg-cream-dark"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="size-3.5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3v-5Z"
              />
              {soundEnabled ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 7.2a4.2 4.2 0 0 1 0 5.6M15.8 5a7.2 7.2 0 0 1 0 10"
                />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 7.5 17 11m0-3.5L13.5 11" />
              )}
            </svg>
            {soundEnabled ? 'Sound: On' : 'Sound: Off'}
          </button>
          {/* Phones: hidden while an artwork is open (the sheet has Close), so it does not cover the frame. */}
          {onExit && !(sheetLayout && focusedItem) && (
            <button
              type="button"
              onClick={onExit}
              className="border border-cream-dark bg-cream/95 px-4 py-2 text-xs tracking-wide text-ink shadow-md backdrop-blur transition hover:bg-cream-dark"
            >
              Exit room
            </button>
          )}
        </div>
      )}

      {!hasArtworks && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex -translate-y-1/2 justify-center px-6">
          <p className="border border-cream-dark bg-cream/95 px-5 py-3 text-sm text-ink-soft shadow-md">
            This exhibition has no artworks yet.
          </p>
        </div>
      )}

      {isLocked && <Crosshair onArtwork={hoveredSlot !== null} />}
      {showStartButton && <StartWalkButton onStart={requestPointerLock} />}

      <InfoPanel
        item={focusedItem}
        index={focusedIndex ?? 0}
        total={total}
        touring={touring}
        mostReacted={focusedItem !== null && focusedItem.slot === mostReactedSlot}
        reactionPending={focusedKey !== null && isPending(focusedKey)}
        reactionFailed={focusedKey !== null && focusedKey === failedKey}
        liveIncrease={focusedIncrease ? { id: liveIncrease.id, increases: focusedIncrease } : null}
        reducedMotion={reducedMotion}
        sheet={sheetLayout}
        expanded={infoExpanded}
        sheetRef={sheetRef}
        onToggleDetails={toggleDetails}
        onReact={onReact ? reactToFocused : undefined}
        onPrevious={showPrevious}
        onNext={showNext}
        onClose={closeAndWalk}
      />

      {tourEnded && (
        <TourEndCard
          title={title}
          curatorName={curatorName}
          total={total}
          onReplay={startTour}
          onExplore={exploreFreely}
          onExit={onExit}
          onClose={closeTourEnd}
        />
      )}

      <LoadingScreen title={title} curatorName={curatorName} enabled={hasArtworks} />
    </div>
  );
}
