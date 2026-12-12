// Room size and the 12 artwork slots (plan section 10); the single source of truth for room dimensions and slot coordinates.
// Units are meters, room center is (0, 0, 0), floor is y = 0. Slots run clockwise: north -> east -> south -> west.
// position = center of the artwork, rotationY = direction the artwork faces (into the room).
export const ROOM = { width: 16, depth: 10, height: 4.5 };

// prettier-ignore
export const SLOTS = [
  { slot: 0,  position: [-6,    1.6, -4.95], rotationY: 0 },            // north wall
  { slot: 1,  position: [-2,    1.6, -4.95], rotationY: 0 },
  { slot: 2,  position: [ 2,    1.6, -4.95], rotationY: 0 },
  { slot: 3,  position: [ 6,    1.6, -4.95], rotationY: 0 },
  { slot: 4,  position: [ 7.95, 1.6, -2.5 ], rotationY: -Math.PI / 2 }, // east wall
  { slot: 5,  position: [ 7.95, 1.6,  2.5 ], rotationY: -Math.PI / 2 },
  { slot: 6,  position: [ 6,    1.6,  4.95], rotationY: Math.PI },      // south wall
  { slot: 7,  position: [ 2,    1.6,  4.95], rotationY: Math.PI },
  { slot: 8,  position: [-2,    1.6,  4.95], rotationY: Math.PI },
  { slot: 9,  position: [-6,    1.6,  4.95], rotationY: Math.PI },
  { slot: 10, position: [-7.95, 1.6,  2.5 ], rotationY: Math.PI / 2 },  // west wall
  { slot: 11, position: [-7.95, 1.6, -2.5 ], rotationY: Math.PI / 2 },
];
