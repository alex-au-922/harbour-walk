import type { Shore } from './atlas'

// Extend the pier-side shoulder to the footprint of the parked no. 15
// bus. The stop is on the north side of Man Kwong Street. Keep the two
// crossing lines and the through lanes in their original survey positions.
export function vehicleStreets(streets:Shore['streets']):Shore['streets']{
  const extra:Shore['streets']=[]
  if(streets.some(([kind,,,line])=>kind===1&&line[0]===915&&line[1]===-794.3))
    extra.push([0,3.18,0,[881.1,-806.38,884.1,-803.94,896.1,-799.08,899.8,-798.74]])
  // The north side of the Mody Road island has a second signal crossing.
  // The original centreline only covered the southern approach.
  if(streets.some(([kind,,,line])=>kind===1&&line[0]===-862.1&&line[1]===538.9))
    extra.push([0,5.68,0,[-845.8,534.8,-859.2,546.75,-867.6,554,-871.1,555.1,-877.2,552.4]])
  // Small unmarked shoulders at the two Mody Road pinch points. These
  // follow the outer sweep of the double decker, clear of the footways.
  if(streets.some(([kind,,,line])=>kind===1&&line[0]===-804&&line[1]===487.9))
    extra.push([0,3.98,0,[-779,470.8,-787.7,479.7,-801,491.2,-806.3,495.86,-813,502.1,-818.2,506.6,-824,509.1]])
  if(streets.some(([kind,,,line])=>kind===1&&line[0]===-709.3&&line[1]===406.4))
    extra.push([0,5.62,0,[-706,408.8,-708.5,411.3,-716.5,417.3,-723.5,423.3,-727.5,424.3]])
  // Mody Square narrows immediately after the refuge. Bring its
  // north-eastern shoulder up to the kerb cut by the watch shop.
  if(streets.some(([kind,,,line])=>kind===1&&line[0]===-783.9&&line[1]===534.9))
    extra.push([0,2.86,0,[-800.56,518.93,-804.58,515.81,-809.68,510.04,-811.08,506.88]])
  return [...streets,...extra]
}

// Local visual corrections at the Star Ferry interchange. The lane survey
// has 3.6 m service roads only 5.2 m apart. The queue aisles run inside that
// nominal width. Fit the three bus lanes between the existing rails, aisles
// and parked buses, blending back to the original mouths at either end.
// Each shared vertex must move on BOTH links. Never edit atlas.shore in place.
const busNodes=new Map<number,[number,number]>()
const node=(x:number,z:number)=>Math.round(x*10)*10000+Math.round(z*10)
for(const [centre,width,points] of [
  [3.04,2.96,[[74.1,50.4],[52.1,79.4]]],
  [8.49,2.85,[[81.9,48.7],[77.5,54.5],[57,81.5]]],
  [13.64,2.96,[[85.3,52.9],[80.9,58.7],[65,79.7]]],
  // The narrower eastern ranks leave the covered passenger aisles
  // alongside the 45 cm circular posts, clear of the wheel tracks.
  [18.52,2.92,[[88.6,57.2],[84.3,62.9],[73,77.8]]],
  [23.14,2.91,[[92,61.4],[87.7,67.1],[80.9,76]]],
] as const){
  for(const [x,z] of points){
    // Signed metres across the parallel bay lines, from busBays[0].
    const offset=centre-.8*(x-73.53)-.6*(z-47.321)
    busNodes.set(node(x,z),[offset,width])
  }
}
export function roadSection(line:number[],w:number){
  const [x,z]=line
  // The surveyed Man Kwong break point is on the red island's centre
  // rather than its kerb. Follow the continuous south edge at the bend.
  if(x===915&&z===-794.3&&line[4]===867.9&&line[5]===-814.1)
    return {line:[x,z,line[2],line[3],877.6,-809.98,867.64,-813.47,860,-817.29,line[6],line[7]],w}
  // At the eastern slip-road bend a 4 m survey ribbon clips the inside
  // tyre of a turning bus. Preserve the two linked centrelines and extend
  // just the turn's throat, without adding a dashed traffic lane.
  if(x===-996.1&&z===509.4&&w===4&&line.length===4&&line[2]===-973.9&&line[3]===502.9)
    return {line,w:5.18}
  // The 3.6 m access lane starts behind the shopfront on Salisbury Road.
  // The survey's rounded end cap paints asphalt over the entire pavement
  // at x −350.8. Keep the centreline and stop behind the display windows.
  if(x===-350.8&&z===153.9&&w===3.6&&line.length===4&&line[2]===-344.6&&line[3]===235.1){
    const start=158.5
    return {line:[x+(line[2]-x)*(start-z)/(line[3]-z),start,line[2],line[3]],w}
  }
  // The eastern edge of Canton Road crossed the mapped pavement by
  // 14 cm at the Heritage frontage. Retain both junctions and lane width.
  if(x===81.1&&z===493.3&&w===10.1&&line.length===10&&line[8]===1&&line[9]===106.3)
    return {line:[...line.slice(0,8),11.7,155,3.36,115,1,106.3],w}
  if(x>=39&&x<94&&z>=33&&z<83){
    // Keep the taxi turn wide enough for the traffic spline.
    if(w===4&&x===62&&z===36.1)return {line,w:5.18}
    if(w===6.7&&(x===70.2&&z===45.6||x===79.3&&z===33.5))return {line,w:5.1}
    // Stay on the road side of the last dropped kerb before the exit.
    if(w===6.7&&x===43.5&&z===80.7)return {line:[43.5,80.7,39.1,86.8,36.7,89.9,27.5,92.4],w:5}
    if(w===3.6){
      let fit:number[]|undefined
      for(let i=0;i<line.length;i+=2){
        const anchor=busNodes.get(node(line[i],line[i+1]))
        if(!anchor)continue
        fit??=line.slice()
        fit[i]+=.8*anchor[0]
        fit[i+1]+=.6*anchor[0]
        w=anchor[1]
      }
      if(fit)return {line:fit,w}
    }
  }
  return {line,w}
}

// Yellow signal bars and white studs, keeping the original zebra bar
// distance field and its 39 cm clearance to the outer kerb.
export const crossingInk=`
 vec4 dist=vec4(edge,min(rim,max(signals,edge+.39)),max(lane,.46-min(bars,signals)),max(min(bars,studs),edge+.39));
 vec4 blur=clamp(.58*fwidth(dist),vec4(.0015),vec4(.29));
 vec4 ink=1.-smoothstep(-blur,blur,dist);
 float letters=texture2D(roadGlyphs,glyph).a*step(0.,glyph.x);
 letters*=1.-smoothstep(.47,.496,max(abs(glyph.x-.5),abs(fract(glyph.y*2.)-.5)));
 float white=max(max(ink.w,ink.z),letters);
 float fade=1.-smoothstep(.13,.61,length(fwidth(p)));
 return vec3(ink.x,ink.y*(1.-white)*fade,white*fade);
`

// Recover the lane estimate used by tools/city/map_layers.py. The data
// includes width but no surveyed traffic arrows or individual lane paths.
// Keep the original dash phase and let the crossing mask clip every lane.
export const roadLanes=`
         float lanes=clamp(floor((2.*shape.y-.95)/3.05+.5),1.,6.);
         if(lanes>1.){
           float pitch=(2.*shape.y-.95)/lanes;
           float lineNo=min(floor(across/pitch+.5*lanes+.5),lanes-1.);
           float offset=(lineNo-.5*lanes)*pitch;
           float dash=abs(mod(along+shape.w+2.55,9.)-4.5)-1.95;
           float gap=max(dash,ends-.008-min(.24,.072*offset));
           lane=min(lane,max(abs(across-offset)-.08,gap));
         }
`

// Classify already-covered road points only. Keep the audit and shader
// bounds together, including the two angled approaches to Man Yiu Street.
const rank=[24,98,13,94] as const
const northLane=[35,54,94,103] as const
const centralBays=[1000,1056,-814,-775] as const
const pier=[-105,0,-26,4] as const
const west=[7,246,-26,33] as const
type Bounds=readonly [number,number,number,number]
function within(x:number,z:number,[a,b,c,d]:Bounds){return x>a&&x<b&&z>c&&z<d}
function zone(p:string,[a,b,c,d]:Bounds){
  return `${p}.x> ${a}.&&${p}.x< ${b}.&&${p}.y> ${c}.&&${p}.y< ${d}.`
}
export function roadFinish(x:number,z:number){
  if(within(x,z,rank)||within(x,z,northLane))return 'bus-panel'
  if(Math.hypot(x+421.8,z-35.5)<15.65)return 'regent-cobble'
  if(within(x,z,centralBays))return 'pier-panel'
  if(Math.hypot(x-931.5,z+802.2)<22)return 'aggregate'
  const a=x-915,b=z+794.3,c=x-942,d=z+787.3
  return within(.924*a+.382*b,-.382*a+.924*b,pier)||within(.949*c+.315*d,-.315*c+.949*d,west)
    ?'pier-panel':'aggregate'
}

// Generated aggregate and expansion joints in local metres. Terminal slab
// directions follow the bay axes. Dimensions and material limits are visual
// estimates, not a survey of every joint. No imagery is sampled.
export const roadPaint=`
 float gravel=texture2D(noiseTex,p*.087).r;
 float grit=texture2D(noiseTex,p*.417).r;
 float dust=.58*gravel+.42*grit;
 t=mix(t,dust,street);
 noise=mix(noise,grit,street);
 vec3 asphalt=vec3(.177,.178,.187)*(.68+.64*dust+.14*(grain.g-.5));
 // A narrow, darker joint at the wet edge. The edge is the union of
 // adjoining ribbons, so this never draws a line across a side road.
 float channel=near*(1.-smoothstep(.033,.132,abs(kerbDistance)));
 vec2 bayDelta=p-vec2(73.53,47.321);
 vec2 bayAxes=vec2(dot(bayDelta,vec2(-.6,.8)),dot(bayDelta,vec2(.8,.6)));
 vec2 pierDelta=p-vec2(915.,-794.3);
 vec2 pierAxes=vec2(dot(pierDelta,vec2(.924,.382)),dot(pierDelta,vec2(-.382,.924)));
 vec2 pierWest=p-vec2(942.,-787.3);
 vec2 westAxes=vec2(dot(pierWest,vec2(.949,.315)),dot(pierWest,vec2(-.315,.949)));
 bool busRank=${zone("p",rank)}||${zone("p",northLane)};
 bool pierRank=${zone("pierAxes",pier)};
 bool ferryRoad=${zone("westAxes",west)}||${zone("p",centralBays)};
 vec2 slabUV=(busRank?bayAxes:pierRank?pierAxes:westAxes)/vec2(4.85,3.45);
 vec2 footprint=max(vec2(.00001),fwidth(slabUV));
 vec2 roundabout=p-vec2(931.5,-802.2);
 if(street>0.&&(busRank||pierRank||ferryRoad)&&dot(roundabout,roundabout)>=484.){
   vec2 joints=abs(fract(slabUV+.5)-.5);
   vec2 width=vec2(.0021,.0029);
   vec2 seam=(1.-smoothstep(width-footprint*.6,width+footprint*.6,joints))*min(vec2(1.),width*2./footprint);
   float panel=fract(dot(floor(slabUV),vec2(.7231,.3927)))-.5;
   float wear=1.-smoothstep(.08,.52,max(footprint.x,footprint.y));
   asphalt=vec3(.342,.337,.321)*(.775+.45*dust+.135*(grain.g-.5)+.065*panel*wear);
   asphalt*=1.-.47*max(seam.x,seam.y);
 }
 // Small dark setts form concentric courses around the Regent fountain.
 vec2 court=p-vec2(-421.8,35.5);
 float courtAA=length(fwidth(p))/.112;
 if(street>0.&&dot(court,court)<15.65*15.65){
   float course=length(court)/.112;
   float count=floor(3.91*(floor(course)+.5)+.5);
   float turn=atan(court.y,court.x+.000001)/6.2831853;
   float sett=(turn+.5)*count+.5*mod(floor(course),2.);
   float joint=max(stripe(course,.031,.033),stripe(sett,.021,.027));
   float pebble=fract(dot(floor(vec2(course,sett)),vec2(.519,.376)))-.5;
   float detailFade=1.-smoothstep(.08,.59,courtAA);
   asphalt=vec3(.226,.183,.185)*(.72+.56*dust+detailFade*(.21*pebble-.37*joint));
 }
 asphalt*=1.-.29*channel;
 // Paving carries across the two museum-side driveways. Each has a
 // pale band of rectangular stones, a dark edge and fine transverse joints.
 vec2 tiles=apron.xy/vec2(.56,.36);
 vec2 bevel=abs(fract(tiles+.5)-.5);
 vec2 aa=clamp(.55*fwidth(tiles),vec2(.0001),vec2(.4));
 vec2 mortar=1.-smoothstep(vec2(.009,.014)-aa,vec2(.009,.014)+aa,bevel);
 float pavingMix=near*(1.-smoothstep(-.02,.02,apron.z));
 float joint=max(mortar.x,mortar.y)*(1.-smoothstep(.11,.31,max(aa.x,aa.y)));
 vec3 block=mix(vec3(.236,.23,.224),vec3(.52,.501,.466),1.-smoothstep(-.22,-.20,apron.z));
 asphalt=mix(asphalt,block*(.72+.51*dust-.26*joint),pavingMix);
 vec3 paint=vec3(.95,.62,.096)*road.g+vec3(.785,.811,.815)*road.b;
 asphalt=asphalt*(1.-near*(road.g+road.b))+paint*(.914+.15*dust)*(1.-.145*sun)*near;
 // Local traffic islands. Keep a pale rim, short stone courses and
 // transverse warning pads facing the actual crossing rather than north.
 float aaKerb=clamp(.52*length(fwidth(p)),.001,.15);
 if(refuge.w>.5&&refuge.z<0.){
   vec2 q=refuge.xy;
   vec2 setts=vec2(q.x+.09*mod(floor(q.y/.11),2.),q.y);
   float seam=max(rhythm(setts.x,.228,.0035,aaKerb),rhythm(setts.y,.11,.0035,aaKerb));
   vec3 base=(refuge.w==4.?vec3(.512,.472,.385):vec3(.432,.425,.408))*(1.-.26*seam);
   if(refuge.w>1.5&&refuge.w<4.5&&abs(q.x)<1.17&&abs(refuge.z+.59)<.264){
     vec2 dotUV=mod(vec2(q.x,refuge.z+.59)+.03,.06)-.03;
     float pip=lineM(length(dotUV),.014,aaKerb);
     float groove=max(rhythm(q.x,.30,.004,aaKerb),rhythm(refuge.z+.59,.30,.004,aaKerb));
     base=(refuge.w==2.?vec3(.86,.669,.221):refuge.w==3.?vec3(.294,.272,.245):vec3(.726,.582,.304))*
         (.895-.28*groove+pip*(.12+8.*dotUV.y));
   }
   if(refuge.w==5.){
     float course=dot(p-vec2(73.53,47.321),vec2(-.6,.8));
     base=mix(vec3(.414,.421,.434),mix(vec3(.124,.119,.115),vec3(.769,.735,.672),
       step(.5,fract(course*.91))),1.-smoothstep(.126-aaKerb,.126+aaKerb,-refuge.z));
     base=mix(base,vec3(.836,.641,.173),lineM(refuge.z+.196,.036,aaKerb));
   }else base=mix(base,vec3(.619,.608,.558),smoothstep(-.18,-.16,refuge.z));
   albedo=mix(albedo,base*(.81+.33*dust),near*(1.-smoothstep(-aaKerb,0.,refuge.z)));
 }
 albedo=mix(albedo,asphalt,street);
`
