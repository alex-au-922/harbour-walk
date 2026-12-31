import {BufferAttribute,type BufferGeometry,type Vector4} from 'three'

// Central Plaza, 18 Harbour Road. The survey resolves the four-sided
// illuminated shaft, but ends partway up the mast. Its four upper corners
// average (-415.35,-1503.1). The 374 m architectural tip is relative to the
// local 3.6 m datum, not to harbour water.
// https://www.gohk.gov.hk/en/spots/spot_detail.php?spot=Central+Plaza+Lightime%3Csup%3ETM%3C%2Fsup%3E
const shaft=3335
const collars=[
  [353.4,.81],[354.4,.81],[354.6,1.01],[355,1.01],[355.2,.75],
  [363.1,.54],[363.2,.76],[363.6,.76],[363.8,.52],
  [371.2,.34],[371.3,.51],[371.7,.51],[371.8,.32],
  [374.1,.24],[374.2,.39],[374.7,.39],[374.8,.20],[377.6,.16]
] as const

// Append only to the shaft's own chunk, in the same packed decimetres.
// Do not stretch its measured top face: that face carries a Symphony rig.
export function addCentralSpire(geometry:BufferGeometry){
  const meta=geometry.getAttribute('meta')
  if(!meta.array.includes(shaft))return
  const p=geometry.getAttribute('position')
  let top=-1
  for(let i=0;i<meta.count;i++){
    if(meta.getW(i)!==shaft)continue
    if(p.getY(i)>3545)return
    if(p.getY(i)===3545)top=i
  }
  if(top<0)return
  const sides=8,start=p.count,total=start+sides*collars.length
  const xyz=new Int16Array(total*3),info=new Int16Array(total*4)
  xyz.set(p.array)
  info.set(meta.array)
  const faces=Array.from(geometry.index!.array)
  for(const [row,[height,radius]] of collars.entries()){
    for(let i=0;i<sides;i++){
      const angle=i*Math.PI*2/sides
      const a=start+row*sides+i,b=start+row*sides+(i+1)%sides
      xyz[3*a]=Math.round((-415.35-600+radius*Math.cos(angle))*10)
      xyz[3*a+1]=Math.round(10*height)
      xyz[3*a+2]=Math.round((-1503.1+radius*Math.sin(angle))*10)
      info.set([meta.getX(top),3776,meta.getZ(top),shaft],a*4)
      if(row)faces.push(a-sides,a,b,b,b-sides,a-sides)
    }
  }
  for(let i=1;i<sides-1;i++)faces.push(total-sides,total-sides+i+1,total-sides+i)
  geometry.setAttribute('position',new BufferAttribute(xyz,3))
  geometry.setAttribute('meta',new BufferAttribute(info,4))
  geometry.setIndex(faces)
}

// Use the same room / programme clock as the other timepieces. At each
// quarter the next colour advances by one band, from the top down.
// https://www.centralplaza.com.hk/   https://www.hko.gov.hk/en/gts/time/hktime_CentralPlaza.htm
export function lightime(ms:number,out:Vector4){
  const minute=((Math.floor(ms/60000)+480)%1440+1440)%1440
  if(minute>360&&minute<1080)return out.set(-1,-1,-1,-1)
  const hour=Math.floor(minute/60)%6,next=(hour+1)%6,quarter=Math.floor(minute%60/15)
  return out.set(quarter>=1?next:hour,quarter>=2?next:hour,quarter>=3?next:hour,hour)
}

export const centralSpire=`
uniform vec4 plazaClock;
const vec3 neon[6]=vec3[6](vec3(1.,.092,.058),vec3(1.,.963,.896),vec3(.54,.19,1.),
  vec3(1.,.797,.055),vec3(1.,.184,.584),vec3(.103,.95,.48));
vec3 spireLight(vec3 p,vec3 normal,float day,float px){
  vec3 steel=mix(vec3(.24,.253,.282),vec3(.84,.815,.76),day)*(.78+.18*normal.x-.11*normal.z);
  if(p.y<354.4){
    float row=(354.4-p.y)/5.4;
    int index=int(plazaClock[clamp(int(row),0,3)]);
    float tubes=1.-band(row,.043,px*.058);
    // The slender tubes resolve individually up close, merging into
    // one readable band from the far shore and in the water reflection.
    float u=abs(normal.x)>abs(normal.z)?p.z+1503.1:p.x+415.35;
    float detail=1.-smoothstep(.13,.55,px);
    float grille=band(u*3.8,.11,px*1.2)*detail;
    float gasket=band(row,.083,px*.058)*detail;
    if(index>=0){
      float intensity=1.41-detail*.21-.32*grille-.39*gasket;
      vec3 hue=neon[index]*intensity+vec3(.16,.115,.08)*detail*(1.-grille);
      return mix(steel*.68,hue,tubes);
    }
    return steel*(.48+.35*tubes-.19*grille-.08*gasket);
  }
  float beacon=bar(p.y-374.45,.26,px*.31);
  return mix(steel,vec3(1.,.12,.065),beacon*(1.-day*.5));
}
`
