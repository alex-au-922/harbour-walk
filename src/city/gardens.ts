import * as T from 'three'
import { Kit, joint, make, metal, paint, shade, tau, type V } from '../model'
import { random } from '../world'
import type { Atlas } from './atlas'
import type { Materials } from './landmarks'

// The two small islands are selected by a point on their outline rather than
// a sequence number in the source map. Preserve the OSM shoreline on refresh.
export function contour(polygons:number[][],x:number,z:number){
  const outline=polygons.find(arr=>arr.some((p,i)=>!(i%2)&&Math.abs(p-x)<.41&&Math.abs(arr[i+1]-z)<.41))
  const path:T.Vector3[]=[]
  if(!outline)return path
  for(let i=0;i<outline.length-2;i+=2)path.push(new T.Vector3(outline[i],0,outline[i+1]))
  return path
}
export function basin(points:T.Vector3[]){
  return new T.ShapeGeometry(new T.Shape(points.map(p=>new T.Vector2(p.x,-p.z)))).rotateX(-Math.PI/2)
}
export function poolRim(atlas:Atlas){
  const path=contour(atlas.shore.water,51,34.4)
  if(path.length<3)return []
  return new T.CatmullRomCurve3(path,true,'centripetal').getSpacedPoints(66).slice(0,-1)
}

function trunk(){
  // Root flare, old frond scars and a narrowed neck share a continuous normal.
  const radii:T.Vector2[]=[]
  for(let j=0;j<=41;j++){
    const t=j/41
    const x=.166+.142*Math.exp(-t*18)+.036*t+.025*Math.sin(t*7+.4)
    radii.push(new T.Vector2(x,t))
    if(j!==41)radii.push(new T.Vector2(x+.009,t+.006),new T.Vector2(x-.004,t+.009))
  }
  const geo=new T.LatheGeometry(radii,17)
  const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv')
  const colour=[]
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i)
    pos.setX(i,pos.getX(i)+Math.sin(y*3.6)*.086-.181*y)
    pos.setZ(i,pos.getZ(i)+.192*y*y)
    const f=.65+.16*Math.cos(y*tau*41)+.139*Math.sin(7.82*y)+.14*y
    colour.push(f,.97*f,.854*f)
    uv.setY(i,y*6.37)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  geo.computeVertexNormals()
  return geo
}
function fan(tier:number){
  const g=new T.PlaneGeometry(1,1,6,19)
  const attr=g.getAttribute('position')
  const h=[1.53,2.68,3.23,3.4][tier],d=[3.32,2.68,2.22,1.615][tier]
  const span=[2.1,2.863,2.184,1.33][tier]
  for(let i=0;i<attr.count;i++){
    const t=attr.getY(i)+.5,w=attr.getX(i)
    attr.setXYZ(i, w*1.23+.146*Math.sin(t*3.1+tier)*t,
      h*t-d*t*t-.43*Math.abs(w)+Math.sin(t*15.+w)*.045,-span*t)
  }
  g.computeVertexNormals()
  return g
}
export function streetGardens(scene:T.Object3D,atlas:Atlas,tex:Materials){
  const group=joint(scene),k=new Kit(group)
  const texture=tex.plants.soil.clone()
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapT=texture.wrapS=T.RepeatWrapping
  texture.needsUpdate=true
  const rng=random(144662)
  const stem=trunk()
  const bark=paint(0xe2e4df,{map:tex.plants.palmbark,vertexColors:true,normalMap:tex.plants['palmbark-n'],normalScale:new T.Vector2(1.11,1.28),roughness:.91})
  const leaf=paint(0xe6dea4,{map:tex.palm,alphaTest:.37,side:T.DoubleSide})
  const fronds=[0,1,2,3].map(fan)
  const mulch=paint(0xd1b494,{map:texture,roughness:1})
  const granite=paint(0xbba694,{map:tex.granite,bumpMap:tex.granite,bumpScale:.041})
  const low=paint(0xd9e2af,{map:tex.leaf,side:T.DoubleSide,alphaTest:.4})
  const blade=new T.PlaneGeometry(.512,.436,1,2).rotateX(-.637).translate(0,.164,-.126)
  const shrub=(x:number,y:number,z:number,span:number)=>{
    for(let j=0;j<6;j++){
      const a=j*2.4+rng(),v=span*(.777+rng()*.421)
      k.form(blade,low,[x,y,z],[v,v,v],[(rng()-.5)*1.22,a,(rng()-.5)*1.364],[0xe5e1aa,0xb8c598,0xc9de86,0xf0daa4][j%4])
    }
  }
  function palm(x:number,z:number,height:number,inBed=false){
    const angle=rng()*tau
    const f=(.84+rng()*.221)*(inBed?1.163:1)
    const y=(inBed?4.101:atlas.ground(x,z))-.078,tilt=(rng()-.5)*.06
    const crown=new T.Vector3(-.219*f,height,.192*f).applyEuler(new T.Euler(0,angle,tilt))
    const cx=x+crown.x,cy=y+crown.y,cz=z+crown.z
    k.form(stem,bark,[x,y,z],[f,height,f],[0,angle,tilt],rng()>.5?0xf0eee6:0xded9d1)
    k.orb(0x5d512f,cx,cy-.184,cz,.311,.54,.311)
    for(let i=0;i<26;i++){
      const a=angle+i*2.399+rng()*.161
      const t=i%4,scale=.78+rng()*.399
      const tint=t===0?0xb69e68:t===1?0xbfca8d:0xd2d58e
      k.form(fronds[t],leaf,[cx,cy+(t-2)*.142,cz],[scale,scale,scale],[(rng()-.5)*.33,a,(rng()-.5)*.47],tint)
    }
    if(inBed)return
    // A tree well sits almost flush with the paving. Keep the brown root
    // collar, aggregate and ground plants visible inside the coping.
    k.block(mulch,x,y+.098,z,1.235,.152,1.235,[0,-.71,0])
    for(const s of [-1,1]){
      k.block(granite,x+.758*.608*s,y+.106,z+.652*.608*s,.116,.228,1.345,[0,-.71,0])
      k.block(granite,x-.652*.615*s,y+.106,z+.758*.615*s,1.116,.228,.103,[0,-.71,0])
    }
    for(let i=0;i<15;i++){
      const a=i*2.4,q=.28+rng()*.231
      const u=x+Math.cos(a)*q,v=z+Math.sin(a)*q
      if(i%2===0)shrub(u,y+.145,v,.711+rng()*.37)
      k.orb(i%2?0x574438:0x736057,u,y+.175,v,.118,.056,.081)
    }
    shade(group,x,z,2.51,2.63,.491,y+.103)
    atlas.walls.add(x-.08,z,x+.08,z)
  }
  const outline=contour(atlas.shore.green,43.8,36.9)
  const water=poolRim(atlas)
  if(outline.length>2&&water.length>2){
    const island=new T.ExtrudeGeometry(new T.Shape(outline.map(p=>new T.Vector2(p.x,-p.z))),
      {depth:.91,bevelEnabled:true,bevelSize:.054,bevelThickness:.054,bevelSegments:3})
    island.rotateX(-Math.PI/2)
    make(group,island,0x75756a,0,3.204,0)
    make(group,basin(outline),0x344629,0,4.174,0)
    const path=new T.CatmullRomCurve3(outline,true)
    make(group,new T.TubeGeometry(path,111,.146,12,true),granite,0,4.13,0)
    const step=(pts:T.Vector3[],i:number)=>pts[(i+1)%pts.length]
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=step(outline,i)
      atlas.walls.add(a.x,a.z,b.x,b.z)
    }
    // The ellipse sits just above the rounded traffic island.
    for(let i=0;i<water.length;i++){
      const a=water[i],b=step(water,i),x=(a.x+b.x)/2,z=(a.z+b.z)/2
      const turn:V=[0,Math.atan2(a.z-b.z,b.x-a.x),0]
      k.block(0x536365,x,4.232,z,a.distanceTo(b)+.03,.257,.213,turn)
      k.block(granite,x,4.389,z,a.distanceTo(b)-.004,.084,.292,turn)
      if(i%7===0){
        const p=a.clone().lerp(new T.Vector3(50.35,0,39.49),.07)
        k.lit(0xf4e7c4,p.x,4.317,p.z,.167,.049,.065,turn)
      }
    }
    const hedge=path.getSpacedPoints(289)
    const foliage=random(5532)
    const soil=paint(0x42532e,{map:texture,roughness:1})
    for(const pt of hedge){
      const centre=pt.z<43?[50.32,39.58]:[44.6-.394*(pt.z-46),pt.z-.21]
      const p=new T.Vector2(centre[0]-pt.x,centre[1]-pt.z).normalize()
      const x=pt.x+p.x*.42,z=pt.z+p.y*.42
      const tuft=.5*foliage()+.5
      k.orb(soil,x,4.209,z,.252,.088+tuft*.064,.274)
      for(const delta of [-.193,.028,.269]){
        const offset=delta+.107*foliage()
        shrub(x+p.x*offset,4.195+.085*tuft,z+p.y*offset,.685+tuft*.215+.275*foliage())
      }
    }
    for(const [x,z,h] of [[45.45,46.013,10.52],[43.26,48.92,9.871],[44.79,50.42,10.116],[40.57,54.95,9.283]]){
      palm(x,z,h,true)
    }
    for(let i=0;i<169;i++){
      const u=rng(),x=44.57-10.33*u+(rng()-.5)*(1-u)*5.17
      shrub(x,4.193,46.23+24.3*u,.921+rng()*.461)
    }
    // Drain standpipes below the visitor's eye level. No assumption that the
    // original fountain is still being run on any particular day.
    for(const s of [-1,0,1]){
      const x=50.23+s*1.786,z=39.817-s*1.371
      k.line(metal,[x,4.22,z],[x,4.376,z],.062)
    }
  }
  return {palm,finish(){
    k.end(37)
    group.traverse(o=>{if(o instanceof T.Mesh&&!o.material.transparent)o.layers.enable(3)})
  }}
}
