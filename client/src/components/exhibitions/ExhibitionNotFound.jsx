// "Exhibition not found" screen for a missing exhibition, or one the visitor may not see or edit.
import Button from '../ui/Button.jsx';

export default function ExhibitionNotFound() {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <p className="text-xs tracking-[0.3em] text-ink-soft uppercase">404</p>
      <h1 className="mt-3 font-serif text-4xl text-ink">Exhibition not found</h1>
      <p className="mt-3 text-ink-soft">
        This exhibition doesn&apos;t exist, was deleted, or is a draft that only its curator can
        see.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button to="/explore">Explore exhibitions</Button>
        <Button to="/" variant="secondary">
          Back home
        </Button>
      </div>
    </div>
  );
}
