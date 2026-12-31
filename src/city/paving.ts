import {museaPaving} from './museaPaving.ts'
import {sevenGroundShader,sevenApproach} from './pierSevenGround.ts'
import {museumPaving} from './pierEightGround.ts'
import {manKwongRuns,bridgeApron,westWalkDetail} from './manKwongSurface.ts'
import {lanePoint,laneCoords,laneFloor} from './eastLane.ts'
import { stationBeds } from './stationBeds.ts'
import { modyFinishes, modyStrips, modyPattern } from './modyPaving.ts'

// Local paving runs in metres, calibrated from published ground-level views.
// These are visual envelopes for the exposed hardstand. They do not move
// road edges, land, garden paths, trees, or the independent elevated decks.
// The CPU audit and the fragment shader share the order, extent and grain.
export const finishes=[
  'granite','brick','clock','bus-apron','kowloon-pier','heritage','museum','garden',
  'sand-wave','east-mix','mody','central-red','pier-slab','pier-pink','tactile',
  'park','pier-entry','garden-walk','salisbury-walk','man-kwong','vitreous','pier-forecourt','east-herringbone',
  'ocean-forecourt','star-front','canton-shops','heritage-gate','star-guide','mody-light','star-alley','star-toe',
  ...modyFinishes,'musea',
] as const
type Finish=typeof finishes[number]
type Run=readonly [Finish,number,number,number,number,number]
const pierTenWalk:Run[]=[
  // The exposed last bend towards Pier 10 has straight red pavers between
  // a drain and the pale sea wall. CCIDA location 1698, photo 9, TDOP 2025.
  ['brick',668.67,-1007.43,713.58,-979.73,2.21],
  ['brick',712.04,-981.21,725.53,-940.96,2.23],
]

// Both lawn masks normally clear just a single pedestrian lane. Clear this
// broader paved stretch to its surveyed edge, using the same square ends
// as the paving shader. Keep the planting behind the drain intact.
export function clearPierTenWalk(c:CanvasRenderingContext2D,ink:string){
  c.save()
  c.strokeStyle=ink
  c.lineCap='butt'
  for(const [,x,z,a,b,r] of pierTenWalk){
    c.lineWidth=2*r
    c.beginPath();c.moveTo(x,z);c.lineTo(a,b);c.stroke()
  }
  c.restore()
}
const runs:Run[]=[
  // Public piers 9, 10. Preserve the circular heads in the shore polygons.
  ['pier-slab',682,-814,758,-839.8,9.45],
  ['pier-slab',656,-891.4,731,-918,9.45],
  ['pier-entry',785.45,-798.95,797.9,-791.5,3.85],
  ['central-red',773,-807,798,-790,5.6],
  ['central-red',789.29,-828.03,769.8,-836,2.02],
  ...pierTenWalk,
  // Yiu Sing Street, on the event-space side of the planted island.
  // TPB A/H24/31 Plan A-4 and TDOP 2025. Leave the driveway to the north,
  // the crossing and the opposite footway out of this narrow strip.
  ['brick',809.39,-975.14,806.05,-992.7,1.86],
  ['brick',806.05,-991.69,807.32,-1003.95,1.98],
  ['brick',807.02,-1002.98,816.14,-1015.87,2.09],
  ['brick',815.06,-1014.95,825.61,-1024.53,1.76],
  ['brick',824.68,-1023.5,831.71,-1036.94,1.62],
  ['brick',831.22,-1035.98,839.9,-1070.2,1.54],
  ['brick',839.65,-1069.6,840.19,-1078.35,1.53],
  // Marine promenade, from the Maritime Museum past the anchor plaza.
  ['central-red',735,-944,773,-830,19.6],
  ['central-red',728.3,-932.6,818,-962.1,6],
  ['central-red',814.6,-857,813.9,-884.6,5.8],
  ['central-red',737,-976,806,-847,47],
  ['central-red',763,-836,785,-793,12],
  ['central-red',777,-801,899.15,-747.44,9.5],
  ['pier-pink',899.15,-747.44,979,-717.6,5.6],
  ['pier-pink',976,-718.6,1069,-686.8,6.4],
  ['pier-pink',1066,-687.8,1188,-652.1,6.6],
  // Covered brick walk is 18–20 m inland from the pink tiled apron.
  ['tactile',939.2,-755,1027.6,-721,2.42],
  ['tactile',1026,-721.55,1167,-680.7,2.65],
  ...manKwongRuns,
  // The uncovered forecourt in front of Pier 7 is grey with a dark
  // strip. Keep the red paving of the seaward promenade separate.
  ['pier-forecourt',850.1,-811.6,879.4,-798.7,3.85],
  ['man-kwong',777,-881,944,-786,43],
  ['man-kwong',930,-796,1192,-708,48],
  ['park',529,-1103,611,-1068,8.8],
  ['park',606,-1069,713,-981,17],
  ['park',703,-1007,728,-939,10.6],
  // East TST, south to north. Do not project the Avenue pattern up to Hung Hom.
  ['sand-wave',-710,220,-763,286,14.5],
  ['east-mix',-756,280,-1092,580.5,15.6],
  ...modyStrips,
  ['garden-walk',-829,421,-795,425,16],
  // East Tsim Sha Tsui P1. The short lift apron has a grey finish
  // surrounded by herringbone paving, not the garden's offset grid.
  ['pier-entry',-664,375.1,-659.55,375.74,2.29],
  ['east-herringbone',-672.2,373.5,-655.1,376.05,5.8],
  // East station turn and the north kerb of the Mody Road refuge.
  // 2021-09 / 2023-12 views, #672,784 and #626,890. Keep the red
  // herringbone on the pavement, short of the raised station landing.
  ['east-herringbone',-693.26,305.89,-692.87,302.94,1.18],
  ['east-herringbone',-693.04,303.36,-685.98,290.56,1.27],
  ['east-herringbone',-700.08,413.53,-693.24,411.65,1.24],
  ['east-herringbone',-700.64,410.97,-699.55,413.54,1.22],
  // Red right-angle herringbone between the station and the road parapet.
  // Re-register the bond below where the parapet curves towards the wall.
  ['east-herringbone',...lanePoint(-18.6,3.96),...lanePoint(1.72,3.96),6.56],
  ['east-herringbone',...lanePoint(1.72,3.97),...lanePoint(7.7,3.97),6.28],
  ['east-herringbone',...lanePoint(7.7,4.23),...lanePoint(15.54,4.23),5.88],
  // The south side uses pale stretcher bond with narrow red courses.
  // The two short arms turn towards the hotel and the alley (#886/891/900).
  ['mody-light',-705.55,399.32,-706.25,394.36,1.19],
  ['mody-light',-705.87,394.97,-713.1,398.46,1.34],
  ['mody-light',-706.02,395.01,-711.26,389.02,1.21],
  ['mody',-672,382,-980,645,93],
  ['mody',-601,228,-735,380,43],
  ['brick',-555,172,-672,282,48],
  // Hong Kong Cultural Centre, Star Ferry and former Marine Police HQ.
  ['kowloon-pier',-128,-55.4,3,-65.3,7.2],
  ['kowloon-pier',5,-65,26,-8,7.5],
  // Northern apron of the Cultural Centre. A narrow reddish sidewalk
  // separates the square stone setts from the road to the north.
  ['brick',-49,99.1,-176,108.8,2.82],
  ['clock',4,29,9.4,82,7.5],
  ['clock',10,74,-106,80,17.2],
  ['clock',-79,94,-170,99,6.2],
  // The yellow line turns towards Star House on the seaward side of
  // the small terminus building. Meet the covered guide at its centre.
  ['star-guide',111.5,60.465,89.72,88.68,3.54],
  ['bus-apron',72,15,115,64.5,4.5],
  // The ferry canopy ends before Five Flagpoles. Along the covered
  // shore and the open square the same grey courses cross the lane.
  ['ocean-forecourt',107.44,75.94,121.68,142.86,5.26],
  // The north alley and the foot of its west stair, November 2025.
  // Stop at the darker long courses on the forecourt.
  ['star-toe',106.5,141.7,117.3,139.3,2.31],
  ['star-alley',100.4,143,56,153,2.34],
  // Star House. At the corner the shop arcade turns up Canton Road.
  ['star-front',11.32,112.49,101.08,89.97,3.04],
  ['star-front',12.23,113.48,20.71,154.05,2.46],
  // The arched plaza entrance interrupts the strip of small pavers.
  ['heritage-gate',5,153.11,-14.73,156.86,3.34],
  ['canton-shops',-1.72,118.14,5.81,156.57,2.25],
  ['heritage',-91,143,-9,143,18],
  ['brick',4,119,7,165,13],
  ['clock',-142,-13,13,-13,38],
  ['clock',-209,49,-38,49,51],
  ['clock',-56,-12,2,38,39],
  ['clock',-175,-55,-122,16,22],
  ['bus-apron',23,35,100,35,57],
  ['bus-apron',99,35,168,35,71],
  ['salisbury-walk',-207,111,-367,121,3.7],
  ['garden',-335,2,-354,98,29],
  ['museum',-329,33,-213,33,70],
  ['musea',-513.1,28.01,-590.9,34.0,10.06],
  ['musea',-521.36,-27.5,-518.25,19.07,4.25],
  ['vitreous',-386,0,-593,142,64],
]
const bands=runs.map(([finish,x,z,a,b,r])=>{
  const length=Math.hypot(a-x,b-z)
  const u=(a-x)/length,v=(b-z)/length
  return {finish,x,z,u,v,length,r}
})
export function pavementAt(x:number,z:number):Finish{
  const range=z< -550&&x>495&&x<1230?[0,firstEast]:
    z>135&&x< -525&&x> -1130?[firstEast,firstWest]:
    z> -119&&z<205&&x> -679&&x<213?[firstWest,bands.length]:[0,0]
  for(let i=range[0];i<range[1];i++){
    const b=bands[i]
    const dx=x-b.x,j=z-b.z,d=b.u*dx+b.v*j
    if(d>=0&&d<=b.length&&Math.abs(dx*b.v-j*b.u)<b.r)return b.finish
  }
  return 'granite'
}

// The park boundary includes both the lawn and considerable stone paving.
// Keep the independent inner lawn and planted bed polygons.
export function plantedAreas(green:number[][]){
  return green.filter(g=>!(g[0]===-278.9&&g[1]===56.3&&g.length===42)).map(g=>{
    // The coarse Cultural Centre park boundary continues onto the paved
    // landing beside the Avenue kiosk. Clip only this corner at the first
    // surveyed deck section (I358461710903063A0). The return edge keeps
    // its original bearing. Use the same outline for blades and distant turf.
    if(g[0]!==-79.6||g[1]!==-37.1)return stationBeds(g)
    const i=g.findIndex((x,j)=>j%2===0&&x===-335.2&&g[j+1]===-22.5)
    if(i<2||g[i-2]!==-326.8||g[i-1]!==-32.1||g[i+2]!==-86.5||g[i+3]!==-42.8)return g
    const edge=g[i-2],t=(edge-g[i])/(g[i+2]-g[i])
    const clipped=g.slice()
    clipped[i]=edge
    clipped[i+1]=g[i+1]+(g[i+3]-g[i+1])*t
    return clipped
  })
}

const fl=(v:number)=>v.toFixed(6)
const code=(a:number,b:number)=>bands.slice(a,b).map(r=>
  ' k=axisOn(p-vec2('+fl(r.x)+','+fl(r.z)+'),vec2('+fl(r.u)+','+fl(r.v)+'));'+
  ' if(k.x>=0.&&k.x<='+fl(r.length)+'&&abs(k.y)<'+fl(r.r)+')return vec3(k,'+finishes.indexOf(r.finish)+'.);'
).join('\n')
const firstEast=bands.findIndex(b=>b.finish==='sand-wave')
const firstWest=bands.findIndex(b=>b.finish==='kowloon-pier')
export const pavingShader=`
${museaPaving}
${laneCoords}
vec2 axisOn(vec2 v,vec2 axis){return vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x)));}
${sevenGroundShader}
vec3 pavingAt(vec2 p){
 vec2 k;
 if(p.y< -550.&&p.x>495.&&p.x<1230.){
${code(0,firstEast)}
 }else if(p.y>135.&&p.x< -525.&&p.x> -1130.){
${code(firstEast,firstWest)}
 }else if(p.y> -119.&&p.y<205.&&p.x> -679.&&p.x<213.){
${code(firstWest,bands.length)}
 }
 return vec3(p,0.);
}
float lineM(float d,float radius,float aa){
 return (1.-smoothstep(radius-aa,radius+aa,abs(d)))*min(1.,radius/aa);
}
float rhythm(float p,float pitch,float width,float blur){
 return lineM(mod(p+pitch*.5,pitch)-pitch*.5,width,blur);
}
// Filter against the footprint in metres, before staggering or swapping
// the brick axes. This avoids flickering mortar on oblique approaches.
vec3 pavestone(vec2 p, vec3 region,float grit,float coarse, float kerb, float near){
 vec2 uv=region.xy;
 int id=int(region.z);
 vec2 fw=max(.56*fwidth(uv),vec2(.00065));
 float aa=max(fw.x,fw.y),sharp=1.-smoothstep(.035,.32,aa);
 vec2 size=vec2(.6,.32);
 vec3 color=vec3(.376,.39,.405);
 float band=0.,line=.003,bond=.5,variation=.12;
 if(id==${finishes.indexOf('musea')})return museaStone(p,aa,grit);
 bool guide=false;
 if(id==1||id==10||id==11||id==14||id==18||id==19||id==22){
   color=id==10?vec3(.576,.431,.314):id==19?vec3(.383,.308,.286):vec3(.53,.308,.244);
   size=vec2(.208,.104);
   variation=.21;
${bridgeApron}
   if(id==10)band=step(1.42,abs(mod(uv.y+1.85,3.7)-1.85))*.47;
   if(id==14||id==18)guide=true;
   if(id==11||id==22){
     // Herringbone. On the unit grid each four-diagonal cycle
     // joins two horizontal squares, then two vertical squares.
     bool lane=id==22&&abs(p.y-264.)<22.&&abs(p.x+643.)<29.;
     vec2 q=(lane?laneST(p):axisOn(uv,vec2(.70710678,.70710678)))/.105;
     if(lane)color=vec3(.621,.348,.273);
     float k=mod(floor(q.x)+floor(q.y),4.);
     uv=k<2.?vec2(q.x+floor(q.y),q.y):vec2(q.y+floor(q.x),q.x);
     uv*=.105; size=vec2(.21,.105);bond=0.;
   }
 }else if(id==${finishes.indexOf('mody-light')}){
   size=vec2(.224,.112);
   color=mix(vec3(.649,.598,.523),vec3(.452,.244,.196),rhythm(uv.y,2.464,.112,aa));
   variation=.17;
 }else if(id==21){
   size=vec2(.646);bond=0.;color=vec3(.54,.536,.521);
   band=.76*lineM(uv.y,.313,aa);
 }else if(id==2){
   uv=axisOn(p+vec2(9.95,9.29),vec2(.758,.652));
   size=vec2(.133);
   color=vec3(.533,.494,.467);
   variation=.23;bond=0.;line=.002;
   band=max(rhythm(uv.x,5.22,.156,aa),rhythm(uv.y,5.22,.138,aa));
 }else if(id==3||id==16){
   color=vec3(.489,.463,.423);size=vec2(.676);bond=0.;
   guide=id==3&&p.x>71.&&p.x<112.&&abs(p.y-15.-(p.x-72.)*1.151)<5.&&uv.x<64.;
 }else if(id==4){
   color=vec3(.34,.306,.272);size=vec2(.145);bond=0.;
 }else if(id==${finishes.indexOf('star-guide')}){
   size=vec2(.22,.11);color=vec3(.433,.408,.394);guide=true;
 }else if(id==${finishes.indexOf('ocean-forecourt')}){
   // Forecourt viewed from the Ocean Terminal staircase and the pier.
   // Full-width pale rows cross long, staggered charcoal slabs.
   size=vec2(.812,.406);variation=.145;
   color=mix(vec3(.328,.329,.342),vec3(.646,.602,.521),rhythm(uv.x-.203,6.496,.203,aa));
 }else if(id==${finishes.indexOf('star-toe')}){
   size=vec2(.79,.395);variation=.072;
   vec2 course=uv/size;
   course.x+=.5*mod(floor(course.y),2.);
   float ochre=step(.84,fract(dot(floor(course),vec2(.371,.619))));
   color=mix(vec3(.777,.748,.692),vec3(.654,.563,.471),ochre);
   if(uv.x>.13&&uv.x<.52&&abs(uv.y+.14)<2.06){
     vec2 cap=mod(uv+.032,.064)-.032;
     color=mix(color,vec3(.529,.543,.553)+cap.x*10.,lineM(length(cap),.016,aa));
   }
 }else if(id==${finishes.indexOf('star-alley')}){
   size=vec2(.147);bond=0.;variation=.089;
   color=mix(vec3(.755,.726,.676),vec3(.616,.516,.416),rhythm(uv.x-.0735,3.528,.0735,aa));
   color=mix(color,vec3(.4,.37,.327),smoothstep(2.07,2.34,abs(uv.y)));
   float cover=max(abs(uv.y+1.617),abs(mod(uv.x+1.764,7.056)-3.528));
   color=mix(color,vec3(.281,.292,.285),lineM(cover,.147,aa));
 }else if(id==${finishes.indexOf('star-front')}){
   // The broad side along Salisbury has dusty red stripes. Only the
   // return along Canton has the ochre and brown square frames.
   if(p.y>113.&&p.x<23.){
     uv=axisOn(p-vec2(12.23,113.48),vec2(.2046,.97885));
     size=vec2(.24);bond=0.;
     float square=max(abs(mod(uv.x+.72,1.44)-.72),abs(mod(uv.y+.72,1.44)-.72));
     color=mix(vec3(.358,.287,.258),vec3(.641,.542,.402),lineM(square-.36,.12,aa));
   }else{
     size=vec2(.21,.105);variation=.173;
     float trim=max(lineM(uv.y-1.05,.105,aa),lineM(uv.y+1.05,.105,aa));
     color=mix(vec3(.441,.39,.358),vec3(.57,.335,.277),trim);
   }
 }else if(id==${finishes.indexOf('canton-shops')}){
   // The east pavement has a blue-grey shop-side band and a pale sill.
   size=vec2(.21,.105);variation=.18;
   color=mix(vec3(.632,.461,.364),vec3(.652,.601,.52),smoothstep(1.31-aa,1.31+aa,uv.y));
   if(uv.y>1.31){size=vec2(.63,.42);bond=0.;}
   band=lineM(uv.y-1.31,.105,aa);
 }else if(id==${finishes.indexOf('heritage-gate')}){
   size=vec2(.59);bond=0.;
   color=vec3(.692,.62,.528);
   vec2 panel=abs(mod(uv+vec2(3.54,2.36),vec2(7.08,4.72))-vec2(3.54,2.36));
   float frame=max(panel.x-1.18,panel.y);
   band=.77*max(lineM(frame-1.4,.112,aa),lineM(frame-1.87,.112,aa));
 }else if(id==5){
   color=vec3(.643,.515,.443);size=vec2(.765);bond=0.;
   band=max(rhythm(uv.x,4.59,.145,aa),rhythm(uv.y,4.59,.145,aa));
   // 1881 Grand Piazza. Estimate centres and radii from LandsD
   // 19/428416/228822 and FPF 01546b,d. The third circle lies north
   // of the playable boundary. Keep the raised gardens independent.
   if(p.x> -62.9&&p.x< -32.){
     uv=axisOn(p-vec2(-44.15,148.1),vec2(.9971,-.0761));
     color=vec3(.678,.594,.536);variation=.083;
     vec3 rose=vec3(.579,.403,.397),blue=vec3(.415,.49,.496);
     vec2 q=uv-vec2(-10.17,10.2);
     bool south=dot(uv,uv)<dot(q,q);
     vec2 chart=south?uv:q;
     float r=length(chart);
     // Pale strips flank the fountain. Rose and blue frames surround
     // the public court between the old fire station and the stair.
     float strip=min(abs(q.x),abs(uv.x));
     float rail=min(abs(abs(q.x)-5.03),abs(uv.y+19.12));
     band=.85*lineM(rail,.159,aa)*smoothstep(7.02-aa,7.02+aa,r);
     if(uv.y> -3.9){
       float frame=min(strip,min(abs(uv.y),abs(q.y)));
       color=mix(color,blue,.85*lineM(frame,1.07,aa));
       color=mix(color,rose,.93*lineM(frame,.805,aa));
       band=0.;
     }
     color=mix(color,blue,1.-smoothstep(7.02-aa,7.02+aa,r));
     color=mix(color,rose,lineM(r-6.18,.618,aa));
     color=mix(color,blue,lineM(r-6.31,.113,aa));
     color=mix(color,vec3(.165,.238,.25),lineM(r-5.17,.19,aa));
     // Original, abstract blue-grey inlay. No copied map or lettering.
     vec2 v=chart*(south?vec2(1.):vec2(-1.,1.));
     float cuts=.076*sin(v.y*13.+v.x*2.)+.052*sin(v.y*27.-v.x*4.)+.12*(grit-.5);
     float coast=v.x+.41*v.y+.48*sin(1.17*v.y)+.143*sin(4.42*v.y)+cuts;
     float pale=max(smoothstep(2.72-aa,2.78+aa,abs(coast)+.56*sin(v.x*2.31)-.197*v.y),
                    .69*lineM(coast,.058,aa));
     vec3 stone=mix(vec3(.711,.637,.544),vec3(.417,.525,.546),pale*.68);
     color=mix(color,stone,1.-smoothstep(4.72-aa,4.72+aa,r));
     band=max(band,max(lineM(r-4.72,.025,aa),lineM(r-7.02,.022,aa)));
   }
 }else if(id==6||id==20){
   color=id==6?vec3(.475,.472,.462):vec3(.564,.517,.451);
   size=vec2(.32,.163);variation=.19;
   band=.67*rhythm(uv.x,6.4,.28,aa);
 }else if(id==7){
   color=vec3(.563,.545,.511);size=vec2(.53,.342);
   float rings=length((p-vec2(-346.8,43.)));
   band=max(rhythm(rings,6.4,.49,aa),rhythm(rings+2.25,6.4,.114,aa));
 }else if(id==8||id==9){
   bool newer=id==8;
   size=newer?vec2(.21,.106):vec2(.234,.117);
   color=newer?vec3(.625,.562,.463):vec3(.516,.505,.493);
   band=newer?.65*rhythm(uv.y+1.29*sin(uv.x*.216),6.1,.78,aa):
     .72*rhythm(uv.x,9.35,1.097,aa);
   variation=.21;
 }else if(id==12){
   size=vec2(3.56,2.98);color=vec3(.451,.452,.44);line=.008;bond=0.;variation=.052;
   band=.57*smoothstep(8.25,8.51,abs(uv.y));
 }else if(id==13){
   color=vec3(.647,.499,.448);size=vec2(.137);line=.0022;bond=0.;
   band=max(.76*rhythm(uv.y,4.52,.135,aa),.69*rhythm(uv.x,8.52,.232,aa));
   if(p.x<979.)color=mix(color,vec3(.478,.286,.283),lineM(uv.y,.53,aa));
 }else if(id==15||id==17){
   color=vec3(.568,.516,.426);size=vec2(.492);bond=0.;
   band=step(16.5,float(id))*.74*rhythm(length(p-vec2(-812.,420.)),4.9,.24,aa);
 }
 ${modyPattern(finishes)}
 color=mix(color,vec3(.29,.307,.333),band*mix(.57,.93,sharp));
 vec2 cell=uv/size;
 cell.x+=bond*mod(floor(cell.y),2.);
 vec2 seam=(.5-abs(fract(cell)-.5))*size;
 float micro=1.-smoothstep(.036,.55,aa/min(size.x,size.y));
 vec3 seed=fract(floor(cell.xyx)*vec3(.1031,.1030,.0973));
 seed+=dot(seed,seed.yzx+33.33);
 float piece=fract((seed.x+seed.y)*seed.z)-.5;
 float joint=max(lineM(seam.x,line,fw.x),lineM(seam.y,line,fw.y));
 color*=1.+variation*piece*micro;
 color*=1.-joint*.38*micro;
 // Keep all ribs on the floor around the ferry canopy posts. Shift only
 // the tactile strip, leaving the paver courses straight through a turn.
 if(guide&&id==${finishes.indexOf('star-guide')}){
   uv.y-=.87*clamp(min(uv.x-3.82,8.71-uv.x),0.,1.);
 }else if(guide&&id==${finishes.indexOf('tactile')}){
   // The Man Kwong rows pass the measured trunks at (972,-742) and
   // (1095,-701). Move one metre inboard with three-metre tapers.
   float treeStation=p.x<1026.?35.28:71.99;
   uv.y+=clamp((4.5-abs(uv.x-treeStation))/3.,0.,1.);
 }else if(guide&&id==3){
   float before=clamp(min(uv.x-.48,4.12-uv.x),0.,1.);
   float after=clamp(min(uv.x-4.12,7.71-uv.x),0.,1.);
   float canopy=clamp(min(uv.x-17.2,33.1-uv.x),0.,1.);
   uv.y+=.53*(before-after)+.92*canopy;
 }
${westWalkDetail}
${sevenApproach}
${museumPaving}
 if(guide&&abs(uv.y)<.149){
   float ribs=rhythm(uv.y,.085,.018,aa);
   color=vec3(.813,.609,.212)*(.86+.23*ribs-.31*rhythm(uv.x,.3,.004,aa));
 }
 // Kerb-cut warning pads. Align each with its own edge, including
 // the tapered concrete shoulder at the Mody Square watch shop.
 bool watchCorner=abs(p.y-514.945)<1.36&&abs(p.x+808.171)<1.36;
 bool hotelDrive=abs(p.y-420.4)<3.7&&abs(p.x+741.7)<4.14;
 if(watchCorner||hotelDrive||((id==22||id==${finishes.indexOf('mody-light')})&&abs(p.y-405.)<10.&&abs(p.x+703.)<7.)){
   vec2 landing=id==22?vec2(-700.29,411.74):vec2(-705.76,398.05);
   vec2 axis=normalize(vec2(-5.,-11.8));
   if(watchCorner){landing=vec2(-808.171,514.945);axis=vec2(-.749,.662);}
   if(hotelDrive){landing=p.x< -741.7?vec2(-743.654,421.947):vec2(-739.763,418.856);axis=vec2(-.795,.607);}
   vec2 cut=axisOn(p-landing,axis);
   if(abs(cut.x)<.30&&abs(cut.y)<.94){
     vec2 cap=mod(cut+.03,.06)-.03;
     float seamCut=max(rhythm(cut.x,.30,.004,aa),rhythm(cut.y,.30,.004,aa));
     color=vec3(.824,.638,.23)*(.89-.22*seamCut+lineM(length(cap),.014,aa)*(.16+5.*cap.y));
   }
 }
${laneFloor}
 // Escalator J2. The landing below the short riser has a transverse
 // band of metal studs, not a longitudinal yellow guide.
 if(abs(p.x+445.)<1.83&&abs(p.y-124.61)<1.67){
   vec2 j2=axisOn(p-vec2(-444.,124.4),vec2(-.97014,.24254));
   if(abs(j2.y)<1.09&&j2.x>-.38&&j2.x<1.74){
     float jointJ=max(rhythm(j2.x,.32,.0035,aa),rhythm(j2.y,.32,.0035,aa));
     color=vec3(.51,.52,.523)*(1.-.37*jointJ);
     if(abs(j2.x-.54)<.216&&abs(j2.y)<.986){
       vec2 nub=mod(j2+.029,.058)-.029;
       float knob=lineM(length(nub),.013,aa);
       color=mix(color,vec3(.754,.778,.777)+nub.x*8.,knob);
     }
   }
 }
 // The short covered link from the foot of the escalator towards Pier 9.
 vec2 link9=axisOn(p-vec2(789.29,-828.03),normalize(vec2(-19.49,-7.97)));
 if(id==11&&link9.x>0.&&link9.x<21.05&&abs(link9.y)<.15){
   color=vec3(.784,.582,.195)*(.87+.18*rhythm(link9.y,.085,.018,aa)-.28*rhythm(link9.x,.3,.004,aa));
 }
 // Narrow guidance band at the covered seafront approach to pier 10.
 vec2 path=axisOn(p-vec2(742.1,-914.2),normalize(vec2(22.6,64.9)));
 if(id==11&&path.x>0.&&path.x<68.7&&abs(path.y)<.15){
   color=vec3(.784,.582,.195)*(.87+.18*rhythm(path.y,.085,.018,aa)-.28*rhythm(path.x,.3,.004,aa));
 }
 float outside=near*(1.-smoothstep(.168,.184+aa,kerb));
 float lip=1.-smoothstep(.006,.017+aa,abs(kerb-.166));
 color=mix(color,vec3(.537,.533,.49)*(1.-.38*lip),outside);
 if(id==${finishes.indexOf('star-toe')}||id==${finishes.indexOf('star-alley')})return color*(.958+.052*grit+.036*coarse);
 return color*(.881+.134*grit+.112*coarse);
}
`
