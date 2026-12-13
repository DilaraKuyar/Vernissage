// For PhotoStudio artworks saved before editing existed (no original photo): only the title can change.
import { useState } from 'react';
import { getApiError } from '../../api/http.js';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';
import Input from '../ui/Input.jsx';
import Modal from '../ui/Modal.jsx';

const TITLE_MAX = 80;

// artwork: the photo to rename, or null (closed). onSave(artwork, title): Promise.
export default function RenamePhotoDialog({ artwork, onSave, onClose }) {
  return (
    <Modal open={Boolean(artwork)} onClose={onClose} title="Edit title">
      {/* A new form for every photo, so the field starts with that photo's title */}
      {artwork && (
        <RenameForm
          key={artwork.userArtworkId}
          artwork={artwork}
          onSave={onSave}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function RenameForm({ artwork, onSave, onClose }) {
  const [title, setTitle] = useState(artwork.title || '');
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const clean = title.trim();
    if (!clean) {
      setFieldError('Please give your painting a title');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(artwork, clean);
      onClose();
    } catch (err) {
      const apiError = getApiError(err);
      if (apiError.fieldErrors.title) setFieldError(apiError.fieldErrors.title);
      else setError(apiError.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <p className="rounded-lg bg-cream-dark/70 p-3 text-sm text-ink-soft">
        Created before editing was available — re-upload the photo to adjust its style.
      </p>
      <Input
        className="mt-4"
        label="Title"
        value={title}
        maxLength={TITLE_MAX}
        error={fieldError}
        onChange={(event) => {
          setTitle(event.target.value);
          setFieldError('');
        }}
      />
      <ErrorMessage message={error} className="mt-4" />
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          Save title
        </Button>
      </div>
    </form>
  );
}
