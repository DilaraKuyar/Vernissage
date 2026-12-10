// A simple museum bench in the middle of the room (wooden seat on two dark plinths).
import { BENCH } from '../../config/gallerySettings.js';

const LEG_WIDTH = 0.12;
const LEG_INSET = 0.25; // distance of each plinth from the bench ends

export default function Bench({ theme }) {
  const legHeight = BENCH.seatHeight - BENCH.seatThickness;
  const legX = BENCH.width / 2 - LEG_INSET;
  return (
    <group>
      <mesh position={[0, BENCH.seatHeight - BENCH.seatThickness / 2, 0]}>
        <boxGeometry args={[BENCH.width, BENCH.seatThickness, BENCH.depth]} />
        <meshStandardMaterial color={theme.benchSeat} roughness={0.55} />
      </mesh>
      {[-legX, legX].map((x) => (
        <mesh key={x} position={[x, legHeight / 2, 0]}>
          <boxGeometry args={[LEG_WIDTH, legHeight, BENCH.depth * 0.85]} />
          <meshStandardMaterial color={theme.benchBase} roughness={0.4} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}
