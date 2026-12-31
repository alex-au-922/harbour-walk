import type {Atlas} from './atlas.ts'

// Low, exposed edges of the East Tsim Sha Tsui survey. The lintels,
// recessed shop sills, viaduct bearings and covered stair landings have
// their own support, sometimes a second face at precisely the same Y.
type Base=(x:number,y:number,z:number)=>boolean
const bases=new Map<string,Base>([
  // Bus terminal wall, return to P1 and end of the Chatham stair cheek.
  // Keep the 4.456 m stair toe and its two upper landings intact.
  ['B361601749602063A0',(x,y,z)=>y<4.72&&(x< -639&&z>288||z<240.6&&x< -603)],
  ['B361811755501063A0',(_,y)=>y<4.67],
  ['B361841756201063A0',(_,y)=>y<4.67],
  ['B362011748601063A0',(_,y)=>y<4.67],
  // Back of the KF124 shaft only. Its public side has a raised apron.
  ['B362421743601063A0',(x,y,z)=>x> -722.1&&x< -719.8&&z>255.5&&z<258.6&&y<4.28],
  // Square arcade columns, lower shop fronts and the lip of the planter.
  ['B362801757302063A0',(x,y,z)=>y<4.61&&(z>403||x> -790.2&&z>348)],
  ['B363421772601063A0',(_,y)=>y<=4.72],
  // Only the outer skirt, below the returned threshold slabs.
  ['B363651765102063A0',(x,y,z)=>y<4.56||x> -825&&z>450&&z<490&&y<4.62],
  ['B364301771102063A0',(x,y,z)=>x> -884&&x< -880&&z>527&&z<531&&y<4.5],
  // The two small square feet beside the hotel and the exposed ends
  // of the stair supports. Keep the adjoining glass and its raised
  // kerb at their original heights, including the intermediate posts.
  ['I362621755103063A0',(x,y,z)=>x> -781&&x< -778&&z>430&&z<434&&y<4.55||
    y<4.1&&(Math.hypot(x+851.97,z-390.07)<.22||Math.hypot(x+854.60,z-387.03)<.22)],
  ['I364481767703063A0',(x,y,z)=>x> -1005.7&&x< -1005&&z>507.4&&z<508&&y<4.2]
])

export function fitEastPlinths(key:string,p:Float32Array,atlas:Pick<Atlas,'ground'>,ix:Uint16Array|Uint32Array){
  const id=key.slice(-18),base=bases.get(id)
  if(!base)return
  // Allow for hollows mid-span along the 16 m and 21 m walls.
  const overlap=id==='B363421772601063A0'||id==='B363651765102063A0'?.085:.055
  // The planter end and the paving share coordinates but have distinct
  // indices. Keep both faces of the deck, including shallow ramps.
  // The last flight's short end post has its own closed bottom cap.
  const deck=new Uint8Array(p.length/3)
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3
    if(p[a+1]>4.72&&p[b+1]>4.72&&p[c+1]>4.72)continue
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2]
    const r=p[c]-p[a],s=p[c+1]-p[a+1],t=p[c+2]-p[a+2]
    const ny=w*r-u*t
    if(ny<0&&id==='I364481767703063A0')continue
    if(ny*ny>(v*t-w*s)**2+(u*s-v*r)**2)
      deck[ix[i]]=deck[ix[i+1]]=deck[ix[i+2]]=1
  }
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    if(y<3.98||y>4.72||deck[i/3]||!base(x,y,z))continue
    p[i+1]=Math.min(y,atlas.ground(x,z)-overlap)
  }
}
