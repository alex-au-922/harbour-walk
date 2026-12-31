import type { Kit, V } from '../model.ts'
import type { Barriers } from './barriers.ts'

// Outer breaklines of the Hung Hom Bypass approach, x,z,deck level.
// The fitted I364971769207063A0 road ribbons (parts 76/77) include
// the crash rails but leave the fill exposed below the running surface.
// Stop at the first solid parapet. The KF104 ramp is a separate structure.
const seaward=[
  [-994.246,512.036,4.170],[-997.242,515.003,4.222],[-1000.238,517.971,4.350],
  [-1003.243,520.938,4.555],[-1006.238,523.905,4.681],[-1009.037,526.986,4.800],
  [-1012.408,530.229,5.018],[-1015.234,533.245,5.212],[-1018.240,536.131,5.406],
  [-1021.235,539.017,5.601],[-1021.949,539.700,5.646],
]
const inland=[
  [-977.658,530.373,4.230],[-979.719,532.205,4.258],[-982.724,534.863,4.370],
  [-985.720,537.521,4.535],[-988.725,540.188,4.690],[-991.720,542.846,4.779],
  [-996.472,547.057,4.920],[-999.674,549.707,5.136],[-1003.139,552.756,5.357],
]
function segments(points:number[][],side:number,half:number){
  return points.slice(1).map(([u,v,h],i)=>{
    const [x,z,y]=points[i],dx=u-x,dz=v-z,l=Math.hypot(dx,dz)
    // Unit normal towards the existing solid core.
    const nx=side*dz/l,nz=-side*dx/l
    return {x,z,u,v,y,h,dx,dz,l,nx,nz,half}
  })
}
const faces=[...segments(seaward,1,1.34),...segments(inland,-1,.27)]

export function bypassBarriers(walls:Barriers){
  // Overlap the core inward only. Match the sloping edge in plan as
  // well as in elevation, leaving the lower traffic lane clear.
  for(const {x,z,u,v,y,h,nx,nz,half} of faces){
    const a=nx*(half-.045),b=nz*(half-.045)
    walls.span(x+a,z+b,y,u+a,v+b,h,half,-1.75,.95,true)
  }
  // The existing solid parapet (part 67) starts just outside the core.
  // Follow its first 3.4 m until the core blocks entry to the wall.
  walls.span(-1021.691,539.661,4.707,-1024.135,542.030,4.91,.22,-.25,1.70,true)
}

export function bypassMasonry(k:Kit){
  const shades=[0xb69d80,0xa89178,0xbdab94,0xac967e,0xbda58a]
  for(const {x,z,y,h,dx,dz,l,nx,nz} of faces){
    const base=Math.max(y,4.29),rise=Math.max(h,4.29)-base
    const rot:V=[0,Math.atan2(-dz,dx),Math.atan2(rise,l)]
    const length=Math.hypot(l,rise)
    function block(color:number,t:number,length:number,below:number,height:number,depth:number){
      k.block(color,x+t*dx+.12*nx,base+t*rise-below,z+t*dz+.12*nz,length,height,depth,rot)
    }
    const height=Math.max(y,h)-3.98
    block(0x746b60,.5,length+.018,height*.5,height,.258)
    block(0xd2bfa3,.5,length+.014,-.014,.092,.33)
    // Stagger short stone courses below the cap. The last course is
    // embedded into the lower carriageway, even across a terrain seam.
    const n=Math.ceil(l/.55)
    for(let row=0;row<Math.ceil(height/.194);row++){
      for(let j=0;j<n+(row%2);j++){
        const a=Math.max(0,(j-.5*(row%2))/n),b=Math.min(1,(j+1-.5*(row%2))/n)
        block(shades[(row*3+j)%shades.length],(a+b)/2,length*(b-a)-.012,.129+.194*row,.182,.303)
      }
    }
  }
}
