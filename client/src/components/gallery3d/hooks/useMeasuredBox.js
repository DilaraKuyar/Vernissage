// Measures an element's height and bottom edge (px, inside its positioned parent) and keeps them up to date.
import { useEffect, useState } from 'react';

// Returns [ref, box]: put ref on the element; box is { height, bottom }, null until the first measurement.
// paused: stop updating and keep the last box (e.g. while a panel is expanded). When the element goes away the
// last box is kept too, as the best guess for the next time it appears.
export function useMeasuredBox({ paused = false } = {}) {
  const [node, setNode] = useState(null);
  const [box, setBox] = useState(null);

  useEffect(() => {
    if (!node || paused) return undefined;
    let active = true;
    const measure = () => {
      if (!active) return;
      const height = node.offsetHeight;
      const bottom = node.offsetTop + height;
      setBox((prev) =>
        prev && prev.height === height && prev.bottom === bottom ? prev : { height, bottom }
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [node, paused]);

  return [setNode, box];
}
