import type {Barriers} from './barriers.ts'

type Plan=[number,number]

// Return the exposed side of the north kiosk and the cut stone pier to
// their measured opposite faces. The walking and drawing edges coincide.
export const kioskReturn:Plan[]=[[-9.211,138.80],[-9.015,135.91]]
export const pierReturn:Plan[]=[[-6.955,138.80],[-7.205,139.012],[-7.449,139.695]]

// Horizontal sections of the fitted survey meshes. Only the existing faces
// are solid. Do not extend the lower guards into the gallery above them.
export function heritageSides(m:Barriers){
  function edge(bottom:number,top:number,half:number,...line:Plan[]){
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i]
      m.span(x,z,0,u,v,0,half,bottom,top)
    }
  }
  // B355381731702063A0. The upper podium has a continuous stone
  // parapet facing the lift. Its inner cheek turns twice at the south end.
  edge(14.90,16.312,.019,[-32.981,151.496],[-27.392,146.019],[-27.044,145.676],
    [-28.582,144.048])
  // At the tree end, a low stone kerb returns to the taller parapet.
  // Preserve the narrow entrance between the two upright sections.
  edge(14.90,16.19,.018,[-26.388,153.677],[-26.062,153.945],[-25.825,154.593])
  edge(14.90,15.142,.018,[-27.229,155.644],[-27.159,155.903],[-27.013,156.412])
  edge(14.90,16.312,.019,[-27.156,156.451],[-26.805,156.377])
  // Inner corner of the escalator lobby and the stair-side masonry
  // below the high parapet. Leave the upper walk entirely independent.
  edge(8.30,14.61,.018,[-28.544,132.032],[-28.73,132.806],[-28.59,132.85])
  edge(8.81,11.934,.018,[-30.529,141.326],[-30.032,142.378],[-29.548,143.31],[-28.929,144.284])
  edge(10.68,13.25,.018,[-28.195,146.025],[-27.766,145.605],[-27.379,146.018],
    [-26.262,146.927])

  // B355381731702063A0. The southern side of the tree well under the gallery,
  // then the masonry return beside the first descending Time Ball Tower step.
  // The full round core is enclosed below 8.16 m. Keep map arrivals out
  // of its interior too. The faceted southeast toe projects past the core.
  m.span(-32.78,157.6,0,-32.78,157.6,0,6.05,3.27,8.16)
  edge(3.27,8.16,.015,[-34.282,151.592],[-33.766,151.481],[-33.621,151.339],
    [-33.043,151.55],[-32.536,151.423],[-30.689,151.471],[-29.152,152.083])
  // The last facets sit under the descending middle landing. Its rail,
  // rather than the old flat base height, now defines the exposed edge.
  edge(3.27,7.30,.015,[-29.152,152.083],[-27.835,153.359],[-27.298,154.525],[-27.032,155.578])
  edge(14.90,16.694,.019,[-11.368,129.865],[-10.733,130.583],[-10.148,130.076])

  // Opposite faces at the narrow north turn. The stair opening stays
  // clear between the projecting pier and the inner wall returns.
  edge(14.918,16.74,.023,[-9.218,138.795],[-10.674,138.503],[-10.117,135.7],[-9.02,135.92])
  edge(14.918,16.74,.031,[-6.95,138.81],[-6.123,138.99],[-6.356,140.305],
    [-7.46,139.903],[-7.41,139.64])

  edge(14.90,17.28,.018,...kioskReturn)
  edge(14.90,16.76,.018,...pierReturn)

  // B355951732301063A0. The projecting plinth under the sealed
  // glazing stands 20–55 cm above the pavement alongside route 434.
  edge(3.32,4.031,.013,[-63.897,134.415],[-61.926,134.307],[-61.586,138.787],
    [-61.35,141.787],[-61.116,144.787])
  m.span(-61.116,144.787,4.031,-62.965,144.884,3.523,.013,-.70,0)

  // B355961733501063A0. The sealed room is excluded by westInterior.
  // Follow its actual wall for walkers within an arm's reach outside.
  edge(3.24,5.63,.016,[-62.561,146.357],[-59.976,146.19],[-59.627,150.265],[-62.126,153.552])

  // I355971726504063A0. Continue north from the fixed end of fitWestRail.
  // The glazing stops below the roof. Only the uprights reach the canopy.
  edge(3.85,5.22,.021,[-85.924,137.092],[-87.356,139.03],[-88.707,141.81],
    [-89.092,143.006],[-89.545,145.013],[-89.845,147.755],[-89.747,149.762],[-89.235,152.397])
  for(const [x,z]of [[-85.921,137.079],[-87.389,139.112],[-88.722,141.797],
    [-89.523,145.006],[-89.814,148.496]]){
    m.span(x,z,0,x,z,0,.099,3.79,6.72)
  }
  // Low steel handrail on the Cultural Centre approach. Leave the turn
  // beyond the final post open for the north-south pavement.
  edge(4.285,5.98,.044,[-78.34,99.616],[-86.568,100.284])
}
