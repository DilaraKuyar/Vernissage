// Exhibition page (/exhibitions/:id): will show the 3D room, the list view, likes and comments.
import { useParams } from 'react-router';

export default function ExhibitionPage() {
  const { id } = useParams();

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-serif text-4xl text-ink">Exhibition</h1>
      <p className="mt-3 text-ink-soft">The 3D room for this exhibition will open here soon.</p>
      <p className="mt-2 text-sm break-all text-ink-soft/80">Exhibition id: {id}</p>
    </main>
  );
}
