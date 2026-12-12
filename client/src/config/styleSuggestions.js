// Six famous public domain paintings from the Met that users can pick as a style in PhotoStudio.
export const STYLE_SUGGESTIONS = [
  { metObjectId: 436524, title: 'Sunflowers', artist: 'Vincent van Gogh' },
  { metObjectId: 436535, title: 'Wheat Field with Cypresses', artist: 'Vincent van Gogh' },
  { metObjectId: 45434, title: 'The Great Wave', artist: 'Katsushika Hokusai' },
  { metObjectId: 437881, title: 'Young Woman with a Water Pitcher', artist: 'Johannes Vermeer' },
  { metObjectId: 435868, title: 'The Card Players', artist: 'Paul Cézanne' },
  { metObjectId: 437394, title: 'Aristotle with a Bust of Homer', artist: 'Rembrandt' },
];

// Starting values of the three sliders
export const DEFAULT_PAINT_OPTIONS = {
  colorStrength: 0.8, // 0 to 1 (how much of the painting's colors we use)
  brushSize: 4, // Kuwahara radius, 2 to 6 pixels
  grain: 0.3, // 0 to 1 (canvas texture)
};
