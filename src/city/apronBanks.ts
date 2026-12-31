import type { Kit } from '../model.ts'

// The 5 m mesh cannot fit both sides of these short stair heads.
// Keep the original landings, stepping their exposed sides down to
// the soil. All strips use the local axes of the surveyed walk.
function bank(x:number,z:number,endX:number,endZ:number,first:number,n:number){
  const dx=endX-x,dz=endZ-z,length=Math.hypot(dx,dz)
  return {x,z,length,first,n,s:dx/length,c:dz/length}
}
const garden=bank(-337.1,3.2,-347.3,14.4,5.95,12)
const west=bank(53.7,153.5,42.1,156.1,6.54,10)
const width=1.34,end=.13,run=.32,rise=.156

export function apronBanks(k:Kit){
  for(const {x,z,length,first,n,s,c} of [garden,west]){
    for(let j=0;j<n;j++){
      const y=first-j*rise,w=width+j*run,h=length/2+end+j*run
      for(const sign of [-1,1]){
        const u=sign*(w+run/2),v=length/2,t=v+sign*(h+run/2)
        const yaw=Math.atan2(s,c)
        k.block(0xaea797,x+u*c+v*s,y-.09,z-u*s+v*c,run,.18,2*h,[0,yaw,0])
        k.block(0xaea797,x+t*s,y-.09,z+t*c,2*(w+run),.18,run,[0,yaw,0])
      }
    }
  }
}

export function bankHeight(x:number,z:number,y:number,previous:number){
  const b=x< -330&&x> -355&&z> -5&&z<23?garden:
    x>34&&x<61&&z>146&&z<164?west:undefined
  if(!b)return y
  const dx=x-b.x,dz=z-b.z
  const lateral=Math.abs(dx*b.c-dz*b.s)-width
  const along=Math.abs(dx*b.s+dz*b.c-b.length/2)-b.length/2-end
  const i=Math.floor(Math.max(lateral,along)/run)
  if(i<0||i>=b.n)return y
  const h=b.first-i*rise
  if(h<=previous+.28)return Math.max(y,h)
  // A walk onto the next tread takes the branch above. A ground pin
  // underneath the 18 cm slab still needs the full standing height.
  return h-y>.18&&h-y<1.7+.18?null:y
}
