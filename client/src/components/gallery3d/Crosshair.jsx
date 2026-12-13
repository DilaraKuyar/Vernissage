// Small center-screen crosshair shown while walking with pointer lock; grows when aiming at an artwork.
export default function Crosshair({ onArtwork }) {
  return (
    <div className="pointer-events-none absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
      <div
        className={`rounded-full border transition-all duration-150 ${
          onArtwork ? 'h-5 w-5 border-white bg-white/20' : 'h-1.5 w-1.5 border-white/80 bg-white/80'
        }`}
        style={{ boxShadow: '0 0 0 1px rgba(0,0,0,0.35)' }}
      />
      {onArtwork && (
        <p
          className="absolute top-7 left-1/2 -translate-x-1/2 text-[11px] whitespace-nowrap text-white"
          style={{ textShadow: '0 1px 2px rgba(0,0,0,0.7)' }}
        >
          Click / E: view
        </p>
      )}
    </div>
  );
}
