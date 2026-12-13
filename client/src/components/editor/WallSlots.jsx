// The room plan seen from above: the floor in the middle and the four walls unfolded around it, with the 12
// places of config/roomLayout.js on them (numbers and positions come from there, through utils/editorState.js).
import { ROOM } from '../../config/roomLayout.js';
import { SLOTS_BY_WALL, slotOffset } from '../../utils/editorState.js';
import SlotCard from './SlotCard.jsx';

// Where each wall's cards sit in their strip: against the room, and along the wall by the slot's position.
const PLACEMENT = {
  north: (offset) => ({ left: `${offset * 100}%`, bottom: 0, transform: 'translateX(-50%)' }),
  south: (offset) => ({ left: `${offset * 100}%`, top: 0, transform: 'translateX(-50%)' }),
  west: (offset) => ({ top: `${offset * 100}%`, right: 0, transform: 'translateY(-50%)' }),
  east: (offset) => ({ top: `${offset * 100}%`, left: 0, transform: 'translateY(-50%)' }),
};

const STRIP = {
  north: 'col-start-2 row-start-1 h-[4.25rem] sm:h-[7.5rem]',
  south: 'col-start-2 row-start-3 h-[4.25rem] sm:h-[7.5rem]',
  west: 'col-start-1 row-start-2 w-12 sm:w-20',
  east: 'col-start-3 row-start-2 w-12 sm:w-20',
};

// items: { [slot]: { artwork, wallText } }; armed: an artwork waits for a tap on a place.
export default function WallSlots({ items, selectedSlot, armed, onSelectSlot }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-1.5 sm:gap-2">
      {Object.entries(SLOTS_BY_WALL).map(([wall, slots]) => (
        <ul key={wall} aria-label={`${wall} wall`} className={`relative ${STRIP[wall]}`}>
          {slots.map((slot) => (
            <li key={slot.slot} className="absolute" style={PLACEMENT[wall](slotOffset(slot))}>
              <SlotCard
                slot={slot.slot}
                item={items[slot.slot]}
                selected={selectedSlot === slot.slot}
                armed={armed}
                onSelect={onSelectSlot}
              />
            </li>
          ))}
        </ul>
      ))}
      <div
        className="relative col-start-2 row-start-2 flex items-center justify-center rounded-sm border-4 border-ink/70 bg-cream-dark/50"
        style={{ aspectRatio: `${ROOM.width} / ${ROOM.depth}` }}
      >
        <p className="text-center text-[10px] text-ink-soft sm:text-xs">
          Room seen from above
          <span className="block">
            {ROOM.width} × {ROOM.depth} m
          </span>
        </p>
        <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] tracking-widest text-ink-soft uppercase sm:text-[10px]">
          North
        </span>
      </div>
    </div>
  );
}
