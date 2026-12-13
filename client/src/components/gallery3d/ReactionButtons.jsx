// The info panel's reaction row: an inviting question and three buttons (Moving, Surprising, Thoughtful) with
// their counts; the visitor's own reaction is shown pressed.
import { useId } from 'react';
import ReactionButton from './ReactionButton.jsx';
import { BulbIcon, HeartIcon, SparkleIcon } from './ReactionIcons.jsx';
import { REACTION_TYPES } from './utils/reactions.js';

const BUTTONS = {
  moving: { label: 'Moving', Icon: HeartIcon },
  surprising: { label: 'Surprising', Icon: SparkleIcon },
  thoughtful: { label: 'Thoughtful', Icon: BulbIcon },
};

// onReact(type) is undefined when the page cannot save reactions: counts still show, the buttons are inactive.
// pending: a click on this artwork is being saved (further clicks wait); failed: the last click was rolled back.
// liveIncrease: { id, increases: { [type]: n } } when the latest refresh raised this artwork's counts, else null.
// compact: tighter spacing for the phone bottom sheet. The info panel places the row (it has no outer margin).
// Render with key={itemKey} so each artwork starts fresh (and the buttons shine once when it opens).
export default function ReactionButtons({
  reactions,
  myReaction,
  pending,
  failed,
  onReact,
  liveIncrease,
  reducedMotion,
  compact = false,
}) {
  const questionId = useId();
  const interactive = Boolean(onReact);

  return (
    <div>
      <p id={questionId} className={`font-serif text-ink ${compact ? 'text-sm' : 'text-[15px]'}`}>
        How does this piece make you feel?
      </p>
      <div
        className={`grid grid-cols-3 gap-2 ${compact ? 'mt-2' : 'mt-3'}`}
        role="group"
        aria-labelledby={questionId}
        aria-busy={pending}
      >
        {REACTION_TYPES.map((type, index) => (
          <ReactionButton
            key={type}
            type={type}
            label={BUTTONS[type].label}
            Icon={BUTTONS[type].Icon}
            count={reactions[type]}
            pressed={myReaction === type}
            interactive={interactive}
            pending={pending}
            onReact={onReact}
            index={index}
            liveId={liveIncrease?.id ?? 0}
            liveAmount={liveIncrease?.increases[type] ?? 0}
            reducedMotion={reducedMotion}
          />
        ))}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          Couldn't save your reaction
        </p>
      )}
    </div>
  );
}
