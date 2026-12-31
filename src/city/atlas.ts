import {fitKF124} from './kf124.ts'
import {pierEightCorner} from './pierTowers.ts'
import {fitCentreWalk,joinCentreWalk} from './cultureStairs.ts'
import {fitDomeWall} from './domeWalk.ts'
import {legacyKioskWall,kioskWalls} from './harbourKioskSite.ts'
import {fitGardenWall} from './pierGardenWalls.ts'
import {islandFront} from './publicThresholds.ts'
import {oldPlazaWall} from './anchorSite.ts'
import {clearPierCorner} from './manKwong.ts'
import {fitArtWall} from './artSite.ts'
import {stationMouth} from './subway.ts'
import {westWalk,westWall,westInterior} from './westWalk.ts'
import {pierLinks,pierSurvey} from './pierLinks.ts'
import { walkSurvey } from './footpaths.ts'
import { sceneFile } from './cache.ts'
import { rerouteDeck } from './crowdRoutes.ts'
import { pierFacadeWall, pierPath, pierWalls } from './pierPassage.ts'
import { prepareTerrain } from './stairTerrain.ts'
import {assetURL,bay} from './coverage.ts'
import {gardenHeight,type GardenPatch} from './gardenSteps.ts'
import {prepareQuayTerrain} from './quayTerrain.ts'
import { clamp } from '../world.ts'
import { type XYZ, limits as L } from './city.ts'
export type P = XYZ
export type Shore = {
  walkWalls?:import('./surveyWalls.ts').WalkWalls
  ponds:Record<string,[number,number]>
  land:number[][]; piers:number[][]; green:number[][]; water:number[][]; coast:number[][];
  drives:Record<string,[number,number,number][]>
  streets:[number,number,number,number[]][]; trees:[number,number][]; ferry:number[]
}
export type Edge={a:number;b:number;kind:number;flags:number;name:string;line:P[];length:number;closed?:'heritage-interior'|'ets-subway'}
export type Near={edge:Edge; i:number; t:number; d:number; p:P; along:number}
export type Wall=[number,number,number,number]
export const distance=(a:P,b:P)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
export const mix=(a:number,b:number,f:number)=>a+(b-a)*f
export const lerp=(a:P,b:P,t:number):P=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y,b.y,t)})
export function project(x:number,z:number,ax:number,az:number,bx:number,bz:number){
  const dx=bx-ax,dz=bz-az
  return clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1)
}
export class Journey {
  dist=[0]
  length=0
  constructor(readonly points:P[]){
    for(let i=1;i<points.length;i++)this.dist[i]=this.length+=distance(points[i-1],points[i])
  }
  at(m:number):P{
    if(m<=0)return this.points[0]
    if(m>=this.length)return this.points[this.points.length-1]
    let a=0,b=this.points.length-1
    while(b-a>1){const i=(a+b)>>1;if(this.dist[i]>m)b=i;else a=i}
    return lerp(this.points[a],this.points[b],(m-this.dist[a])/(this.dist[b]-this.dist[a]||1))
  }
}
class Buckets<T> {
  data=new Map<number,T[]>()
  constructor(readonly side:number){}
  private key(x:number,z:number){return Math.floor(x/this.side)+Math.floor(z/this.side)*16384}
  add(a:number,b:number,c:number,d:number,item:T,pad:number){
    for(let j=Math.floor((Math.min(b,d)-pad)/this.side); j<=Math.floor((Math.max(b,d)+pad)/this.side); j++)
      for(let i=Math.floor((Math.min(a,c)-pad)/this.side);i<=Math.floor((Math.max(a,c)+pad)/this.side);i++){
        const k=i+j*16384
        const bin=this.data.get(k)
        if(bin)bin.push(item);else this.data.set(k,[item])
      }
  }
  get(x:number,z:number){return this.data.get(this.key(x,z))??[]}
}
export class Walls {
  private bins=new Buckets<Wall>(14)
  readonly segments:Wall[]=[]
  constructor(bytes:ArrayBuffer){
    const s=new Int16Array(bytes)
    let pier=false,kiosk=false
    for(let i=0;i<s.length;i+=4){
      const x=s[i]/10+600,z=s[i+1]/10,u=s[i+2]/10+600,v=s[i+3]/10
      if(oldPlazaWall(x,z,u,v))continue
      if(bay&&pierEightCorner(this,x,z,u,v))continue
      if(bay&&fitGardenWall(this,x,z,u,v))continue
      if(bay&&islandFront(this,x,z,u,v))continue
      if(bay&&fitDomeWall(this,x,z,u,v))continue
      if(fitArtWall(this,x,z,u,v))continue
      if(bay&&westWall(this,x,z,u,v))continue
      if(legacyKioskWall(x,z,u,v)){kiosk=true;continue}
      if(pierFacadeWall(x,z,u,v)){pier=true;continue}
      this.add(x,z,u,v)
    }
    if(pier)pierWalls(this)
    if(kiosk)kioskWalls(this)
  }
  add(x:number,z:number,u:number,v:number){const wall:Wall=[x,z,u,v];this.bins.add(x,z,u,v,wall,1.2);this.segments.push(wall)}
  push(x:number,z:number,r:number){
    for(const [a,b,c,d] of this.bins.get(x,z)){
      const t=project(x,z,a,b,c,d), dx=x-mix(a,c,t),dz=z-mix(b,d,t)
      const q=dx*dx+dz*dz
      if(q>=r*r||q<1.e-12)continue
      const scale=r/Math.sqrt(q)-1
      x+=dx*scale;z+=dz*scale
    }
    return {x,z}
  }
  test(x:number,z:number,r=.27){
    for(const [a,b,c,d] of this.bins.get(x,z)){
      const t=project(x,z,a,b,c,d)
      if((x-mix(a,c,t))**2+(z-mix(b,d,t))**2<r*r)return true
    }
    return false
  }
}
type Arc={id:number;edge:Edge}
export class Paths {
  edges:Edge[]=[]
  private nodes:Arc[][]=[]
  private passages:Edge[]=[]
  private cells=new Buckets<Edge>(32)
  private group:number[]=[]
  private sizes:number[]=[]
  private stationGroup?:number
  private routeThreshold=501
  constructor(buffer:ArrayBuffer){
    const view=new DataView(buffer)
    const namesIndex:number[]=[]
    let offset=4
    for(let i=0;i<view.getUint32(0,true);i++){
      const kind=view.getUint8(offset),flags=view.getUint8(offset+1),n=view.getUint16(offset+4,true)
      const a=view.getUint32(offset+8,true),b=view.getUint32(offset+12,true)
      namesIndex.push(view.getUint16(offset+2,true))
      offset+=16
      const survey:P[]=[]
      let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity,length=0
      for(let j=0;j<n;j++){
        const x=600+view.getInt16(offset,true)/10,y=view.getInt16(offset+2,true)/10,z=view.getInt16(offset+4,true)/10
        offset+=6
        survey.push(pierPath({x,y,z}))
      }
      walkSurvey(survey)
      if(bay)fitKF124(survey,kind)
      if(bay){clearPierCorner(survey);fitCentreWalk(survey,kind)}
      const closed=bay?westWalk(survey)??stationMouth(survey):undefined
      // Map pins project onto these lines before a journey is planned.
      // Keep even their intermediate points out of deck openings.
      const line=(bay&&pierSurvey(survey))||(kind===2?rerouteDeck(survey):survey)
      for(let j=0;j<line.length;j++){
        const p=line[j]
        left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.max(top,p.z);bottom=Math.min(bottom,p.z)
        if(j)length+=distance(p,line[j-1])
      }
      const edge:Edge={a,b,kind,flags,name:'',line,length}
      // Retain source rows and IDs for the audit. Enclosed links have no
      // navigable endpoints, local map index or outgoing directions.
      this.edges.push(edge)
      this.nodes[a]??=[]
      this.nodes[b]??=[]
      if(closed){edge.closed=closed;continue}
      this.cells.add(left,bottom,right,top,edge,14)
    }
    const names:string[]=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,offset)))
    this.edges.forEach((e,i)=>e.name=names[namesIndex[i]])
    if(bay)joinCentreWalk(this.edges)
    for(const edge of this.edges){
      if(edge.closed)continue
      const {a,b}=edge
      this.nodes[a].push({id:b,edge});this.nodes[b].push({id:a,edge})
    }
    if(bay)this.passages=pierLinks(this.edges)
    for(const edge of this.passages){
      this.nodes[edge.a].push({id:edge.b,edge})
      this.nodes[edge.b].push({id:edge.a,edge})
    }
    for(let i=0;i<this.nodes.length;i++){
      if(this.group[i]!=null)continue
      const id=this.sizes.length,open=[i]
      this.group[i]=id
      let n=0
      while(open.length){
        const j=open.pop()!;n++
        for(const arc of this.nodes[j]??[])if(this.group[arc.id]==null){
          this.group[arc.id]=id;open.push(arc.id)
        }
      }
      this.sizes.push(n)
    }
    // The exterior Chatham Road footway remains a legitimate local walk.
    // Snapping these destinations back to the large network would draw a
    // straight shortcut across the sealed panel at the subway entrance.
    const station=this.edges.find(e=>e.closed==='ets-subway')
    if(station)this.stationGroup=this.group[station.b]
    // The compact graph has one main walkable component on each shore.
    // A fixed minimum of 501 nodes discarded the Central side altogether.
    const largest=[...this.sizes].sort((a,b)=>b-a)
    this.routeThreshold=Math.min(501,largest[1]??largest[0]??501)
  }
  nearby(x:number,z:number){return this.cells.get(x,z)}
  // A map or aerial pick has no floor of its own. Break plan-view ties
  // in favour of a connected path, then the player's current storey.
  mapPin(x:number,z:number,from:P,range:number){
    const start=this.anchor(from)
    const group=start?this.group[start.edge.a]:undefined
    return this.nearest(x,z,undefined,undefined,range,undefined,{group,y:from.y})
  }
  nearest(x:number,z:number,y?:number,filter?:(edge:Edge)=>boolean,range=14,passages?:Edge[],
    tie?:{group:number|undefined;y:number}):Near|undefined {
    let best=range*range,hit: Near|undefined
    const items=range>14?this.edges:this.nearby(x,z)
    for(const e of passages?[...items,...passages]:items){
      if(e.closed||filter&&!filter(e))continue
      let along=0
      for(let i=1;i<e.line.length;i++){
        const a=e.line[i-1],b=e.line[i],t=project(x,z,a.x,a.z,b.x,b.z)
        const dx=mix(a.x,b.x,t)-x,dz=mix(a.z,b.z,t)-z,dy=y===undefined?0:mix(a.y,b.y,t)-y
        const d=dx*dx+dz*dz,score=d+dy*dy*3.5
        const len=distance(a,b)
        let better=score<best
        if(tie&&hit&&Math.abs(score-best)<1e-10){
          const here=this.group[e.a]===tie.group,old=this.group[hit.edge.a]===tie.group
          better=here!==old?here:Math.abs(mix(a.y,b.y,t)-tie.y)<Math.abs(hit.p.y-tie.y)
        }
        if(better){
          best=score
          hit={edge:e,i,t,d:Math.sqrt(d),p:lerp(a,b,t),along:along+len*t}
        }
        along+=len
      }
    }
    return hit
  }
  anchor(p:P){
    if(bay&&westInterior(p.x,p.y,p.z))return
    const major=(e:Edge)=>this.group[e.a]===this.stationGroup||this.sizes[this.group[e.a]]>=this.routeThreshold
    // Allow a player already on an indoor link to start there. These
    // arcs must not attract street scenery or change survey indices.
    const links=p.x>777&&p.x<914&&p.z> -840&&p.z< -740?this.passages:undefined
    // A map pin or walker already on a short local path must keep its
    // own component. Snapping it to a larger network can draw a chord
    // through a lift door, across traffic or down to the street below.
    // Keep the broad fallback for points away from a walkable aisle.
    if(bay){
      const local=this.nearest(p.x,p.z,p.y,undefined,1.65,links)
      if(local&&Math.abs(local.p.y-p.y)<.69)return local
    }
    return this.nearest(p.x,p.z,p.y,major,14,links)??this.nearest(p.x,p.z,p.y,major,85,links)
  }
  connected(from:P,to:P){
    const a=this.anchor(from),b=this.anchor(to)
    return !!a&&!!b&&this.group[a.edge.a]===this.group[b.edge.a]
  }
  // Dijkstra over connected outdoor segments. Split start and end segments
  // at the requested projections, so a long promenade is never backtracked.
  route(from:P,to:P):Journey|null{
    if(distance(from,to)<.1)return new Journey([from,to])
    const s=this.anchor(from),g=this.anchor(to)
    if(!s||!g||this.group[s.edge.a]!==this.group[g.edge.a])return null
    const points:P[]=[from,s.p]
    if(s.edge===g.edge){
      if(s.i<=g.i)points.push(...s.edge.line.slice(s.i,g.i))
      else points.push(...s.edge.line.slice(g.i,s.i).reverse())
    } else {
      const cost=new Float64Array(this.nodes.length).fill(Infinity)
      const prev:(Arc|undefined)[]=[]
      const heap:{id:number,d:number}[]=[]
      function offer(id:number,d:number,arc?:Arc){
        if(cost[id]<=d)return
        prev[id]=arc;cost[id]=d
        let i=heap.length
        while(i>0&&heap[(i-1)>>1].d>d){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
        heap[i]={id,d}
      }
      function pop(){
        const first=heap[0],last=heap.pop()!
        if(heap.length){
          let i=0
          for(let j=1;j<heap.length;j=i*2+1){
            if(j+1<heap.length&&heap[j+1].d<heap[j].d)j++
            if(heap[j].d>=last.d)break
            heap[i]=heap[j];i=j
          }
          heap[i]=last
        }
        return first
      }
      offer(s.edge.a,s.along);offer(s.edge.b,s.edge.length-s.along)
      while(heap.length){
        const {id,d}=pop()
        if(d>cost[id])continue
        if(d>Math.min(cost[g.edge.a]+g.along,cost[g.edge.b]+g.edge.length-g.along))break
        for(const {id:next,edge:e} of this.nodes[id]){
          const preference=(e.flags & 2) ? .46:e.kind===12?1.14:e.kind===5?1.07:1
          offer(next,d+e.length*preference,{id,edge:e})
        }
      }
      const end=cost[g.edge.a]+g.along<=cost[g.edge.b]+g.edge.length-g.along?g.edge.a:g.edge.b
      if(!isFinite(cost[end]))return null
      let cur=end
      const back:P[][]=[]
      while(prev[cur]){
        const {id,edge}=prev[cur]!
        back.push(id===edge.a?edge.line:edge.line.slice().reverse())
        cur=id
      }
      points.push(...(cur===s.edge.a?s.edge.line.slice(0,s.i).reverse():s.edge.line.slice(s.i)))
      for(const p of back.reverse())points.push(...p)
      points.push(...(end===g.edge.a?g.edge.line.slice(0,g.i):g.edge.line.slice(g.i).reverse()))
    }
    points.push(g.p,to)
    return new Journey(rerouteDeck(points.filter((p,i)=>!i||distance(p,points[i-1])>.015)))
  }
}
// Street clearance is also used by trees and pedestrian scenery. Index
// short pieces so a long curved road never blocks an entire district.
export class Streets {
  private cells=new Buckets<[number,number,number,number,number]>(28)
  constructor(shore:Shore){
    for(const [kind,width,bridge,line] of shore.streets){
      if(bridge||kind<0)continue
      for(let i=2;i<line.length;i+=2){
        const a=line[i-2],b=line[i-1],c=line[i],d=line[i+1]
        this.cells.add(a,b,c,d,[a,b,c,d,width/2],width/2+4)
      }
    }
  }
  distance(x:number,z:number){
    let best=Infinity
    for(const [a,b,c,d,r] of this.cells.get(x,z)){
      const t=project(x,z,a,b,c,d)
      best=Math.min(best,Math.hypot(mix(a,c,t)-x,mix(b,d,t)-z)-r)
    }
    return best
  }
}
export class Pond {
  x:number;z:number;r:number
  constructor(readonly name:string,readonly line:number[],readonly level:number){
    const xs=line.filter((_,i)=>!(i%2)),zs=line.filter((_,i)=>i%2)
    this.x=(Math.min(...xs)+Math.max(...xs))*.5;this.z=(Math.min(...zs)+Math.max(...zs))*.5
    this.r=Math.hypot(Math.max(...xs)-this.x,Math.max(...zs)-this.z)
  }
  contains(x:number,z:number){
    if((x-this.x)**2+(z-this.z)**2>this.r**2)return false
    const p=this.line
    let inside=false
    for(let i=2;i<p.length;i+=2){
      const a=p[i-2],b=p[i-1],c=p[i],d=p[i+1]
      if(z>b!==z>d&&x<a+(z-b)*(c-a)/(d-b))inside=!inside
    }
    return inside
  }
}
export class Atlas {
  garden:GardenPatch[]=[]
  readonly ponds:Pond[]
  submerged(x:number,z:number){return this.ponds.some(p=>p.contains(x,z))}
  readonly streets:Streets
  constructor(readonly shore:Shore,readonly paths:Paths,readonly walls:Walls,
    readonly grid:Uint16Array,readonly far:Uint16Array,readonly blocks:ArrayBuffer,readonly treeData=new Int16Array()){
      this.streets=new Streets(shore)
      this.ponds=Object.entries(shore.ponds||{}).map(([name,[i,h]])=>new Pond(name,shore.water[i],h))
    }
  // Same diagonal as the two triangles in each 5m terrain cell.
  ground(x:number,z:number){
    if(x>=-375&&x< -305&&z>=70&&z<100){
      const h=gardenHeight(this.garden,x,z)
      if(h!==undefined)return h
    }
    const u=clamp((x-L.east)/5,0,1079.99999),v=clamp((z-L.south)/5,0,839.99999)
    const i=Math.floor(u),j=Math.floor(v),dx=u-i,dz=v-j,k=i+1081*j,h=this.grid
    return (dx+dz<1?h[k]+(h[k+1]-h[k])*dx+(h[k+1081]-h[k])*dz:
        h[k+1082]+(h[k+1081]-h[k+1082])*(1-dx)+(h[k+1]-h[k+1082])*(1-dz))*.1
  }
}
export async function loadAtlas(done:()=>void){
  async function asset(file:string){
    const r=await sceneFile(assetURL(file))
    if(!r.ok||!r.body)throw new Error('Could not read '+file)
    const bytes=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    done()
    return bytes
  }
  const [shore,paths,walls,ground,far,blocks,trees]=await Promise.all(
    ['shore','paths','walls','elevation','horizon','blocks','trees'].map(asset))
  const atlas=new Atlas(JSON.parse(new TextDecoder().decode(shore)),new Paths(paths),new Walls(walls),
    new Uint16Array(ground),new Uint16Array(far),blocks,new Int16Array(trees))
  prepareTerrain(atlas)
  if(bay)prepareQuayTerrain(atlas)
  return atlas
}
