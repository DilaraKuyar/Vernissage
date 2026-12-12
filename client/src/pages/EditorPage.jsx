// Exhibition editor (/exhibitions/new and /exhibitions/:id/edit): will hold the drag-and-drop editor.
import { useParams } from 'react-router';

export default function EditorPage() {
  const { id } = useParams();
  const isNew = !id;

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-serif text-4xl text-ink">
        {isNew ? 'New exhibition' : 'Edit exhibition'}
      </h1>
      <p className="mt-3 text-ink-soft">
        {isNew
          ? 'The editor for a new exhibition will be here soon.'
          : 'The editor for this exhibition will be here soon.'}
      </p>
    </main>
  );
}
