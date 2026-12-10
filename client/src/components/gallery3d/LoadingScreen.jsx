// Museum-entrance loading screen over the room: exhibition title plus texture progress from drei useProgress.
import { useProgress } from '@react-three/drei';

// enabled is false when there is nothing to load (an exhibition without artworks).
export default function LoadingScreen({ title, curatorName, enabled }) {
  const { progress, active } = useProgress();
  const texturesDone = !active && progress >= 100;
  const visible = enabled && !texturesDone;
  const percent = Math.round(progress);

  return (
    <div
      className={`absolute inset-0 z-40 flex items-center justify-center bg-cream p-6 transition-opacity duration-700 ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!visible}
    >
      <div className="flex w-full max-w-xs flex-col items-center text-center">
        <p className="text-[11px] tracking-[0.35em] text-ink-soft uppercase">Virtual Gallery</p>
        <div className="my-5 h-px w-16 bg-brass" />
        <h1 className="font-serif text-3xl break-words text-ink sm:text-4xl">{title}</h1>
        {curatorName && (
          <p className="mt-2 font-serif text-lg text-ink-soft italic">Curated by {curatorName}</p>
        )}

        <div className="mt-10 h-px w-full overflow-hidden bg-cream-dark">
          <div
            className="h-full bg-ink transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-3 text-xs tracking-wide text-ink-soft">Hanging artworks · {percent}%</p>
      </div>
    </div>
  );
}
