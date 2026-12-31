import type {Edge,P} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// The survey seals three openings under the museum's podium. Each tuple
// describes the measured plane at the crossing of an existing path, the
// wall tangent and the opening's half-width, underside and lintel.
export const portals=[
  [-308.35,1.65,.066,.998,1.83,3.67,6.98], // 1056, oblique approach
  [-311.18,6.64,.777,.630,1.31,3.75,6.98], // 1055, to Salisbury Garden
  [-264.71,18.30,.520,.854,1.21,4.09,7.47], // 1077, end of covered walk
] as const

// Eight decimetre footprint segments still seal the two portals either
// end of the covered return. Terminate the paired outlines at the actual
// jambs. Do not disable wall collision across the rest of the platform.
export function fitArtWall(walls:{add:(x:number,z:number,u:number,v:number)=>void},x:number,z:number,u:number,v:number){
  // This seven-edge silhouette projects the top storey into an open
  // underpass. The survey solid ends at the second rest and is handled by
  // artBarriers. Keep every wall outside this isolated outline intact.
  if(x>=-264.81&&x<=-261.89&&z>=-26.01&&z<=-21.19){
    const ring=[[-262,-23.9],[-261.9,-22.4],[-263.2,-21.2],[-264.1,-21.5],
      [-264.8,-23.9],[-262.9,-25.9],[-262.8,-26]]
    const at=(a:number,b:number,i:number)=>Math.abs(a-ring[i][0])<.01&&Math.abs(b-ring[i][1])<.01
    return ring.some((_,i)=>at(x,z,i)&&(at(u,v,(i+1)%7)||at(u,v,(i+6)%7)))
  }
  if(x< -311||x> -308||z<.4||z>7)return false
  const match=(a:number,b:number,c:number,d:number)=>
    Math.abs(x-a)<.01&&Math.abs(z-b)<.01&&Math.abs(u-c)<.01&&Math.abs(v-d)<.01
  function end(i:number,sign:number,a:number,b:number){
    const [cx,cz,tx,tz,w]=portals[i]
    walls.add(a,b,cx+tx*w*sign,cz+tz*w*sign)
  }
  if(match(-308.1,1.4,-308.2,.5)||match(-308.5,1.9,-308.1,1.4)||match(-309.5,3.5,-308.5,1.9))return true
  if(match(-308.2,.5,-308.4,-2.8)||match(-308.5,.7,-308.8,-2.2))end(0,-1,u,v)
  else if(match(-309.5,3.5,-308.2,5.2))end(0,1,u,v)
  else if(match(-308.7,5.5,-310.2,3.5))end(0,1,x,z)
  else if(match(-309.9,6.8,-316.6,2.2)){
    end(1,-1,u,v)
    end(1,1,x,z)
  }else return false
  return true
}

// The harbour entrance opens on the first floor. The original pedestrian
// network (426135/426138) put the landing at 14.30, one gallery too high.
// Cross sections of the measured low wing B357691717702063A1 give four
// flights and three horizontal returns. Keep the shared node on the lip.
export const artLandingY=9.222
const profile=[
  [-274.60,4.0],[-273.41,4.02],[-271.35,5.112],[-269.30,5.112],
  [-266.55,6.492],[-264.475,6.492],[-261.775,7.812],[-259.45,7.812],[-256.775,artLandingY],
]
export const artRun=profile.map(([x,y])=>({x,z:-24.8-(x+274.6)*1.4/17.6,y}))
export const artTop=artRun[artRun.length-1]
export const artFlight=(e:Edge)=>e.kind===12&&Math.abs(e.line[0].x+274.6)<.05&&Math.abs(e.line[0].z+24.8)<.05
export const artTurn=(e:Edge)=>Math.hypot(e.line[0].x-artTop.x,e.line[0].z-artTop.z)<.03
export function fitArtWalk(line:P[]){
  const p=line[0]
  if(line.length===2&&Math.abs(p.x+274.6)<.05&&Math.abs(p.z+24.8)<.05&&Math.abs(line[1].x+257)<.05){
    line.splice(0,2,...artRun.map(a=>({...a})))
  }else if(line.length===3&&Math.hypot(p.x+257,p.z+26.2)<.05&&Math.abs(line[2].x+253.7)<.05){
    line[0]={...artTop}
    line[1].y=line[2].y=artLandingY
  }
}

const length=Math.hypot(3.2,.2)
export const landingU=3.2/length,landingV=-.2/length
export function artLandingPoint(along:number,inward:number):[number,number]{
  return [-257+along*landingU-inward*landingV,-26.2+along*landingV+inward*landingU]
}
// Extend the return across the measured porch, stopping at the closed
// doorway. Keep the service corridor behind it outside the walkable area.
export const doorDepth=5.14
export function entranceFloor(x:number,z:number,previous:number){
  if(x< -256||x> -252||z< -27||z> -20||Math.abs(previous-artLandingY)>.36)return
  const s=(x+257)*landingU+(z+26.2)*landingV,w=-(x+257)*landingV+(z+26.2)*landingU
  if(s>=1.59&&s<=3.94&&w>=.1&&w<=doorDepth)return artLandingY+.014
}

// The sea wall and museum wall flare by a few centimetres over the run.
export const stairCentre=(x:number)=>Math.min(0,(x+258)*.007)
export function artBarriers(m:Barriers){
  // At the eastern portal the survey wall turns away from the jamb.
  // Keep the actual frame and both short returns solid below the gallery.
  const [x,z,u,v,w,low,high]=portals[2]
  for(const side of [-w,w]){
    const a=x+side*u,b=z+side*v
    m.span(a-.13*v,b+.13*u,low,a+.13*v,b-.13*u,low,.07,0,high-low,true)
  }
  m.span(-264.083,19.335,low,-263.375,20.50,low,.02,0,high-low)
  m.span(-265.125,17.196,low,-264.812,17.00,low,.02,0,high-low)
  m.span(-264.812,17.00,low,-265.563,15.875,low,.02,0,high-low)
  for(let i=1;i<artRun.length;i++){
    const a=artRun[i-1],b=artRun[i],az=a.z+stairCentre(a.x),bz=b.z+stairCentre(b.x)
    // Closed masonry up to the third flight. Beyond this return, the
    // surveyed soffit is open and walkers pass beneath it.
    m.span(a.x,az,a.y,b.x,bz,b.y,1.49,i<=5?-6:-.83,-.248,true)
    for(const dir of [-1,1]){
      m.span(a.x,az+dir*1.29,a.y,b.x,bz+dir*1.29,b.y,.234,-.77,1.25)
    }
  }
  for(const [s,w,u,v] of [[.21,-1.10,4.1,-1.15],[.21,1.08,1.50,1.08],
    [1.50,1.08,1.5,doorDepth],[3.99,-1.1,3.99,doorDepth],[1.5,doorDepth,3.99,doorDepth]]){
    m.span(...artLandingPoint(s,w),artLandingY,...artLandingPoint(u,v),artLandingY,.065,-.91,w===doorDepth?2.45:1.16)
  }
}
