// A file dropped outside a drop area would make the browser open it and leave the page (losing unsaved
// work). This stops that everywhere; drop areas such as PhotoStudio's handle the drop first themselves.
import { useEffect } from 'react';

const carriesFiles = (event) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

export function usePreventFileDrop() {
  useEffect(() => {
    function handleDragOver(event) {
      if (!carriesFiles(event) || event.defaultPrevented) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'none'; // the "not allowed" cursor
    }
    function handleDrop(event) {
      if (carriesFiles(event)) event.preventDefault();
    }
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);
}
