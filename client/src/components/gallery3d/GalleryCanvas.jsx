// The WebGL canvas: assembles room, lights, bench, title, framed artworks and all camera/interaction controllers.
// GalleryScene owns the state; this component only draws it.
import { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';
import Room from './Room.jsx';
import Lighting from './Lighting.jsx';
import Bench from './Bench.jsx';
import ExhibitionTitle from './ExhibitionTitle.jsx';
import Frame from './Frame.jsx';
import FrameErrorBoundary from './FrameErrorBoundary.jsx';
import MissingImageFrame from './MissingImageFrame.jsx';
import Player from './Player.jsx';
import DragLook from './DragLook.jsx';
import CameraRig from './CameraRig.jsx';
import FramePicker from './FramePicker.jsx';
import { SLOTS } from '../../config/roomLayout.js';
import { CAMERA_FOV, START_LOOK_AT, START_POSITION } from '../../config/gallerySettings.js';

function handleCreated({ camera, gl }) {
  camera.lookAt(...START_LOOK_AT);
  gl.toneMapping = NeutralToneMapping;
  gl.toneMappingExposure = 1;
}

export default function GalleryCanvas({
  items,
  theme,
  title,
  curatorName,
  isTouch,
  isNarrow,
  reducedMotion,
  mode,
  focusedSlot,
  framing,
  isLocked,
  freeWalk,
  hoveredSlot,
  mostReactedSlot,
  controlsRef,
  walkingSound,
  onLock,
  onUnlock,
  onHoverChange,
  onSelectSlot,
}) {
  const filledSlots = useMemo(() => items.map((item) => SLOTS[item.slot]), [items]);

  return (
    <Canvas
      dpr={[1, 1.5]}
      shadows={false}
      camera={{ fov: CAMERA_FOV, near: 0.05, far: 60, position: START_POSITION }}
      onCreated={handleCreated}
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={[theme.background]} />
      <Lighting theme={theme} slots={filledSlots} spotlightsEnabled={!isNarrow} />
      <Room theme={theme} isNarrow={isNarrow} />
      <Bench theme={theme} />
      {/* Text fonts load separately so the room and artworks never wait for them. */}
      <Suspense fallback={null}>
        <ExhibitionTitle title={title} curatorName={curatorName} theme={theme} />
      </Suspense>

      {items.map((item) => {
        const frameProps = {
          artwork: item.artwork,
          slot: SLOTS[item.slot],
          theme,
          highlighted: hoveredSlot === item.slot,
          featured: mostReactedSlot === item.slot,
          reducedMotion,
          isNarrow,
        };
        // Each frame owns its own Suspense + ErrorBoundary so one slow/retrying image
        // never unmounts or disposes the textures of other artworks in the room.
        return (
          <FrameErrorBoundary
            key={item.artwork.itemKey ?? item.slot}
            imageUrl={item.artwork.imageUrl}
            fallback={<MissingImageFrame {...frameProps} />}
          >
            <Suspense fallback={null}>
              <Frame {...frameProps} />
            </Suspense>
          </FrameErrorBoundary>
        );
      })}

      <Player
        active={mode === 'walk' && (isLocked || freeWalk)}
        pointerLockEnabled={!isTouch}
        controlsRef={controlsRef}
        walkingSound={walkingSound}
        onLock={onLock}
        onUnlock={onUnlock}
      />
      <DragLook enabled={mode === 'walk' && (isTouch || freeWalk)} allowMouse={freeWalk} />
      <CameraRig
        focusedSlot={focusedSlot}
        returnHome={mode === 'tourEnd'}
        framing={framing}
        walkingSound={walkingSound}
      />
      <FramePicker
        enabled={items.length > 0}
        isLocked={isLocked}
        mode={mode}
        onTargetChange={onHoverChange}
        onSelect={onSelectSlot}
      />
    </Canvas>
  );
}
