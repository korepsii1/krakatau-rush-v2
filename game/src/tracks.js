// The three circuits. Each track is a closed loop of control points in world units
// (the world is 1560 x 900); trackGeometry resamples them into a smooth centreline.
// The shapes are drawn to be recognisable at a glance: a long start straight, one
// corner that punishes late braking, one hairpin, and one fast sweeper each.
//
// Krakatau Ring is the hero: a volcano island sits in its infield, the start straight
// runs along the beach, and the lap ends with a kink back onto the straight.

export const WORLD = { width: 1560, height: 900 };

export const TRACKS = [
  {
    id: 'krakatau',
    name: 'Krakatau Ring',
    tagline: 'Beach straight, volcano hairpin, S-curves — the all-rounder',
    lengthNote: '3.1 km',
    controlPoints: [
      [300, 800], [700, 800], [1100, 800], [1330, 770], [1450, 660],
      [1470, 520], [1380, 380], [1220, 260], [1030, 190], [850, 175],
      [700, 250], [560, 185], [380, 215], [220, 300], [140, 430],
      [150, 570], [230, 690], [250, 770],
    ],
  },
  {
    id: 'komodo',
    name: 'Komodo Twist',
    tagline: 'All corners, no rest — a technical track that rewards patience',
    lengthNote: '2.4 km',
    controlPoints: [
      [330, 770], [620, 770], [900, 770], [1150, 740], [1330, 650],
      [1420, 520], [1330, 400], [1150, 340], [950, 380], [820, 300],
      [640, 240], [450, 280], [330, 380], [260, 520], [300, 660],
      [260, 730],
    ],
  },
  {
    id: 'garuda',
    name: 'Garuda Sweep',
    tagline: 'Fast, flowing sweepers — carry speed and never lift',
    lengthNote: '3.6 km',
    controlPoints: [
      [280, 790], [650, 790], [1000, 790], [1300, 760], [1470, 640],
      [1480, 470], [1360, 300], [1150, 200], [880, 170], [620, 210],
      [420, 320], [300, 470], [330, 640], [250, 730],
    ],
  },
];

/** Look a track up by id; the first track is the fallback. */
export function trackById(id) {
  return TRACKS.find((track) => track.id === id) ?? TRACKS[0];
}
