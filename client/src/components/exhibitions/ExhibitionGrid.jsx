// Grid of exhibition cards with the three data states: skeleton cards, an error with "Try again", empty.
import ErrorMessage from '../ui/ErrorMessage.jsx';
import ExhibitionCard, { ExhibitionCardSkeleton } from './ExhibitionCard.jsx';

// exhibitions: null until the first answer arrives (then the skeletons show)
// empty: what to show when the list is empty
// renderActions(exhibition): optional controls under each card
export default function ExhibitionGrid({
  exhibitions,
  loading = false,
  error = '',
  onRetry,
  empty = null,
  skeletonCount = 6,
  showStatus = false,
  showCurator = true,
  renderActions,
  columns = 'sm:grid-cols-2 lg:grid-cols-3',
  className = '',
}) {
  const gridClass = `grid gap-6 ${columns} ${className}`;

  if (error) return <ErrorMessage message={error} onRetry={onRetry} className={className} />;

  if (!exhibitions) {
    return (
      <div className={gridClass} aria-busy="true">
        <span className="sr-only" role="status">
          Loading exhibitions…
        </span>
        {Array.from({ length: skeletonCount }, (_, i) => (
          <ExhibitionCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (exhibitions.length === 0) return <div className={className}>{empty}</div>;

  // While new results load, the old ones stay visible but faded
  return (
    <ul
      className={`${gridClass} transition-opacity ${loading ? 'opacity-60' : ''}`}
      aria-busy={loading || undefined}
    >
      {exhibitions.map((exhibition) => (
        <li key={exhibition._id} className="flex">
          <ExhibitionCard exhibition={exhibition} showStatus={showStatus} showCurator={showCurator}>
            {renderActions?.(exhibition)}
          </ExhibitionCard>
        </li>
      ))}
    </ul>
  );
}
