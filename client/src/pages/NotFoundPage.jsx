// Shown for any address that is not one of the app's routes, and by pages whose item does not exist
// (for example an unknown curator), with their own title and message.
import Button from '../components/ui/Button.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function NotFoundPage({
  title = 'This room is empty',
  message = 'The page you are looking for does not exist or has moved.',
  documentTitle = 'Not found',
}) {
  useDocumentTitle(documentTitle);
  return (
    <main className="mx-auto max-w-2xl px-4 py-20 text-center">
      <p className="font-serif text-6xl text-brass">404</p>
      <h1 className="mt-4 font-serif text-3xl text-ink">{title}</h1>
      <p className="mt-3 text-ink-soft">{message}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button to="/">Go to the home page</Button>
        <Button to="/explore" variant="secondary">
          Explore exhibitions
        </Button>
      </div>
    </main>
  );
}
