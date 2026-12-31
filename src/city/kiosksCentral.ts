import type { Group } from 'three'
import { Arcade, Bay } from './kiosksKit'
import { pierPoster, sign } from './kiosksArt'
import { shutter } from './kiosksOuter'

// Measured in the Central clock tower frame. Each island has two 7.54 m
// retail bays, two galleries and an end wall across the upper concourse.
// Use the frame of the actual building, keeping the two islands' offsets.
const angle=Math.PI-.397,c=Math.cos(angle),s=Math.sin(angle)
const X=(u:number,v:number)=>847.4+c*u+s*v
const Z=(u:number,v:number)=>-797.36-s*u+c*v
const level=10.853
const timber=0x754431,dark=0x372e28,bronze=0xce9f63,green=0x17473c,ivory=0xe9d8b2,steel=0xa5b1ad
const signs=[
  sign('天 星 紀 念 品','STAR FERRY SOUVENIRS','#214a3c','#fff4c5',472,94),
  sign('書 報 雜 誌','NEWS & MAGAZINES','#7d3028','#fff4c5',409,94),
  sign('海 港 茶 點','HARBOUR TEA','#4a3929','#ffe3b2',381,94),
  sign('海 事 禮 品','MARITIME GIFTS','#19465a','#ffefc5',384,94),
]
const notice=sign('休 息 中','CLOSED','#293d36','#efdcac',188,74)
const harbour=sign('維 多 利 亞 港','VICTORIA HARBOUR','#214141','#f5db9b',411,93)

function span(site:Arcade,x:number,z:number,a:number,b:number){
  return new Bay(site,X(x,z),level,Z(x,z),X(a,b),Z(a,b))
}

function frame(b:Bay,tall=false){
  const h=tall?4.422:3.67
  // Rear wall sits 6 cm proud of the original scan. All visible metal,
  // woodwork and counters are independently modelled in front of this.
  b.block(timber,b.w/2,(h-.048)/2,.014,b.w+.112,h+.061,.142,2)
  b.block(dark,b.w*.5,.131,.19,b.w+.048,.304,.27)
  b.block(0xb77c49,b.w/2,.296,.21,b.w+.054,.045,.265,1)
  b.block(0xc49c75,b.w*.5,(h+2.91)/2,.124,b.w+.08,h-2.895,.169)
  b.block(0x754936,b.w/2,h-.112,.181,b.w+.111,.21,.384,2)
  for(const y of [2.868,h-.239]){
    b.block(bronze,b.w*.5,y,.216,b.w+.068,.057,.329,1)
  }
  for(const x of [.012,b.w-.012]){
    b.block(0x72462e,x,1.468,.178,.171,2.997,.334,2)
    b.block(0x362e25,x,.146,.214,.212,.322,.33)
    b.trim(bronze,x,2.731,.209,.201,.091,.349,1)
  }
}

function ferryCase(b:Bay,x:number,w:number){
  // A miniature double-ended ferry under glass, including the two cabins,
  // projecting rubbing strip, narrow glazing bars and capped funnel.
  b.block(0x29404a,x,1.523,.105,w,1.752,.034)
  b.block(0x52382d,x,.46,.224,w,.591,.278,2)
  b.block(bronze,x,.764,.278,w+.03,.072,.316,1)
  b.block(0x202829,x,.891,.285,w*.86,.152,.219)
  b.block(green,x,1.041,.284,w*.921,.208,.253)
  b.trim(0x37271f,x,1.054,.28,w*.959,.042,.285)
  b.block(ivory,x,1.179,.293,w*.836,.109,.218)
  b.block(0x1f3032,x,1.32,.292,w*.796,.196,.194)
  b.block(ivory,x,1.451,.284,w*.842,.085,.259)
  const n=Math.max(7,Math.floor(w*4.5))
  for(let i=0;i<=n;i++)b.trim(ivory,x+(i/n-.5)*w*.795,1.316,.389,.034,.214,.032)
  for(const side of [-1,1]){
    const dx=w*.277*side
    b.block(0xe9d39c,x+dx,1.588,.271,w*.149,.218,.177)
    b.trim(0x203432,x+dx,1.615,.366,w*.123,.089,.018)
    b.trim(0x273d32,x+dx,1.714,.278,w*.166,.036,.205)
    b.trim(steel,x+side*(w/2-.02),1.531,.431,.046,1.519,.055,1)
  }
  b.tube(green,x,1.682,.247,.101,.386)
  b.tube(0x1b2425,x,1.898,.247,.115,.079)
  b.trim(bronze,x-.22,1.78,.262,.021,.589,.021,1)
  b.light(0xffdf9d,x,2.199,.256,w-.126,.034,.133)
  b.glass(x,1.529,.455,w-.031,1.576)
  b.print(harbour,x,.513,.371,w*.463,.314)
}

function store(b:Bay,variant:number){
  frame(b)
  const front=[green,0x723026,0x4e3a28,0x174554][variant]
  // A pair of closed roller doors, or one door next to a display case.
  const show=variant===0||variant===3
  const split=show?b.w*.57:b.w*.5
  shutter(b,.09,split,.346)
  if(show)ferryCase(b,(b.w+split)*.5,b.w-split-.204)
  else shutter(b,split,b.w-.093,.346)
  b.block(dark,split,1.409,.343,.116,2.833,.173)
  b.block(front,b.w/2,2.597,.371,b.w-.138,.603,.236)
  b.print(signs[variant],b.w*.5,2.605,.498,2.773,.482)
  b.block(bronze,b.w/2,2.949,.373,b.w+.024,.164,.349,1)
  b.light(0xffdb91,b.w/2,2.273,.427,b.w-.246,.031,.107)
  b.block(0x2b2d29,split*.5,1.403,.399,1.194,.414,.064)
  b.print(notice,split*.5,1.403,.435,1.132,.371)
  for(let i=0;i<10;i++){
    const x=(i+.5)*b.w/10
    b.trim(0xb08352,x,3.195,.257,.067,.339,.169,2)
  }
}

function gallery(b:Bay,tall=false){
  frame(b,tall)
  const n=Math.round(b.w/1.488),w=(b.w-.184)/n
  b.block(0x223337,b.w*.5,1.527,.115,b.w-.16,2.26,.041)
  b.block(timber,b.w*.5,.476,.169,b.w-.169,.489,.14,2)
  b.block(0xad8054,b.w*.5,.722,.209,b.w-.131,.075,.193,1)
  b.block(0x98623f,b.w*.5,2.685,.219,b.w-.163,.343,.209,2)
  for(let i=0;i<n;i++){
    const x=.092+(i+.5)*w
    // Narrow clerestory glazing, depth behind the frames and reveals.
    b.block(i%3?0x38515a:0x405256,x,1.586,.148,w-.075,1.743,.039)
    b.block(0x282820,x,2.033,.234,w,.049,.101)
    b.trim(0x996338,x+w*.5,1.652,.226,.088,2.236,.14,2)
    b.trim(0xccab70,x,2.287,.211,.032,.496,.081,1)
    b.glass(x,1.601,.271,w-.119,1.722)
    if(tall&&i%3===1){
      b.trim(0x303933,x,3.552,.227,w*.796,.713,.097)
      for(let j=0;j<7;j++)b.trim(0x785035,x,3.276+j*.089,.29,w*.756,.041,.072,2,0,-.375)
    }
  }
  for(let i=1;i<n;i+=5){
    const x=.092+(i+.5)*w
    b.trim(bronze,x,1.478,.28,w*.851,.725,.079,1)
    // Brass ship's wheel on an enamel panel.
    b.trim(green,x,1.478,.325,w*.799,.656,.03)
    for(let j=0;j<12;j++){
      const pt=(a:number,r:number):[number,number,number]=>[
        x+Math.cos(a*Math.PI/6)*r,1.478+Math.sin(a*Math.PI/6)*r,.384,
      ]
      b.rod(bronze,pt(j,.224),pt(j+1,.224),.014,1)
      if(j%2===0)b.rod(bronze,pt(j,0),pt(j,.29),.016,1)
    }
    b.trim(0xf4cd82,x,1.478,.392,.083,.083,.024,1)
    b.light(0xffedc4,x,2.538,.344,w*.816,.033,.104)
  }
}

function pilaster(b:Bay){
  // A projecting riser interrupts the window run on opposite faces.
  const x=5.662
  b.block(0xbc9671,x,2.189,.319,1.283,4.454,.66)
  b.block(dark,x,.204,.333,1.312,.446,.685)
  for(const h of [.442,2.728,4.172])b.block(bronze,x,h,.354,1.339,.083,.691,1)
  b.block(0x362e26,x,1.791,.665,.787,1.136,.069)
  for(let i=0;i<13;i++)b.trim(0x855440,x,1.297+i*.082,.71,.769,.045,.097,2,0,-.321)
}

function endGallery(b:Bay){
  gallery(b,true)
  const x=3.464
  b.tube(0xd4b489,x,2.162,.44,.383,4.495)
  b.tube(dark,x,.204,.44,.417,.455)
  for(const y of [.462,2.798,4.282])b.tube(bronze,x,y,.44,.407,.086,1)
}

function returnWall(b:Bay,display:boolean){
  frame(b)
  if(display){
    shutter(b,.091,3.074,.341)
    ferryCase(b,4.861,3.431)
    b.block(green,b.w/2,2.587,.339,b.w-.16,.68,.244)
    b.print(sign('小 輪 展 示 櫃','FERRY MODEL DISPLAY','#18473d','#fff0c5',493,94),b.w/2,2.593,.472,2.924,.482)
    b.light(0xffdf98,b.w/2,2.243,.39,b.w-.241,.041,.089)
  }else{
    b.block(0x324648,b.w/2,1.56,.179,b.w-.197,2.427,.123)
    b.print(pierPoster,b.w/2,1.561,.25,3.523,1.903)
    for(const x of [.923,1.496,b.w-1.496,b.w-.923]){
      b.trim(0xcb9056,x,1.569,.269,.065,2.451,.136,1)
    }
    b.light(0xffedc4,b.w/2,2.694,.32,3.625,.051,.123)
  }
}

// Twin service lifts at the approaches, with doors on the side facing the
// central hall. The lower landings follow the two different pavement levels.
const liftPlate=sign('升 降 機','LIFT','#214337','#fff5cf',272,81)
function lift(site:Arcade,inner:number,outer:number,low:number,high:number,landing:number){
  const left=inner<0
  const edge=(x:number,a:number,b:number)=>span(site,x,a,x,b)
  const front=left?edge(inner,high,low):edge(inner,low,high)
  const rear=left?edge(outer,low,high):edge(outer,high,low)
  const l=Math.min(inner,outer),r=Math.max(inner,outer)
  const bottom=landing-level-.38
  for(const b of [front,rear,span(site,l,high,r,high),span(site,r,low,l,low)]){
    const w=b.w,x=w*.5
    b.block(0x42545a,x,2.064+bottom*.5,.039,w+.106,4.128-bottom,.098)
    for(const u of [.047,x,w-.047])b.block(steel,u,2.064+bottom*.5,.109,.095,4.128-bottom,.103,1)
    for(const y of [bottom+.454,-1.053,-.056,2.579,3.977])b.block(steel,x,y,.105,w+.186,.137,.127,1)
    if(b===front)continue
    for(const y of [bottom+2.27,-.576,1.238,3.28]){
      b.glass(x,y,.162,w-.091,y< -1?3.478:y<0?.839:y<2?2.453:1.203)
    }
  }
  const x=front.w*.5
  for(const h of [0,landing-level]){
    front.block(0x292d2b,x,h+1.19,.191,2.071,2.417,.124)
    for(const d of [-1,1]){
      front.block(steel,x+d*.382,h+1.091,.263,.747,2.176,.078,1)
      front.block(0x7c8989,x+d*.871,h+1.126,.28,.194,2.284,.141,1)
      front.trim(0x263333,x+d*.382,h+1.382,.313,.374,.414,.031)
    }
    front.block(green,x,h+2.381,.29,2.065,.433,.137)
    front.print(liftPlate,x,h+2.384,.366,1.279,.373)
    front.trim(steel,x+1.197,h+1.129,.193,.24,.473,.093,1)
    for(const dy of [-.069,.069])front.trim(0x282d29,x+1.197,h+1.129+dy,.244,.066,.066,.025)
    front.light(0xffedd1,x,h+2.155,.319,1.508,.021,.037)
  }
}

export function centralArcade(parent:Group){
  const site=new Arcade(parent,[847.4,12,-797.36])
  for(const [x,z,start,zStart,end,zEnd,tip,zTip] of [
    [-3.7,3.47,-14.18,3.47,-21.714,3.452,-41.656,3.386],
    [3.762,3.251,14.07,3.266,21.604,3.293,41.55,3.336],
    [-3.695,-3.383,-14.176,-3.325,-21.71,-3.351,-41.651,-3.395],
    [3.767,-3.529,14.074,-3.512,21.608,-3.485,41.545,-3.444],
  ]){
    const panel=(u:number,v:number,p:number,q:number)=>
      (p-u)*z>0?span(site,u,v,p,q):span(site,p,q,u,v)
    gallery(panel(x,z,start,zStart))
    store(panel(start,zStart,end,zEnd),x<0?(z>0?0:1):(z>0?2:3))
    const wall=panel(end,zEnd,tip,zTip)
    gallery(wall,true)
    if(x*z>0)pilaster(wall)
  }
  returnWall(span(site,-3.7,3.45,-3.695,-3.383),true)
  returnWall(span(site,3.767,-3.529,3.762,3.251),false)
  endGallery(span(site,-41.651,-3.395,-41.656,3.386))
  endGallery(span(site,41.55,3.336,41.545,-3.444))
  lift(site,-56.322,-59.097,1.188,4.461,5.08)
  lift(site,56.216,58.991,-4.52,-1.247,4.56)
  site.end()
}
