// Tests for 3D Frame texture disposal/cache cleanup and PhotoStudio ImageBitmap + Web Worker lifecycle.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PhotoStudio from '../components/editor/PhotoStudio.jsx';
import ExhibitionTitle from '../components/gallery3d/ExhibitionTitle.jsx';
import Frame from '../components/gallery3d/Frame.jsx';
import { LABEL_FONT_URL, TITLE_FONT_URL } from '../config/gallerySettings.js';

const mockTextures = new Map();
const mockClear = vi.fn();
let shouldThrowText = false;

vi.mock('@react-three/fiber', () => ({
  useThree: (selector) => selector({ gl: { capabilities: { getMaxAnisotropy: () => 8 } } }),
}));

vi.mock('@react-three/drei', () => {
  const useTexture = (url) => {
    if (!mockTextures.has(url)) {
      mockTextures.set(url, {
        image: { width: 800, height: 600 },
        colorSpace: null,
        anisotropy: 1,
        needsUpdate: false,
        dispose: vi.fn(),
      });
    }
    return mockTextures.get(url);
  };
  useTexture.clear = (...args) => mockClear(...args);
  const Text = ({ children }) => {
    if (shouldThrowText) throw new Error('font load failed');
    return <span>{children}</span>;
  };
  return { useTexture, Text };
});

vi.mock('../components/gallery3d/FrameShell.jsx', () => ({
  default: () => <div data-testid="frame-shell" />,
}));

describe('Frame texture cleanup', () => {
  beforeEach(() => {
    mockTextures.clear();
    mockClear.mockClear();
  });

  it('disposes GPU texture and clears drei cache on URL change and unmount', () => {
    const slot = { slot: 0, position: [0, 0, 0], rotation: [0, 0, 0] };
    const theme = { artworkGlowWithoutSpots: 0.1 };
    const { rerender, unmount } = render(
      <Frame
        artwork={{ title: 'First', imageUrl: 'https://example.com/a.jpg' }}
        slot={slot}
        theme={theme}
        highlighted={false}
        featured={false}
        reducedMotion={false}
        isNarrow={false}
      />
    );

    const texA = mockTextures.get('https://example.com/a.jpg');
    expect(texA.dispose).not.toHaveBeenCalled();

    rerender(
      <Frame
        artwork={{ title: 'Updated', imageUrl: 'https://example.com/b.jpg' }}
        slot={slot}
        theme={theme}
        highlighted={false}
        featured={false}
        reducedMotion={false}
        isNarrow={false}
      />
    );

    expect(texA.dispose).toHaveBeenCalledTimes(1);
    expect(mockClear).toHaveBeenCalledWith('https://example.com/a.jpg');

    const texB = mockTextures.get('https://example.com/b.jpg');
    unmount();
    expect(texB.dispose).toHaveBeenCalledTimes(1);
    expect(mockClear).toHaveBeenCalledWith('https://example.com/b.jpg');
  });
});

describe('PhotoStudio ImageBitmap cleanup and Web Worker error handling', () => {
  let createdWorkers;
  let origWorker;
  let origCreateImageBitmap;
  let origImage;
  let origImageData;

  beforeEach(() => {
    createdWorkers = [];
    origWorker = globalThis.Worker;
    origCreateImageBitmap = window.createImageBitmap;
    origImage = globalThis.Image;
    origImageData = globalThis.ImageData;

    globalThis.Worker = class FakeWorker {
      constructor() {
        this.onmessage = null;
        this.onerror = null;
        this.onmessageerror = null;
        this.postMessage = vi.fn();
        this.terminate = vi.fn();
        createdWorkers.push(this);
      }
    };

    // Stub Image for style painting loadCorsImage
    globalThis.Image = class FakeImage {
      constructor() {
        this.naturalWidth = 64;
        this.naturalHeight = 64;
        this.width = 64;
        this.height = 64;
      }
      set src(_value) {
        Promise.resolve().then(() => this.onload?.());
      }
    };

    if (typeof globalThis.ImageData === 'undefined') {
      globalThis.ImageData = class FakeImageData {
        constructor(data, width, height) {
          this.data = data;
          this.width = width;
          this.height = height;
        }
      };
    }

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      getImageData: (_x, _y, w, h) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      }),
      putImageData: vi.fn(),
    });
  });

  afterEach(() => {
    globalThis.Worker = origWorker;
    if (origCreateImageBitmap === undefined) delete window.createImageBitmap;
    else window.createImageBitmap = origCreateImageBitmap;
    globalThis.Image = origImage;
    globalThis.ImageData = origImageData;
    vi.restoreAllMocks();
  });

  it('closes ImageBitmap after drawing, surfaces worker onerror/onmessageerror, and terminates worker on unmount', async () => {
    const closeSpy = vi.fn();
    window.createImageBitmap = vi.fn().mockResolvedValue({
      width: 400,
      height: 300,
      close: closeSpy,
    });

    const { unmount } = render(<PhotoStudio open onClose={vi.fn()} onSave={vi.fn()} />);

    expect(createdWorkers).toHaveLength(1);
    const worker = createdWorkers[0];

    const fileInput = document.querySelector('input[type="file"]');
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'sunset.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(closeSpy).toHaveBeenCalledTimes(1);
    });

    // Simulate an uncaught worker crash
    act(() => {
      worker.onerror({ message: 'Worker out of memory', preventDefault: vi.fn() });
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Worker out of memory');
    expect(screen.queryByText(/painting…/i)).not.toBeInTheDocument();

    // Simulate a message deserialization error
    act(() => {
      worker.onmessageerror();
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not read the painted image/i);

    unmount();
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });
});

describe('3D local fonts and ExhibitionTitle error isolation', () => {
  afterEach(() => {
    shouldThrowText = false;
    vi.restoreAllMocks();
  });

  it('uses self-hosted local font paths instead of external CDNs', () => {
    expect(TITLE_FONT_URL).toMatch(/^\/fonts\/.+\.woff$/);
    expect(LABEL_FONT_URL).toMatch(/^\/fonts\/.+\.woff$/);
  });

  it('hides the title instead of crashing the 3D scene if Text throws', () => {
    shouldThrowText = true;
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(
      <ExhibitionTitle title="Starry Night" curatorName="dilara" theme={{ titleColor: '#111' }} />
    );
    expect(container).toBeEmptyDOMElement();
    errSpy.mockRestore();
  });
});
