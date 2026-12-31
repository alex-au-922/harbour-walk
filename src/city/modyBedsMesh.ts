import * as T from 'three'
import { Kit } from '../model.ts'
import { random } from '../world.ts'
import type { Atlas } from './atlas.ts'
import { hotelPosts, modyPlanters } from './modyBeds.ts'

// Reuse the east promenade's low shrubs. The hotel garden is reddish
// stone with a narrow coping. P2 has pale stone with horizontal joints.
export function modyBedsMesh(atlas:Pick<Atlas,'ground'>,leaves:T.BufferGeometry,leaf:T.Material){
  const root=new T.Group(),k=new Kit(root),rng=random(13242)
  root.name='Hotel garden and P2'
  for(const {red,s,t,width,depth,at,yaw,bottom,top} of modyPlanters(atlas)){
    const piece=(color:number,dx:number,dz:number,y:number,w:number,h:number,d:number)=>{
      const {x,z}=at(s+dx,t+dz)
      k.block(color,x,y,z,w,h,d,[0,yaw,0])
    }
    const style=red?0x884f3f:0xaea599,h=top-bottom
    piece(red?0x452d26:0x776d5e,width/2,depth/2,bottom+h/2-.042,width-.038,h-.084,depth-.038)
    const count=Math.ceil(width/(red?1.42:1.1)),panel=width/count
    for(let i=0;i<count;i++){
      const x=panel*(i+.5)
      piece(style,x,depth/2,bottom+h/2-.024,panel-.01,h-.048,depth-.012)
      piece(red?0xb07d69:0xc5bfb1,x,depth/2,top-.024,panel-.009,.048,depth)
    }
    if(!red)for(const level of [.182,.326]){
      for(const dz of [.006,depth-.006])piece(0x81786d,width/2,dz,top-level,width-.014,.009,.006)
      for(const dx of [.005,width-.005])piece(0x81786d,dx,depth/2,top-level,.006,.009,depth-.014)
    }
    piece(0x392f24,width/2,depth/2,top+.006,width-.28,.016,depth-.28)
    const nx=Math.round(width/.81),nz=Math.round(depth/.93)
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const a=s+(i+.5)*width/nx,b=t+(j+.5)*depth/nz
      // Keep all four slanted supports in the earth of the large bed,
      // with enough room for the feet to widen on the way up.
      if(red&&Math.min(Math.abs(a-1.54),Math.abs(a-5.1))<.8&&Math.abs(b-4.98)>1.)continue
      const {x,z}=at(a,b),size=.86+.25*rng()
      k.form(leaves,leaf,[x,top+.012,z],[size,.245+.176*rng(),size],
        [0,6.28*rng(),0],rng()<.4?0xdce9cc:0xfff7e5)
    }
  }
  const post=new T.CylinderGeometry(1,1,1,14)
  for(const {x,z,height,radius,light} of hotelPosts){
    const y=atlas.ground(x,z),stone=light?0xc8c5b8:0x322e2b
    const column=(t:number,b:number,r:number,c:number)=>k.form(post,c,[x,y+(t+b)*.5,z],[r,t-b,r])
    column(height-.025,-.07,radius,stone)
    column(height,height-.025,radius-.018,stone)
    column(height-.139,height-.174,radius+.002,light?0x8d8a7e:0xbdb69d)
    column(.068,.012,radius+.005,light?0xb0aca1:0x211f20)
  }
  k.end()
  return root
}

