// Tunable numbers for the 3D gallery: movement, camera, framing, lighting and the guided tour (no room geometry here).

// --- Walking (Player.jsx) ---
export const EYE_HEIGHT = 1.65; // camera height in meters
export const WALK_SPEED = 2.0; // meters per second
export const RUN_MULTIPLIER = 1.9; // speed factor while Shift is held
export const WALL_MARGIN = 0.5; // closest the camera may get to a wall
export const BENCH_MARGIN = 0.35; // extra clearance around the bench
export const HEAD_BOB_AMPLITUDE = 0.025; // meters of vertical bob
export const HEAD_BOB_FREQUENCY = 8.5; // radians per second at walking speed
export const START_POSITION = [0, EYE_HEIGHT, -2.2];
export const START_LOOK_AT = [0, 1.9, 5];

// --- Drag look (DragLook.jsx) ---
export const TOUCH_LOOK_SENSITIVITY = 0.0045; // radians per dragged pixel
export const MAX_PITCH = 1.2; // radians, up/down look limit

// --- Focus & tour (CameraRig.jsx, GalleryScene.jsx) ---
export const FOCUS_DISTANCE = 2.2; // meters in front of the artwork
export const FOCUS_DURATION = 1.3; // seconds for the camera glide
export const TOUR_STOP_SECONDS = 6; // seconds spent at each artwork
export const RETURN_HOME_DURATION = 2; // seconds for the glide back to the start position when the tour ends
export const INFO_PANEL_INSET_PX = 396; // side panel width + margin; the focused artwork is centered in the remaining space
export const INFO_PANEL_SIDE_MIN_WIDTH = 640; // below this the panel is a bottom sheet (Tailwind sm)
export const INFO_SHEET_FRACTION = 0.5; // bottom sheet height as a share of the screen (matches max-h-[50vh])
export const CLICK_MOVE_TOLERANCE = 6; // pixels a press may move and still count as a click/tap

// --- Reactions (useReactions.js, useReactionRefresh.js, FrameGlow.jsx) ---
export const REACTION_REFRESH_MS = 5000; // how often counts are refreshed while the info panel is open
export const REACTION_ERROR_MS = 4000; // how long "Couldn't save your reaction" stays visible
export const FEATURED_GLOW_COLOR = '#d9a441'; // brass halo around the most-reacted artwork
export const FEATURED_GLOW_OPACITY = 0.6;
export const FEATURED_GLOW_SPREAD = 0.35; // meters the halo reaches beyond the frame
export const FEATURED_GLOW_PULSE_SECONDS = 3.5; // one slow breath of the halo

// --- Artwork framing (Frame.jsx) ---
export const MAX_ART_WIDTH = 2.2;
export const MAX_ART_HEIGHT = 1.8;
export const MAT_WIDTH = 0.08; // white passe-partout
export const FRAME_WIDTH = 0.06; // dark wood frame
export const FRAME_DEPTH = 0.05;
export const LABEL_PLATE = { width: 0.4, height: 0.16, depth: 0.01 }; // wall label next to each artwork
export const HOVER_GLOW_COLOR = '#ffd28a';
export const HOVER_GLOW_INTENSITY = 0.45;

// --- Bench (Bench.jsx, Player.jsx collision) ---
export const BENCH = { width: 2.2, depth: 0.5, seatHeight: 0.45, seatThickness: 0.08 };

// --- Spotlights (Lighting.jsx) ---
export const SPOT_ANGLE = 0.45;
export const SPOT_PENUMBRA = 0.6;
export const SPOT_OFFSET_FROM_WALL = 1.1; // how far into the room the spot hangs
export const SPOT_CEILING_GAP = 0.15; // distance below the ceiling
export const SPOT_DISTANCE = 9;
export const SPOT_DECAY = 1.5;

// --- Rendering / layout ---
export const NARROW_SCREEN_PX = 768; // below this width spotlights are off and pages open the list view
export const CAMERA_FOV = 60;
export const TITLE_FONT_URL =
  'https://cdn.jsdelivr.net/fontsource/fonts/playfair-display@latest/latin-400-normal.woff';
export const LABEL_FONT_URL =
  'https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-400-normal.woff';
