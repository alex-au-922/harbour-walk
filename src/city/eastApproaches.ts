// Bay-only pedestrian spurs. Retain the street junctions and stop on the
// public side of both the collision wall and the surveyed building face.
// Coordinates are the packed x,z vertex followed by the corrected x,z.
export const eastApproaches=[
  [-826.2,431.4,-825.70,430.95], // Salisbury Road Garden
  [-813.6,563.3,-813.09,563.90], // Mody Square
  [-830,495.8,-829.25,496.82],   // Mody Road
  [-757.5,358,-758.17,357.20],  // Salisbury Road
  [-797.5,413.1,-797.91,413.48],
  [-726.8,374.3,-726.16,373.75], // Wing On Plaza service lane
  [-847.7,569,-848.12,569.39],   // Royal Garden service lane
  [-677.5,417.9,-679.55,417.48], // Centenary Garden
  [-732.8,406.3,-732.49,406.66],
  // Both halves of this short spur share the same intermediate node.
  [-680.3,328.1,-681.20,327.91],
  [-680.8,328,-681.70,327.8],
  // Keep the corner and the final approach outside the station wall.
  [-685.6,316.2,-686.18,316.46],
  [-691.8,308.6,-691.96,308.66],
  // Chatham Road South. Two door stops and the common tangent
  // of the short 484444–484451 turn along the outer wall.
  [-622.2,256.2,-622.70,255.74],
  [-614.6,291.4,-613.96,290.92],
  [-605.4,273.8,-605.20,274.06],
  // Keep the upper walk clear of a post beside the roof stair.
  [-604.5,256.3,-604.65,256.04],
] as const
