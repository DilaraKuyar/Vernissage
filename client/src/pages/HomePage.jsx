// Home page (/): a short welcome for now; featured and popular exhibitions come in a later task.
import Button from '../components/ui/Button.jsx';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <p className="text-sm font-medium tracking-[0.2em] text-brass uppercase">A virtual gallery</p>
      <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight text-ink sm:text-6xl">
        Curate your own exhibition from The Met's collection.
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-ink-soft">
        Choose artworks, hang them on the walls of a 3D room and invite others to walk through it.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button to="/explore" size="lg">
          Explore exhibitions
        </Button>
        <Button to="/collection" size="lg" variant="secondary">
          Browse the collection
        </Button>
      </div>
    </main>
  );
}
