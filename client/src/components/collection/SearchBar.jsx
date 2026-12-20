// Search box for the collection. It searches when the user stops typing (400 ms) or presses Enter.
// With allowEmpty, clearing the box searches with an empty text too (so a page can show its default results).
import { useEffect, useState } from 'react';
import Button from '../ui/Button.jsx';

export default function SearchBar({
  value = '',
  onSearch,
  placeholder = 'Search the Met collection…',
  allowEmpty = false,
}) {
  const [text, setText] = useState(value);
  const [shownValue, setShownValue] = useState(value);

  // Sync cleanly when value changes from outside (URL or movement preset) before effects run,
  // avoiding a stale-text debounce call that would clear the external update.
  if (value !== shownValue) {
    setShownValue(value);
    setText(value);
  }

  // Debounce: wait 400 ms after the last key press, then search
  useEffect(() => {
    const trimmed = text.trim();
    const current = (value || '').trim();
    if (trimmed === current) return undefined;
    // One letter is too short to search; an empty box only counts with allowEmpty
    if (trimmed.length === 1 || (!trimmed && !allowEmpty)) return undefined;
    // Clearing the box goes back at once, typing waits for a pause
    const timer = setTimeout(() => onSearch(trimmed), trimmed ? 400 : 0);
    return () => clearTimeout(timer);
  }, [text, value, onSearch, allowEmpty]);

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed && !allowEmpty) return;
    onSearch(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} role="search" className="flex w-full gap-2">
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label="Search artworks"
        maxLength={100}
        className="min-w-0 flex-1 rounded-lg border border-ink/20 bg-cream px-4 py-2 text-base text-ink placeholder:text-ink-soft/60 focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass"
      />
      <Button type="submit">Search</Button>
    </form>
  );
}
