// My exhibitions page (/me): will list my drafts and published exhibitions with edit and delete.
import Button from '../components/ui/Button.jsx';

export default function MyExhibitionsPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-4xl text-ink">My exhibitions</h1>
        <Button to="/exhibitions/new">New exhibition</Button>
      </div>
      <p className="mt-3 text-ink-soft">
        Your drafts and published exhibitions will be listed here soon.
      </p>
    </main>
  );
}
