import type * as T from 'three'
import type {Atlas} from './atlas.ts'
import type {Light} from './weather.ts'
import {Decorations,frame,winterMaterials,type Point} from './christmasLights.ts'
import {islandAlerts,islandFittings,islandRuns,fittingSizes} from './islandStreetSite.ts'

type At=ReturnType<typeof frame>
const green=0x204942,aluminium=0x959f9f,steel=0x718389

// A shallow box without a hidden underside. The same local axes are
// used for stone trim, seat planks, reflectors and the oval lamp frames.
function slab(d:Decorations,at:At,x:number,y:number,z:number,w:number,h:number,l:number,c:number){
  const a=x-w/2,b=x+w/2,p=z-l/2,q=z+l/2,k=y+h
  d.quad(at(a,k,p),at(a,k,q),at(b,k,q),at(b,k,p),c)
  for(const u of [a,b])d.quad(at(u,y,p),at(u,k,p),at(u,k,q),at(u,y,q),c)
  for(const v of [p,q])d.quad(at(a,y,v),at(b,y,v),at(b,k,v),at(a,k,v),c)
}

function fitting(d:Decorations,atlas:Atlas,{site:{x,z,yaw},kind}:typeof islandFittings[number]){
  const at=frame([x,atlas.ground(x,z),z],yaw),[w,l]=fittingSizes[kind]
  if(kind==='seat'){
    for(const u of [-.84,.84]){
      slab(d,at,u,-.15,0,.18,.54,.53,0x978878)
      d.tube([at(u,.34,-.21),at(u,.86,-.297)],.042,green,51,7)
      d.tube([at(u,.43,-.18),at(u,.66,-.2),at(u,.66,.164),at(u,.43,.2)],.027,green,51,7)
    }
    for(let i=0;i<6;i++)slab(d,at,0,.38,.264-i*.098,w,.064,.088,i%2?0xa77147:0xb17a50)
    for(let i=0;i<3;i++)slab(d,at,0,.526+i*.125,-.227-i*.02,w,.113,.069,i%2?0x97603c:0xb77d50)
  }else if(kind==='planter'){
    // Sink the granite base through the sloped ground, retaining a level
    // coping. Alternate burgundy leaves along the Yiu Sing Street edge.
    slab(d,at,0,-.22,0,w-.07,.568,l-.07,0x9c897a)
    slab(d,at,0,.348,0,w,.096,l,0xc1ad97)
    slab(d,at,0,.444,0,w-.22,.01,l-.22,0x544334)
    for(let i=0;i<14;i++){
      const u=(i-6.5)*.238,h=.66+.048*Math.sin(x+i),red=z< -880&&i%4<2
      for(let j=-1;j<=1;j++){
        const v=j*.235,c=red?[0x73414b,0x963f51,0x79404e]:[0x477045,0x69873e,0x416241]
        const y=h-.075*j*j
        d.drum(at(u,.451,v),.174,y-.451,c[j+1],6,6)
        for(let k=0;k<5;k++){
          const t=k*2.4+i,dx=.127*Math.sin(t),dz=.127*Math.cos(t)
          d.tri(at(u-dz*.45,y-.055,v+dx*.45),at(u+dx,y+.077+.054*Math.sin(i*3+k),v+dz),
            at(u+dz*.45,y-.055,v-dx*.45),k%2?c[j+1]:red?0xb46265:0x7b954d)
        }
      }
    }
  }else if(kind==='bin'){
    d.drum(at(0,-.06),.29,.161,0x1a3533,45,12)
    d.drum(at(0,.1),.27,.61,0x12523c,55,16)
    d.drum(at(0,.71),.24,.206,0x152326,12,16)
    for(const u of [-.238,.238])d.drum(at(u,.68),.031,.27,green,38,6)
    d.drum(at(0,.901),.278,.054,0x105b40,62,16)
    d.drum(at(0,.954),.255,.054,0x145c42,62,16)
    d.drum(at(0,1.007),.205,.037,0x206646,62,16)
  }else if(kind==='lowLight'){
    d.drum(at(0,-.08),.112,.72,green,53,10)
    d.drum(at(0,.64),.112,.15,0xf9eabc,255,10)
    d.drum(at(0,.79),.13,.04,green,53,10)
    d.bulb(at(0,.698),1.15,0xffe8ac)
  }else if(kind==='lantern'){
    d.drum(at(0,-.13),.13,.4,green,51,9)
    d.drum(at(0,.26),.075,4.27,green,52,9)
    d.tube([at(0,3.8),at(0,4.44,.54),at(0,4.44,.78)],.038,green,48,7)
    d.drum(at(0,4.32,.74),.308,.11,green,68,16)
    d.drum(at(0,4.28,.74),.227,.04,0xffedc4,255,16)
    d.bulb(at(0,4.258,.74),2.14,0xffe5ab)
  }else{
    d.drum(at(0,-.119),.155,.29,steel,63,9)
    d.drum(at(0,.17),.112,1.16,aluminium,72,9)
    d.drum(at(0,1.33),.077,6.96,aluminium,72,9)
    for(const s of [-1,1]){
      d.tube([at(0,8.164),at(0,8.401,1.95*s)],.049,aluminium,69,7)
      slab(d,at,0,8.332,2.15*s,.39,.155,.837,0x808e90)
      slab(d,at,0,8.302,2.18*s,.327,.03,.634,0xffefce)
      d.bulb(at(0,8.273,2.18*s),2.77,0xffefce)
    }
  }
}

function along(atlas:Atlas,x:number,z:number,yaw:number){
  const u=Math.cos(yaw),v=-Math.sin(yaw)
  return (t:number,h:number,j=0):Point=>{
    const a=x+t*u-j*v,b=z+t*v+j*u
    return [a,atlas.ground(a,b)+h,b]
  }
}
function guard(d:Decorations,at:At,length:number){
  const n=Math.ceil(length/1.87),w=length/n
  for(let i=0;i<=n;i++){
    const s=i*w
    d.drum(at(s,-.076),.065,.19,0x586063,44,7)
    d.drum(at(s,.114),.036,.93,steel,72,7)
    if(i===0||i===n)d.drum(at(s,.84),.039,.084,0xe1b34e,66,7)
    if(i===n)continue
    for(const h of [.169,.826,1.015])d.tube([at(s,h),at(s+w,h)],h>1?.03:.022,aluminium,75,6)
    for(let j=1;j<12;j++){
      const p=s+w*j/12
      d.tube([at(p,.169),at(p,.826)],.012,steel,61,4)
    }
    // The kerb is interrupted along with the pickets. No raised slab
    // across a zebra crossing or through the open side of a taxi stand.
    slab(d,at,s+w/2,-.065,0,w,.146,.206,0xb1aba0)
  }
}

// Ground decals are local geometry. Sample every corner against the
// modified DTM so the narrow grating follows the changes in grade.
function stripe(d:Decorations,at:At,a:number,b:number,u:number,v:number,h:number,c:number){
  d.quad(at(a,h,u),at(a,h,v),at(b,h,v),at(b,h,u),c)
}
function pavement(d:Decorations,at:At,length:number,drain:boolean){
  const n=Math.ceil(length/.3),w=length/n
  for(let i=0;i<n;i++){
    const a=w*i,b=a+w
    if(drain){
      stripe(d,at,a,b,-.127,.127,.013,0x73736b)
      stripe(d,at,a,b,-.09,.09,.017,0x2c3434)
      for(let j=0;j<4;j++)stripe(d,at,a+j*w/4,a+j*w/4+.018,-.092,.092,.021,0x636c67)
    }else{
      stripe(d,at,a,b-.006,-.151,.151,.015,0xc6a159)
      for(const v of [-.103,-.034,.034,.103])
        stripe(d,at,a+.013,b-.017,v-.018,v+.018,.021,0xe5c675)
    }
  }
}
function alert(d:Decorations,at:At,turn:boolean){
  const n=turn?2:6
  // The inset grout bed follows the same grade as the tiles. A 4 mm
  // joint should reveal mortar, never the underlying red pavement.
  for(let i=-1;i<=0;i++)for(let j=-n/2;j<n/2;j++)
    stripe(d,at,i*.3,i*.3+.3,j*.3,j*.3+.3,.019,0x937c52)
  for(let i=-1;i<=0;i++)for(let j=-n/2;j<n/2;j++){
    const a=i*.30,u=j*.30
    stripe(d,at,a,a+.296,u,u+.296,.025,0xd6ad58)
    for(let p=0;p<4;p++)for(let q=0;q<4;q++){
      const x=a+.038+.074*p,z=u+.038+.074*q
      stripe(d,at,x-.014,x+.014,z-.014,z+.014,.033,0xffdf84)
    }
  }
}

export function islandStreet(scene:T.Scene,atlas:Atlas,light:Light){
  const districts=['Outlying island piers','Pier 7 forecourt','Man Yiu Street','Public pier approach','Central promenade']
  const areas=districts.map(()=>new Decorations())
  const zone=(x:number,z:number)=>areas[x>976?0:x>803&&z> -867?1:x>803?2:z> -940?3:4]
  for(const item of islandFittings)fitting(zone(item.site.x,item.site.z),atlas,item)
  for(const {a,b,kind} of islandRuns){
    const d=zone(a.x,a.z),length=Math.hypot(b.x-a.x,b.z-a.z)
    const at=along(atlas,a.x,a.z,-Math.atan2(b.z-a.z,b.x-a.x))
    if(kind==='guard')guard(d,at,length)
    else pavement(d,at,length,kind==='drain')
  }
  for(const {x,z,yaw} of islandAlerts)alert(zone(x,z),along(atlas,x,z,yaw),x<800)
  const mat=winterMaterials(light,{value:0},light.noiseTex.value)
  const parts=areas.map((d,i)=>d.build(districts[i],mat.paint,mat.bulbs,0))
  for(const {solid,bulbs} of parts){
    solid.layers.enable(2)
    scene.add(solid,bulbs)
  }
  return (eye:T.Vector3)=>{
    for(const {bounds,solid,bulbs} of parts){
      const distance=bounds.distanceToPoint(eye)
      solid.visible=distance<151
      bulbs.visible=distance<112&&light.sun.value<1
    }
  }
}
