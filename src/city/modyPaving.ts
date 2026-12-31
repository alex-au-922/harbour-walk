// Ground level only. Distances in metres. Both runs use the shared
// paving classifier, joint filter, kerb pass and night lighting.
export const modyFinishes=['hotel-passage','p2-return'] as const

export const modyStrips=[
  // LandsD Streetscape 360, 18 April 2023. E836331 N817583 looking NW,
  // E836321 N817593 and E836301 N817615 looking SE. The hotel wall
  // B362801757302063A0 is 2.35–2.38 m right of the straight route.
  ['hotel-passage',-810.6356,401.4955,-781.7967,433.7272,2.44],
  // 8 March 2023, E836178 N817586. The planter hides the east return.
  // Stop within the western aisle, leaving the other side of P2 alone.
  ['p2-return',-659.55,413.38,-661.47,425.85,2.28],
] as const

// Use the same along/across axes along the entire hotel wall. A
// transverse header, three broad courses, three red courses and a
// second broad panel repeat between fields of small stretcher bond.
// Dimensions approximate the observed repeats, not measured brick sizes.
export function modyPattern(finishes:readonly string[]){
  return `else if(id==${finishes.indexOf('hotel-passage')}){
   float along=uv.x,across=uv.y+2.36;
   vec3 clay=vec3(.622,.439,.366);
   grit=mix(.5,grit,.45);coarse=mix(.5,coarse,.40);
   variation=.103;
   if(along<2.3){
     // Salisbury Road end. Small square setts behind the grey curb.
     bool rim=along>1.90;
     color=rim?vec3(.604,.584,.542):vec3(.481,.465,.421);
     uv.x-=1.90;
     size=rim?vec2(.4,.60):vec2(.10);
     bond=0.;
   }else if(across>4.6){
     // A straight stone edge meets the side opening and flower beds.
     uv.y=across-4.6;
     size=vec2(.4,.2);bond=0.;
     color=vec3(.534,.517,.492);
   }else if(across<.20){
     uv.y=across;
     size=vec2(.10);bond=0.;
     color=vec3(.715,.586,.522);
   }else{
     float course=mod(along-2.30,4.60);
     if(course<.20||(course>=2.30&&course<2.50)){
       // Short ends facing across the passage.
       uv=vec2(course<.20?course:course-2.30,across);
       size=vec2(.20,.10);bond=0.;color=clay;
     }else{
       // Rotate the filter as well as the bond when the bricks turn.
       fw=fw.yx;
       uv=vec2(across-.20,along-2.30);
       if(course>=.20&&course<2.30&&(course<1.10||course>=1.40)){
         uv.y-=.20;
         size=vec2(.30);
         color=vec3(.755,.692,.558);
       }else{
         size=vec2(.20,.10);
         color=course<2.30?clay:vec3(.704,.63,.489);
         variation=.158;
       }
     }
   }
 }else if(id==${finishes.indexOf('p2-return')}){
   // The red outer pavement gives way to a fine grey-brown grid
   // inside the aisle, without carrying the broad Mody Road stripes.
   bool streetEnd=uv.x<2.86;
   size=streetEnd?vec2(.208,.104):vec2(.135);
   color=streetEnd?vec3(.544,.33,.267):vec3(.515,.454,.398);
   bond=streetEnd?.5:0.;
   uv.x-=2.86;
   line=.0026;variation=.153;
   grit=mix(.5,grit,.65);coarse=mix(.5,coarse,.52);
 }`
}
