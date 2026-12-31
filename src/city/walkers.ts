import * as T from 'three'
import {tau} from '../model'
import {random} from '../world'
import type {Atlas} from './atlas'
import {type CrowdRoute,nathanBlocks,nathanKerb,nathanRoutes} from './crowdRoutes'
import {footLevel,waterfrontCrowd,type Visitor} from './crowdPlan'
import {CrowdChunks} from './crowdChunks'
import {parkLane} from './trees'
import {bay} from './coverage'
import {shadeShader} from './shade'
import type {Light} from './weather'
import {graphics} from './quality'
import {visitorSeed} from './visitorWander.ts'
import {insidePlayer} from './visitorContact.ts'
import {CrowdMotion} from './crowdMotion.ts'
import {visitorVertex,visitorPose,type VisitorDetail} from './visitorDetail.ts'
import {visitorLooks,visitorStylist} from './visitorLooks.ts'
import {screenDoor,visitorModels,type VisitorDraw,type VisitorLens} from './visitorModels.ts'
import type {PortraitUniforms} from './portraitLight.ts'

const fragment=shadeShader+`
uniform float sun,flash;
uniform sampler2D noiseTex;
varying vec3 dye,N,P;
varying vec4 cloth;
varying vec2 fade;
void main(){
  float dist=length(P-cameraPosition);
  // The camera mask fades a whole person. Cutting individual fragments
  // by radius would slice open a shoulder or scarf at the edge of the lens.
  // Screen-door fading keeps the opaque crowd in its existing draw calls.
  #ifndef DISTANT
    // Use the bind pose in metres. Measure its footprint before the
    // screen-door discard, where the neighbouring pixels still exist.
    float footprint=.61*length(fwidth(cloth.xyz));
  #endif
  float door=${screenDoor};
  if(door<fade.x||door>=fade.y)discard;
  vec3 n=normalize(N),eye=normalize(cameraPosition-P);
  float f=max(0.,dot(n,solarRay));
  float sky=.5+.5*n.y;
  float shade=coverAt(P);
  float amb=.571+.29*sky;
  vec3 light=mix(vec3(.791,.841,1.)*(.455+.46*sky)+vec3(.41,.245,.117)*f,vec3(amb+.432*f*(1.-shade)),sun);
  float edge=1.-clamp(abs(dot(n,eye)),0.,1.);
  float rim=.091*edge*edge;
  if(cloth.w==7.||cloth.w==6.)rim*=.49;
  float weave=1.;
  #ifndef DISTANT
    if(cloth.w>.5&&cloth.w<5.5){
      // Packed visitors carry a material byte. Let broad folds survive
      // the handover from the full outfit when individual yarns vanish.
      vec2 panel=cloth.xy+cloth.z*vec2(.36,.111);
      float weight=1.-smoothstep(.012,.036,footprint);
      float mip=log2(max(1.,footprint*43.));
      float fleck=textureLod(noiseTex,panel*.168,mip).r-.5;
      float sleeve=smoothstep(.15,.215,abs(cloth.x));
      float tension=(cloth.y-mix(.99,1.09,sleeve))/.092;
      float fold=sin(64.*cloth.y+25.*abs(cloth.x)+1.2*sin(22.*panel.x+27.*cloth.z));
      float nap=.109;
      if(cloth.w>4.5){
        tension=(cloth.y-.487)/.086;
        nap=.153;
      }else if(cloth.w>3.5){
        nap=.052;
        fold=0.;
      }else if(cloth.w>1.5){
        nap=.178;
        if(cloth.w>2.5)weave+=.046*cos(236.*panel.x)*(1.-smoothstep(.006,.014,footprint));
      }
      weave+=weight*(nap*fleck+.084*fold*exp(-tension*tension));
      rim*=.69;
    }
  #endif
  vec3 c=light*dye*weave*(.815+.185*smoothstep(0.,.317,cloth.y));
  c+=vec3(.761,.856,.982)*(rim+flash*.114);
  c=mix(c,mix(vec3(.136,.177,.256),vec3(.677,.751,.81),sun),1.-exp(-dist*.00078));
  gl_FragColor=vec4(c,1.);
}`
type Resident=Visitor & {id:number;seed:number;look:number;scale:number;bulk:number;camera:boolean;style:number;denim:number;reveal:number}
export function streetLife(atlas:Atlas){
  const list:Resident[]=[]
  const rnd=random(7171),choose=visitorStylist()
  function dress(p:Visitor){
    const seed=visitorSeed(list.length),rnd=random(seed)
    const cut=Math.floor(rnd()*8)
    const bulk=.944+.118*rnd()
    const row=Math.floor(((rnd()+rnd())%1)*visitorLooks.length/8)
    const look=choose(p,row*8+cut),id=look%8
    const scale=visitorLooks[look].height
    list.push({...p,id:list.length,seed,scale,bulk,camera:visitorLooks[look].phone,style:id,look,denim:rnd(),reveal:0})
  }
  for(const p of waterfrontCrowd(atlas))dress(p)
  if(bay)return list
  function person(x:number,z:number,a:number){
    dress({x,z,a,y:atlas.ground(x,z),pace:0,phase:rnd()*50})
  }
  function walk(path:CrowdRoute){
    const {x,y,z}=path.at(path.length/2)
    dress({x,y,z,a:0,path,pace:1.14+rnd()*.37,phase:rnd()})
  }
  const districts=[[1040,-1342],[1519,-1104],[1654,-1302],[1750,-1356],[1948,-1609]]
  for(const [x,z] of districts){
    const seen=new Set<number>()
    for(let i=0;i<56;i++){
      const u=x+(rnd()-.5)*121,v=z+(rnd()-.5)*121
      const hit=atlas.paths.nearest(u,v,undefined,e=>e.kind===1&&!(e.flags&2),14)
      if(!hit)continue
      const p=hit.p
      const bin=Math.round(p.x/8)+Math.round(p.z/8)*10000
      if(seen.has(bin)||atlas.streets.distance(p.x,p.z)<.47||atlas.walls.test(p.x,p.z,.64)||
        atlas.submerged(p.x,p.z)||Math.abs(atlas.ground(p.x,p.z)-p.y)>.565||
        Math.hypot(p.x-x,p.z-z)<3.4)continue
      seen.add(bin)
      person(p.x,p.z,rnd()*tau)
      if(seen.size>=16)break
    }
  }
  // Nathan Road. Longitudinal routes are split at intersections to keep
  // pedestrians on the pavement and away from the kerb during a turn.
  const planters=parkLane(atlas)
  for(const [block,[lo,hi]] of nathanBlocks.entries()){
    for(const side of [-1,1]){
      for(const route of nathanRoutes(atlas,block,side))walk(route)
      for(let i=0;i<5;i++){
        const z=lo+(hi-lo)*(i+.47)/5,edge=nathanKerb(side,z)
        const q=4.13+rnd()*.18,x=edge+side*q
        if(atlas.streets.distance(x,z)<.44||atlas.walls.test(x,z,.6))continue
        // Avoid the far side of a thin wall, even when the point itself is clear.
        let blocked=false
        for(let d=.5;d<q;d+=.56)if(atlas.walls.test(edge+side*d,z,.34)){blocked=true;break}
        if(!blocked&&!planters.some(([u,v])=>(u-x)**2+(v-z)**2<1.65**2))person(x,z,side<0?1.46:-1.62)
      }
    }
  }
  person(-4.02,721.73,3.02);person(-3.3,721.35,4.66);person(4.87,724.8,2.842);person(-12.7,721.95,2.53)
  return list
}


export function walkers(scene:T.Scene,atlas:Atlas,light:Light,kit:VisitorDetail,lighting?:PortraitUniforms,lens?:VisitorLens){
  const models=lighting?visitorModels(scene,lighting,lens):undefined
  const draws:(VisitorDraw & {person:Resident})[]=[]
  const people=streetLife(atlas)
  const cells=new CrowdChunks(people)
  const crowd=new CrowdMotion(atlas,cells,people)
  const mobile=matchMedia('(pointer:coarse)').matches
  const radius=Math.min(graphics.near,mobile?108:158)
  const close=mobile?12.5:17,far=mobile?24:32
  const stats={population:people.length,walking:people.length,chunks:cells.size,
    activeChunks:0,considered:0,visible:0,near:0,far:0,rigged:0,radius,triangles:0,draws:0}
  const root=new T.Group()
  root.name='Promenade and passenger queues'
  scene.add(root)
  const batches=kit.sizes.map((count,j)=>{
    // Indexed corners are fetched from the outfit table. Each of the
    // three distance ranges needs just one draw, regardless of wardrobe.
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(new Uint8Array(3*count),3))
    geo.setIndex(new T.BufferAttribute(Uint16Array.from({length:count},(_,i)=>i),1))
    const limit=people.length
    const tint=new T.InstancedBufferAttribute(new Float32Array(4*limit),4).setUsage(T.DynamicDrawUsage)
    const cycle=new T.InstancedBufferAttribute(new Float32Array(4*limit),4).setUsage(T.DynamicDrawUsage)
    const coverage=new T.InstancedBufferAttribute(new Float32Array(4*limit),4).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('tint',tint)
    geo.setAttribute('cycle',cycle)
    geo.setAttribute('coverage',coverage)
    const mesh=new T.InstancedMesh(geo,new T.ShaderMaterial({
      uniforms:{...light,...kit.uniforms},
      defines:j?{DISTANT:1}:{},vertexShader:visitorVertex,fragmentShader:fragment
    }),limit)
    mesh.name='Pedestrians '+j
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // Reuse only the submitted people in reflections on larger devices.
    mesh.layers.enable(3)
    root.add(mesh)
    return {mesh,tint,cycle,coverage}
  })
  const contacts=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      vertexShader:`varying vec2 q;void main(){
        q=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 q;void main(){
        float d=2.*length(q-.5);
        gl_FragColor=vec4(.023,.017,.021,.213*(1.-smoothstep(.0,.94,d))+.54*(1.-smoothstep(.09,.48,d)));}`,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    }),people.length)
  contacts.frustumCulled=false
  contacts.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(contacts)
  const m=new T.Object3D()
  const body=new T.Sphere(new T.Vector3(),1.32)
  type Subject={x:number;z:number;y?:number}
  type Photo=Subject & {halfWidth?:number;span?:{left:number;right:number}}
  function update(now:number,camera:T.Vector3,reduced:boolean,view:T.Frustum,portrait?:Photo,subject?:Subject,harbour=false){
    let motion=false
    const t=now*.001
    const target=portrait??subject
    const u=target?target.x-camera.x:0,v=target?target.z-camera.z:0
    const length2=u*u+v*v,lift=target?.y===undefined?0:target.y+1-camera.y
    const halfWidth=portrait?.halfWidth??0
    const lensDistance=Math.sqrt(length2)
    const corridor2=portrait?(lensDistance+1.52+halfWidth)**2:length2+20
    const clearance=T.MathUtils.clamp(lensDistance,2,5.7)
    const nearby=cells.inView(t,camera,radius,view)
    stats.activeChunks=cells.active
    stats.considered=nearby.length
    draws.length=0
    stats.near=stats.far=stats.rigged=stats.triangles=stats.draws=0
    contacts.count=0
    for(const b of batches)b.mesh.count=0
    for(const person of nearby){
      const {path,scale}=person
      const pose=crowd.pose(person,t)
      if(subject?.y!==undefined&&insidePlayer({x:subject.x,y:subject.y,z:subject.z},pose))continue
      const {x,z,y,a,f,w,lift:liftArm}=pose
      const dx=x-camera.x,dz=z-camera.z,plane=dx*dx+dz*dz
      const d=plane+(camera.y-y-1)**2
      if(d>radius*radius)continue
      body.center.set(x,y+.96,z)
      if(!view.intersectsSphere(body))continue
      let fade=1
      // The harbour camera is low and faces the rail. People on the same
      // deck can otherwise walk through the space between the two heads
      // even from several metres behind them. Leave other floors untouched.
      if(harbour&&portrait&&Math.abs(y-(portrait.y??camera.y-1))<1.6){
        fade=T.MathUtils.smoothstep((x-portrait.x)**2+(z-portrait.z)**2,10**2,13**2)
      }
      if(!harbour&&portrait&&(portrait.halfWidth!==undefined||portrait.span)&&length2>.01){
        // Hide near same-storey extras between the outermost shoulders.
        // Keep their paths, collisions and animation clocks running.
        const planeDepth=(dx*u+dz*v)/length2
        if(planeDepth>0&&Math.abs(y-(portrait.y??camera.y-1))<1.6){
          const depth=(planeDepth-1)*lensDistance
          const across=(dz*u-dx*v)/lensDistance
          const span=portrait.span
          // An extra in front of a group can obscure an edge even when
          // its centre projects outside it. Keep the padding in metres.
          const gap=span?Math.max(span.left*planeDepth-across,across-span.right*planeDepth)/Math.max(1,planeDepth)
            :Math.abs(across)/planeDepth-halfWidth
          fade=Math.max(T.MathUtils.smoothstep(depth,clearance,clearance+2.46),
            T.MathUtils.smoothstep(gap,.71,1.2))
        }
      }
      if(plane<1||target&&length2<100&&plane<corridor2){
        // Distance to the whole body, including a head close to the lens.
        const gap=Math.max(0,y-camera.y,camera.y-y-1.78*scale)
        const firstPerson=subject&&!portrait&&length2<.36
        fade=Math.min(fade,firstPerson?T.MathUtils.smoothstep(plane+gap*gap,.26**2,.51**2):
          T.MathUtils.smoothstep(plane+gap*gap,.56**2,.92**2))
        if(target&&length2>.01&&length2<100){
          // A short corridor from lens to subject, capped just behind
          // the subject. Leave the crowd on other floors and beyond it.
          const along=(dx*u+dz*v)/length2
          const s=T.MathUtils.clamp(along,0,1)
          if(Math.abs(y+.9*scale-camera.y-s*lift)<1.66){
            const offset=(dx-s*u)**2+(dz-s*v)**2
            // A two-person composition fans out from the lens to both faces.
            const spread=halfWidth*s
            // A pedestrian in front of the player must still be visible
            // when their shoulders meet. Ease out the camera mask near
            // the subject instead of popping the whole body into view.
            const front=T.MathUtils.smoothstep((along-1)*lensDistance,-.72,-.08)*
              T.MathUtils.smoothstep((dx-u)**2+(dz-v)**2,.52**2,.56**2)
            fade=Math.min(fade,portrait?T.MathUtils.smoothstep(offset,(1.16+spread)**2,(1.52+spread)**2):
              Math.max(front,T.MathUtils.smoothstep(offset,.66**2,1.04**2)))
          }
        }
      }
      // Keep a whole silhouette or omit it. A half-opaque bystander
      // becomes a screen-door ghost when the game (or a player) takes
      // a still. Use a short hold at the edge to avoid toggling it back
      // and forth, without stopping motion or dropping its collider.
      const hidden=person.reveal>now&&person.reveal<=now+140
      if(fade<(hidden?.68:.47)){
        person.reveal=now+140
        continue
      }
      person.reveal=0
      const edge=1-T.MathUtils.smoothstep(d,(radius-10)**2,radius**2)
      fade=portrait?(edge>=.5?1:0):edge
      if(fade<.005)continue
      if(!reduced&&(path||person.wander||d<18*18))motion=true
      const near=d<close*close
      if(near)stats.near++
      else stats.far++
      draws.push({person,x,z,y,a,f,w,d,fade,liftArm,detail:0})
    }
    // Both renderers consume the same pose and the final camera/photo mask.
    if(models?.update(draws,now,reduced,view,stats))motion=true
    for(const {person,x,z,y,a,f,w,d,fade,liftArm,detail} of draws){
      const {scale,bulk,look,id}=person
      m.position.set(x,y+.006,z)
      if(detail<1){
        const range=d<close*close?0:d<far*far?1:2
        const b=batches[range],idx=b.mesh.count++
        m.rotation.set(0,a,0)
        m.scale.set(scale*bulk,scale,scale);m.updateMatrix()
        b.mesh.setMatrixAt(idx,m.matrix)
        const pose=visitorPose(look,id,f,w,liftArm,person.photo==='pose')
        b.coverage.setXYZW(idx,fade,liftArm,detail,pose.mix)
        b.tint.setXYZW(idx,look,kit.stride*look+kit.starts[range],kit.offsets[look],id)
        b.cycle.setXYZW(idx,f%tau,w,pose.a,pose.b)
      }
      if(d<38**2){
        m.position.y=y+.032
        if(Math.abs(footLevel(atlas,x,z)-y)>.25)m.rotation.set(0,0,0)
        else{
          const slopeX=footLevel(atlas,x+.5,z)-footLevel(atlas,x-.5,z)
          const slopeZ=footLevel(atlas,x,z+.5)-footLevel(atlas,x,z-.5)
          m.rotation.set(-Math.atan(slopeZ),0,Math.atan(slopeX))
        }
        m.scale.setScalar((1.25+.32*w)*scale*Math.sqrt(fade));m.updateMatrix()
        contacts.setMatrixAt(contacts.count++,m.matrix)
      }
    }
    stats.visible=stats.near+stats.far
    for(const {mesh,tint,cycle,coverage}of batches){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      stats.draws++
      stats.triangles+=mesh.geometry.index!.count/3*mesh.count
      for(const attribute of [mesh.instanceMatrix,tint,cycle,coverage]){
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0,mesh.count*attribute.itemSize)
        attribute.needsUpdate=true
      }
    }
    contacts.visible=!!contacts.count
    if(contacts.visible){
      stats.draws++
      stats.triangles+=contacts.count*2
      contacts.instanceMatrix.clearUpdateRanges()
      contacts.instanceMatrix.addUpdateRange(0,contacts.count*16)
      contacts.instanceMatrix.needsUpdate=true
    }
    return motion
  }
  return Object.assign(update,{stats,nearby:crowd.nearby.bind(crowd),dispose:()=>{
    models?.dispose()
    kit.dispose()
    root.removeFromParent()
    for(const mesh of [contacts,...batches.map(b=>b.mesh)]){
      mesh.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }})
}

