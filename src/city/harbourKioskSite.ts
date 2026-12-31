// The LCSD plan places the kiosk between the MTR ventilator and the
// Avenue. Survey parcel 3856, E835834.15 N817162.05. The local -Z side
// serves the waterfront, +X is the drinking fountain facing the museum.
// https://www.lcsd.gov.hk/en/hkcc/common/images/Maps/HKCC%20Site%20Map_202212.pdf
export const kioskSite={x:-314.15,z:-17.95,y:4,yaw:.26} as const
const c=Math.cos(kioskSite.yaw),s=Math.sin(kioskSite.yaw)
export const kioskAt=(u:number,v:number)=>({
  x:kioskSite.x+c*u+s*v,z:kioskSite.z-s*u+c*v
})

// Arc centres of the two broad front corners and two shorter back
// corners. Floor, counter, fins and wall segments all use one perimeter.
type Corner=[number,number,number]
const corners:Corner[]=[[1.91,-2.85,1.26],[2.15,3.14,.86],[-2.31,3.14,.86],[-1.84,-2.85,1.26]]
export function kioskRim(inset=0,steps=6){
  const points=[]
  for(const [j,[x,z,r]] of corners.entries())for(let k=0;k<=steps;k++){
    const a=(j-1+k/steps)*Math.PI*.5,nx=Math.cos(a),nz=Math.sin(a)
    points.push({x:x+(r-inset)*nx,z:z+(r-inset)*nz,nx,nz})
  }
  return points
}

export function legacyKioskWall(x:number,z:number,a:number,b:number){
  return x>=-318.41&&x<=-310.09&&z>=-22.11&&z<=-12.99&&
         a>=-318.41&&a<=-310.09&&b>=-22.11&&b<=-12.99
}
export function kioskWalls(walls:{add:(x:number,z:number,a:number,b:number)=>void}){
  const p=kioskRim()
  p.splice(6,1,{x:3.49,z:-3.07,nx:1,nz:0},{x:3.49,z:-1.66,nx:1,nz:0},{x:3.17,z:-1.66,nx:1,nz:0})
  const path=p.map(({x,z})=>kioskAt(x,z))
  for(const [i,u] of path.entries()){
    const v=path[(i+1)%path.length]
    walls.add(u.x,u.z,v.x,v.z)
  }
}
