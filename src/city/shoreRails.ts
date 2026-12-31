import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Atlas } from './atlas.ts'
import { publicPierSites } from './publicPierSite.ts'
import { deckFaces, innerSides, seaSide, promenadeFloor, type DeckPoint } from './shoreWalk.ts'

// Follow the exposed edges of the seawall. In particular, don't put a fence
// across the foot of every Central pier, or along the hull of a ferry berth.
// These are the OSM coast vertices, split at the actual pier intersections.
const quays:number[][]=[
  // Lower level beneath the lookout. Its upper balustrade is in landmarks.
  [55.62,-8.83,46.7,1.5,46,1.1,38,-2.2,27.57,-5.13,10.9,-63.8,4.7,-68.8,
   -134.5,-57.4,-143.8,-47.1,-225.5,-40.4,-226,-41.4,-252.7,-39.4,-252.7,-38.1,-326.8,-32.1],
  // The pier building itself closes the gaps between these open sections.
  [68.92,-13.27,76.1,-17.7,95.8,-42.6],
  [109,-32.5,89.3,-7.6,87.3,1.7,91.7,6.1],
  [103.8,20.5,121.4,42,129,37.7,141.9,19.8],
  [127.73,67.7,119.8,74.5,113.7,79.6,129.4,154],
  // Salisbury Garden and the land side of the approach from K11.
  [-335.2,-22.39,-372.4,20.6,-372,26.5,-387.1,27.5,-392.3,-37.5,-517.85,-27.65],
  [-525.1,-27.12,-522,19.3,-590.87,25.02],
  // East Tsim Sha Tsui. End where the elevated bypass meets the bank.
  [-718.1,223.9,-732.4,242.6,-766.8,286.1,-1112.5,595.1],
  // Piers 9 and 10 have separate continuous rails around the landing steps.
  [115.7,-1184.6,137.3,-1179.1,154.1,-1173.9,168,-1167.5,205.1,-1147.4,
   209.6,-1145.5,214.7,-1144,232.8,-1142.7,252.9,-1140.8,298.4,-1135.6,
   348.9,-1126.6,374.2,-1121.2,376.3,-1122.3,386.2,-1127.5,411.8,-1117.3,
   658.5,-1018,664.8,-1015.5,667.7,-1004.8,710.1,-978.3,727.8,-926.5],
  [733.7,-909.3,754.7,-848],
  [760.5,-831,769.6,-804.5,772.9,-802.9,772.4,-801.6],
  [810.3,-784.7,861.9,-762],
  [902.8,-745.3,914.2,-740.8,913.9,-739.7,927,-733.4,941.2,-729.2,941.5,-730,954.3,-725],
  // Carry the rail on the outside lip of this 12 m coping. The survey
  // path is only 23 cm inside the stone edge here.
  [995.05,-710.64,1006.88,-706.69,1006.6,-705.9,1019.4,-700.6,1033.6,-696.8,1033.9,-697.6,1045.3,-693.8],
  [1086.5,-680.8,1099.7,-677,1099.4,-676,1113.6,-670.7,1127.8,-668,1128.1,-668.9,1140.4,-665.4],
  [1181.5,-654.4,1195.9,-650.6,1195.6,-649.8,1207.7,-645.2,1220.6,-643.2,1220.9,-644.1,1237.5,-639.8],
  [1274.2,-630.3,1291.3,-625.9,1291.1,-625,1302.8,-620.8,1315.7,-618.6,1315.9,-619.5,1332.4,-615.2],
  // Two short diagonal seawalls on each ferry apron. Follow the exposed
  // landings on shore.piers, ending at the ferry buildings. Leave the
  // actual berths and every pier entrance clear. Pier 6 meets the same
  // outer coping as the promenade section above.
  [772.4,-801.6,776.6,-789.8],
  [801.6,-779.6,809.7,-783.4,810.3,-784.7],
  [861.9,-762,866.7,-750.6],
  [891.7,-740.4,902.8,-745.3],
  [954.3,-725,959,-715.7],
  [983.5,-705.3,995.05,-710.64],
  [1045.3,-693.8,1051.1,-683],
  [1076.4,-675.4,1086.5,-680.8],
  [1140.4,-665.4,1146.3,-655.4],
  [1172,-648.8,1181.5,-654.4],
]

type Line = {points:DeckPoint[]; avenue:boolean; bridge:boolean; stone:boolean}
export function shoreLines(atlas:Pick<Atlas,'ground'>&Partial<Pick<Atlas,'shore'>>){
  const lines:Line[]=[]
  const ground=(x:number,z:number)=>promenadeFloor(x,z,atlas.ground(x,z))
  function add(points:DeckPoint[],bridge:boolean,avenue=false,stone=false){
    const run=[points[0]]
    for(let i=1;i<points.length;i++){
      const [a,b,h]=points[i-1],[c,d,k]=points[i]
      const n=Math.ceil(Math.hypot(c-a,d-b)/1.89)
      for(let j=1;j<=n;j++){
        const t=j/n,x=a+(c-a)*t,z=b+(d-b)*t
        run.push([x,z,bridge?h+(k-h)*t:ground(x,z)])
      }
    }
    lines.push({points:run,bridge,avenue,stone})
  }
  for(const row of quays){
    const points:DeckPoint[]=[]
    for(let i=0;i<row.length;i+=2)points.push([row[i],row[i+1],ground(row[i],row[i+1])])
    add(points,false,false,row[1]< -600&&row[0]>=760.5&&row[0]<=1181.5)
  }
  for(const {rim} of publicPierSites(atlas.shore))
    add(rim.map(([x,z])=>[x,z,ground(x,z)]),false)
  add(seaSide,true,true)
  for(const inside of innerSides)add(inside,true)
  return lines
}

// The level slab of the streamed Avenue mesh carries a blurry aerial image
// at 4.807 m. Lay the finish above that image and below shoe shadows. Keep
// the same footprint, shared vertices and approach triangles as foot contact.
function boardwalk(scene:T.Object3D,paving:T.Material){
  const pos:number[]=[],uv:number[]=[],runs:number[]=[]
  let along=0
  // Use a rigid metre grid per pair of triangles. Rotating at a cross-joint
  // keeps the edge band parallel to the railing without shearing the pavers.
  for(let i=0;i<deckFaces.length;i+=2){
    const [start,inside,end]=deckFaces[i]
    const dx=end[0]-start[0],dz=end[1]-start[1],length=Math.hypot(dx,dz)
    const ux=dx/length,uz=dz/length
    const bays=Math.max(1,Math.round(length/12))
    const spur=i>=(seaSide.length-1)*2
    for(const [a,b,c] of [deckFaces[i],deckFaces[i+1]]){
      const side=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
      for(const point of side>0?[a,c,b]:[a,b,c]){
        const [x,z,y]=point,u=x-start[0],v=z-start[1]
        pos.push(x,y+.01,z)
        uv.push(along+ux*u+uz*v,(uz*u-ux*v)*(spur?-1:1))
        // The expansion strips terminate each bay, including on both sides
        // of a change of direction. The K11 spur has no seaward coping.
        runs.push(point===start||point===inside?0:bays,length/bays,spur?2:1)
      }
    }
    along+=length
  }
  const surface=new T.BufferGeometry()
  surface.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  surface.setAttribute('deckRun',new T.Float32BufferAttribute(runs,3))
  surface.computeVertexNormals()
  const deck=new T.Mesh(surface,paving)
  deck.name='Avenue of Stars boardwalk'
  scene.add(deck)
}

type Finish = 'quay'|'stone'|'boardwalk'|'stars'|'ring'

// Assemble a one-metre panel once. A shear in the instance transform follows
// the slope while leaving each post vertical, even at changes of gradient.
function panel(style:Finish,close:boolean){
  const pieces:T.BufferGeometry[]=[]
  function add(g:T.BufferGeometry,tone:number){
    const rgb=new T.Color(tone)
    const colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    pieces.push(g)
  }
  function block(color:number,x:number,y:number,w:number,h:number,d:number){
    add(new T.BoxGeometry(w,h,d).translate(x,y,0),color)
  }
  if(style==='ring'){
    add(new T.TorusGeometry(.321,.071,6,24),0xf4541c)
    for(let j=0;j<4;j++){
      const t=(j+.5)*Math.PI*.5
      add(new T.BoxGeometry(.145,.13,.144).translate(.321,0,0).rotateZ(t),0xffefd4)
    }
    return mergeGeometries(pieces)
  }

  if(style==='stone'){
    // Central Piers 4–8, CCIDA 1341 C/E and 147 B/C. The pale blocks
    // taper towards the sloping stanchions and tubular handrail.
    // +Z points out to sea. The darker continuous core beds the joints.
    function coping(w:number,h:number,side:number,tone:number){
      const g=new T.BoxGeometry(w,h+.21,1),p=g.getAttribute('position')
      for(let i=0;i<p.count;i++){
        const top=p.getY(i)>0
        p.setY(i,top?h:-.21)
        p.setZ(i,(p.getZ(i)<0?(top?-.015:-.205):.245)*side)
      }
      g.computeVertexNormals()
      add(g,tone)
    }
    if(close)coping(1.006,.47,.958,0x817268)
    coping(close?.991:1.006,.493,1,0xd6c6b5)
    // Bring the top tube back to the actual edge so the ends meet
    // across changes of bearing. A short lug carries the festival cable.
    const post=new T.CylinderGeometry(.026,.028,.646,close?8:5)
    add(post.rotateX(-.241).translate(-.485,.781,.077),0x939d9a)
    if(close){
      add(new T.BoxGeometry(.061,.034,.12).translate(-.485,.499,.149),0x787f7b)
      add(new T.BoxGeometry(.053,.029,.18).translate(-.485,.937,-.031),0x959c9a)
    }
    const rail=new T.CylinderGeometry(.049,.049,1.009,close?10:6,1,false)
    add(rail.rotateZ(Math.PI/2).translate(0,1.092,0),0xc7cfce)
    return mergeGeometries(pieces)
  }

  const timber=style==='stars'
  // The deck edge and the fascia over its structural support are one
  // piece. Cover the full depth, including where the ramp meets level paving.
  const base=style==='quay'?-.165:-1.35
  block(0x837e78,0,(base+.17)*.5,1.009,.17-base,.51)
  if(close){
    // Split the end post between consecutive panels.
    for(const x of [-.489,.489])block(0xbac5c6,x,.622,.022,.94,.081)
    block(0xd5c8b3,0,.178,1.01,.042,.524)
    for(const x of [-.48,.48])block(0x34555a,x,.244,.04,.106,.136)
  }else block(0x99a4a9,-.499,.622,.044,.94,.081)
  function tube(height:number,radius:number){
    const g=new T.CylinderGeometry(radius,radius,1.008,close?8:4,1,true)
    add(g.rotateZ(Math.PI/2).translate(0,height,0),0xd4dcdb)
  }
  tube(.61,.024)
  if(close){tube(.392,.021);tube(.828,.021)}
  if(timber){
    // The bronze inset sits on a timber cap above the textured parapet.
    block(0x935735,0,1.119,1.012,.105,.422)
    if(close){
      block(0xffd99b,0,1.057,1.01,.019,.37)
      block(0x493d39,0,1.175,.17,.011,.296)
      const star=new T.Shape()
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,r=i%2===0?.109:.047
        if(!i)star.moveTo(0,r)
        else star.lineTo(Math.sin(a)*r/1.86,Math.cos(a)*r)
      }
      add(new T.ShapeGeometry(star).rotateX(-Math.PI/2).translate(0,1.184,0),0xffd683)
    }
  }else tube(1.092,.054)
  return mergeGeometries(pieces)
}

type Placement={x:number;y:number;z:number;matrix:T.Matrix4}
export function shoreRails(scene:T.Scene,atlas:Atlas,paving:T.Material=new T.MeshStandardMaterial()){
  boardwalk(scene,paving)
  const pieces:Record<Finish,Placement[]>={quay:[],stone:[],boardwalk:[],stars:[],ring:[]}
  for(const {points,bridge,avenue,stone} of shoreLines(atlas)){
    let nextRing=32,along=0
    for(let i=1;i<points.length;i++){
      const [a,b,h]=points[i-1],[c,d,k]=points[i]
      const x=(a+c)*.5,z=(b+d)*.5,y=(h+k)*.5
      const dx=c-a,dz=d-b,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len
      const matrix=new T.Matrix4().set(dx,0,-uz,x,k-h,1,0,y,dz,0,ux,z,0,0,0,1)
      const style=stone?'stone':avenue&&z<27.41?'stars':bridge?'boardwalk':'quay'
      pieces[style].push({x,y,z,matrix})
      // Short segments keep the collision bins local. Neither visibility
      // nor a streamed survey model changes the physical barrier.
      atlas.walls.add(a,b,c,d)
      along+=len
      if(along>nextRing&&style!=='stars'&&points.length-i>5&&Math.abs(x)>132){
        const offset=stone?-.225:.104
        const ring=new T.Matrix4().set(ux,0,-uz,x-offset*uz,0,1,0,y+.7,uz,0,ux,z+offset*ux,0,0,0,1)
        pieces.ring.push({x,y,z,matrix:ring})
        nextRing+=58
      }
    }
  }

  const paint=new T.MeshPhongMaterial({vertexColors:true,specular:0x9da2ac,shininess:43})
  function batch(style:Finish,close:boolean,count:number){
    const mesh=new T.InstancedMesh(panel(style,close),paint,count)
    mesh.name='Harbour rail '+style+(close?' fittings':'')
    mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  }
  const batches=(Object.keys(pieces) as Finish[]).map(style=>{
    const list=pieces[style]
    return {list,near:batch(style,true,list.length),
      far:style==='ring'?null:batch(style,false,list.length)}
  })
  // Bound the number of draws independently of how many short runs are
  // visible. Repack the active prefix only after travelling a few metres.
  const last=new T.Vector3(1e6,1e6,1e6)
  return (eye:T.Vector3)=>{
    if(eye.distanceToSquared(last)<36)return
    last.copy(eye)
    for(const {list,near,far} of batches){
      near.count=0
      if(far)far.count=0
      for(const {x,y,z,matrix} of list){
        const d=(eye.x-x)**2+(eye.z-z)**2+(eye.y-y)**2
        if(d>224**2)continue
        const group=d<54**2?near:far
        if(group)group.setMatrixAt(group.count++,matrix)
      }
      for(const mesh of [near,far]){
        if(!mesh)continue
        mesh.visible=mesh.count>0
        if(!mesh.visible)continue
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
        mesh.instanceMatrix.needsUpdate=true
        mesh.computeBoundingSphere()
      }
    }
  }
}
