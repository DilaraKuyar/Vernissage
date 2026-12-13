// Short footer: names the app and says that the artworks come from The Met Open Access (CC0).
const OPEN_ACCESS_URL =
  'https://www.metmuseum.org/about-the-met/policies-and-documents/open-access';

export default function Footer() {
  return (
    <footer className="border-t border-ink/10 bg-cream-dark/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 pt-6 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-serif text-base text-ink">Vernissage</span> · a virtual gallery
        </p>
        <p>
          Artworks from{' '}
          <a
            href={OPEN_ACCESS_URL}
            target="_blank"
            rel="noreferrer"
            className="text-ink underline decoration-brass underline-offset-4 hover:decoration-2"
          >
            The Met Open Access
          </a>{' '}
          collection, free to use under CC0.
        </p>
      </div>
    </footer>
  );
}
