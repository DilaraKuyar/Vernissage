// Shown for any address that is not one of the app's routes.
import Button from '../components/ui/Button.jsx';

export default function NotFoundPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-20 text-center">
      <p className="font-serif text-6xl text-brass">404</p>
      <h1 className="mt-4 font-serif text-3xl text-ink">This room is empty</h1>
      <p className="mt-3 text-ink-soft">
        The page you are looking for does not exist or has moved.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button to="/">Go to the home page</Button>
        <Button to="/explore" variant="secondary">
          Explore exhibitions
        </Button>
      </div>
    </main>
  );
}
