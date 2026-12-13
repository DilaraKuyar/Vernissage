// Loads the 3D room (three, @react-three/fiber, drei) as its own chunk the first time it is shown,
// so pages without the room do not download it. Same props as GalleryScene.
import { Suspense, lazy } from 'react';
import Spinner from '../ui/Spinner.jsx';
import SceneErrorBoundary from './SceneErrorBoundary.jsx';

const GalleryScene = lazy(() => import('./GalleryScene.jsx'));

function LoadingRoom() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-cream font-sans">
      <Spinner size="lg" label="" className="text-brass" />
      <p className="font-serif text-lg text-ink">Loading exhibition…</p>
    </div>
  );
}

export default function LazyGalleryScene(props) {
  // The boundary also catches a chunk that fails to download (offline, or an old page after a deploy)
  return (
    <div className="relative h-full w-full">
      <SceneErrorBoundary onExit={props.onExit}>
        <Suspense fallback={<LoadingRoom />}>
          <GalleryScene {...props} />
        </Suspense>
      </SceneErrorBoundary>
    </div>
  );
}
