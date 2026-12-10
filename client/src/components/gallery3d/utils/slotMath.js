// Small helpers that turn a slot (position + rotationY) into world-space vectors.
import { Vector3 } from 'three';

// Unit vector pointing from the wall into the room for a slot rotation.
export function slotNormal(rotationY) {
  return new Vector3(Math.sin(rotationY), 0, Math.cos(rotationY));
}

export function slotCenter(slot) {
  return new Vector3(...slot.position);
}
