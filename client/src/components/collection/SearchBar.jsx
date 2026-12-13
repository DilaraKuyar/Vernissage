// Search box for the collection. It searches when the user stops typing (400 ms) or presses Enter.
// With allowEmpty, clearing the box searches with an empty text too (so a page can show its default results).
import { useEffect, useRef, useState } from 'react';

export default function SearchBar({
  value = '',
  onSearch,
  placeholder = 'Search the Met collection…',
  allowEmpty = false,
}) {
  const [text, setText] = useState(value);
  const lastSent = useRef(value);

  // If the value changes from outside (for example the URL), show it in the box
  useEffect(() => {
    setText(value);
    lastSent.current = value;
  }, [value]);

  // Debounce: wait 400 ms after the last key press, then search
  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed === lastSent.current) return undefined;
    // One letter is too short to search; an empty box only counts with allowEmpty
    if (trimmed.length === 1 || (!trimmed && !allowEmpty)) return undefined;
    // Clearing the box goes back at once, typing waits for a pause
    const timer = setTimeout(
      () => {
        lastSent.current = trimmed;
        onSearch(trimmed);
      },
      trimmed ? 400 : 0
    );
    return () => clearTimeout(timer);
  }, [text, onSearch, allowEmpty]);

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed && !allowEmpty) return;
    lastSent.current = trimmed;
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
        className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-neutral-900 outline-none focus:border-neutral-900"
      />
      <button
        type="submit"
        className="rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white hover:bg-neutral-700"
      >
        Search
      </button>
    </form>
  );
}
