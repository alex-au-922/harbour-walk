import * as T from 'three'
import {dotMarks,rackMarks,sites} from '../sites.ts'
import {waterLevel} from './city.ts'

type Point=[number,number,number]
const tau=Math.PI*2
const night=0x102030,navy=0x1c394d,ocean=0x27637a,steel=0x9bb4c8
const gold=0xe4a04a,ivory=0xffefbc,white=0xd5e6eb

// Low-poly, prelit scenic props. Each level becomes a single indexed,
// vertex-colour mesh shared across both rows. Y is in harbour space.
class Paint {
  private points:number[]=[]
  private rgb:number[]=[]
  private indices:number[]=[]
  private tint=new T.Color()
  private vertex(v:Point,colour:number,k:number){
    const c=this.tint.setHex(colour)
    this.points.push(...v)
    this.rgb.push(Math.min(1,c.r*k),Math.min(1,c.g*k),Math.min(1,c.b*k))
  }
  quad(a:Point,b:Point,c:Point,d:Point,colour:number,k=1){
    const n=this.points.length/3
    this.vertex(a,colour,k);this.vertex(b,colour,k);this.vertex(c,colour,k);this.vertex(d,colour,k)
    this.indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  pool(x:number,y:number,z:number){
    const first=this.points.length/3
    this.vertex([x,y,z],0xe9b973,.9)
    for(let i=0;i<10;i++){
      this.vertex([x+1.59*Math.cos(tau*i/10),y,z+.78*Math.sin(tau*i/10)],0x475868,1)
      this.indices.push(first,first+i+1,first+(i+1)%10+1)
    }
  }
  buoy(x:number,z:number){
    const edge=(a:number,r:number):Point=>[x+r*Math.cos(a),3.87+r*Math.sin(a),z]
    for(let i=0;i<20;i++){
      const a=tau*i/20,b=tau*(i+1)/20
      this.quad(edge(a,.416),edge(b,.416),edge(b,.254),edge(a,.254),i%5===0?white:0xf35e28)
    }
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,col:number){
    const l=x-w*.5,r=x+w*.5,a=z-d*.5,b=z+d*.5,u=y+h*.5,v=y-h*.5
    const A:Point=[l,u,a],B:Point=[l,u,b],C:Point=[r,u,b],D:Point=[r,u,a]
    const E:Point=[l,v,a],F:Point=[l,v,b],G:Point=[r,v,b],H:Point=[r,v,a]
    this.quad(A,B,C,D,col,1.12);this.quad(H,G,F,E,col,.34)
    this.quad(E,F,B,A,col,.57);this.quad(G,H,D,C,col,.75)
    this.quad(F,G,C,B,col);this.quad(H,E,A,D,col,.85)
  }
  hull(){
    let previous:Point[]=[]
    // Chamfered steel hull with an inset keel, red waterline and gold sheer.
    for(const [y,w,d,col] of [
      [waterLevel-.48,17.3,5.72,night],[waterLevel+.37,18.58,6.1,0x984433],
      [2.62,19.3,6.28,navy],[2.83,19.37,6.33,gold],
      [3.05,19.43,6.36,night],[3.21,19.43,6.36,steel]
    ]){
      const row:Point[]=[[-w,y,-d+1.24],[-w+1.42,y,-d],[w-1.42,y,-d],[w,y,-d+1.24],
        [w,y,d-1.24],[w-1.42,y,d],[-w+1.42,y,d],[-w,y,d-1.24]]
      if(previous.length)for(let j=0;j<8;j++){
        const m=(j+1)%8
        this.quad(previous[j],previous[m],row[m],row[j],col,[.61,.94,.72,.68,.75,1,.74,.61][j])
      }
      previous=row
    }
    for(let j=1;j<7;j+=2){
      const v=previous
      this.quad(v[0],v[j],v[j+1],v[j+2],0x475868)
    }
  }
  // A dark painted disk and a narrow metallic lip read as a black tube
  // from above. All the cylindrical detail is omitted in the distant mesh.
  dot(x:number,y:number,z:number,n:number){
    const start=this.points.length/3
    for(let i=0;i<n;i++){
      const a=tau*i/n,c=Math.cos(a),s=Math.sin(a),k=.79+.42*c+.16*s
      this.vertex([x+c*.303,4.29,z+s*.303],0x202533,k)
      this.vertex([x+c*.306,y,z+s*.306],0x626373,k)
      this.vertex([x+c*.306,y,z+s*.306],steel,k)
      this.vertex([x+c*.253,y,z+s*.253],0x7b8589,k)
      this.vertex([x+c*.253,y,z+s*.253],0x050711,1)
      const l=start+i*5,r=start+((i+1)%n)*5
      this.indices.push(l,l+1,r,l+1,r+1,r,l+2,l+3,r+2,l+3,r+3,r+2)
      if(i>0&&i<n-1)this.indices.push(start+4,r+4,l+4)
    }
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('color',new T.Uint16BufferAttribute(this.rgb.map(v=>Math.round(v*65535)),3,true))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
}

function digits(p:Paint,s:number){
  const z=s*6.361
  // The same illuminated 2027 badge faces each shore.
  p.box(0,2.227,z,5.75,1.24,.105,night)
  for(const side of [-1,1])p.box(side*2.81,2.227,z+s*.06,.064,1.24,.04,gold)
  const rows=['111011101110111','001010100010001','111010101110010','100010101000010','111011101110010']
  for(let i=0;i<rows.length;i++)for(let j=0;j<rows[i].length;j++){
    if(rows[i][j]==='0')continue
    const x=(j-7)*.307*s,y=2.236+(.2*(2-i)),d=z+s*.064
    p.quad([x-.139,y-.087,d],[x+.139,y-.087,d],[x+.139,y+.087,d],[x-.139,y+.087,d],ivory)
  }
}

function vessel(far:boolean){
  const p=new Paint()
  p.hull()
  // Pilot house with a stepped overhang, running lights and mast.
  p.box(-16.41,4.29,0,3.11,2.16,5.48,white)
  p.box(-16.41,4.84,0,3.21,.72,5.58,0x19475a)
  p.box(-16.41,5.33,0,3.58,.24,5.93,ivory)
  p.box(-16.41,6.61,0,.14,2.36,.14,steel)
  p.box(-16.41,7.89,0,.25,.27,.25,0xff6551)
  p.box(17.32,5.43,0,.16,4.46,.16,steel)
  p.box(17.32,7.76,0,.26,.3,.26,ivory)
  if(!far){
    p.box(-16.41,5.46,0,3.28,.087,5.51,0x7996ab)
    p.box(-16.41,5.57,0,.84,.27,1.05,navy)
    p.box(-16.41,5.77,0,.91,.17,1.11,steel)
  }
  for(const s of [-1,1]){
    const z=s*5.91
    p.box(0,4.26,z,35.89,far?.115:.071,.073,white)
    p.box(0,3.78,z,35.89,.067,.061,steel)
    p.box(0,3.31,s*6,35.88,.13,.13,gold)
    p.box(-16.42,4.88,s*2.81,2.91,.44,.061,0xf9d389)
    p.box(17.3,4.42,z,.54,.31,.31,s>0?0xef6850:0x4cdcae)
    if(far){
      for(const x of [-17.8,-11.53,-5.76,0,5.76,11.53,17.8])
        p.quad([x-.06,3.21,z],[x+.06,3.21,z],[x+.06,4.26,z],[x-.06,4.26,z],steel)
      for(let j=-2;j<=2;j++){
        p.box(j*5.76,3.99,s*2.42,4.44,1.54,2.95,night)
        p.box(j*5.76,4.03,s*3.91,4.39,.22,.075,ocean)
      }
      continue
    }
    digits(p,s)
    p.buoy(-12.23,s*6.12);p.buoy(12.23,s*6.12)
    for(let j=-10;j<=10;j++)p.box(j*1.766,3.73,z,.056,1.08,.056,steel)
    for(const x of [-16.31,-13.55,-10.51,-7.46,-4.27,4.27,7.46,10.51,13.55,16.31]){
      p.box(x,2.48,s*6.37,.59,1.57,.34,0x111821)
      p.box(x,2.51,s*6.55,.39,.97,.05,0x272f3a)
      p.box(x,3.14,s*6.58,.32,.14,.06,gold)
    }
    for(let j=-1;j<=1;j++)p.box(-16.42+j*.79,4.85,s*2.86,.063,.73,.085,navy)
    for(const x of [-17.45,17.45]){
      p.box(x,3.53,s*4.87,.41,.71,.43,navy)
      p.box(x,3.88,s*4.87,.59,.105,.49,steel)
    }
    for(const z of [-5.87,-2.96,0,2.96,5.87])p.box(17.92*s,3.73,z,.063,1.12,.063,steel)
    for(const y of [3.75,4.26])p.box(17.92*s,y,0,.063,.067,11.8,white)
    for(const x of [-14.81,-18.01]){
      p.box(x,4.83,s*1.35,.104,.45,2.15,0x84d5e1)
      p.box(x,4.83,s*1.35,.118,.53,.072,navy)
    }
    p.box(-16.41,7.12,s*.69,.074,.07,1.38,white)
    p.box(-16.41,7.245,s*1.33,.134,.19,.137,s>0?0xf96b57:0x53fccc)
    // Painted edge markings and pools of warm light around the rail lamps.
    p.box(0,3.218,s*4.31,29.55,.01,.115,gold)
    for(const x of [-14.85,-8.65,-2.87,2.87,8.65,14.85]){
      p.pool(x,3.218,s*5.05)
      p.box(x,3.98,z,.103,1.53,.103,navy)
      p.box(x,4.68,z,.249,.267,.249,ivory)
      p.box(x,4.85,z,.327,.088,.327,ocean)
    }
  }
  if(!far){
    for(const r of rackMarks){
      p.box(r.x,3.37,r.z,4.71,.28,3.23,night)
      p.box(r.x,3.94,r.z,4.45,.92,3.02,ocean)
      p.box(r.x,4.42,r.z,4.5,.1,3.11,0x202530)
      for(const s of [-1,1]){
        p.box(r.x,4.19,r.z+s*1.527,4.43,.093,.046,gold)
        for(let i=-2;i<=2;i++)p.box(r.x+i*.994,3.907,r.z+s*1.56,.081,.924,.082,steel)
      }
    }
    for(const q of dotMarks)p.dot(q.x,q.y,q.z,10)
  }
  return p.finish()
}

function lamps(matrices:T.Matrix4[]){
  const xyz:number[]=[],colours:number[]=[],radii:number[]=[]
  const pos=new T.Vector3()
  for(const [site,matrix] of matrices.entries()){
    function lamp(x:number,y:number,z:number,hue:number,r:number){
      xyz.push(...pos.set(x,y,z).applyMatrix4(matrix).toArray())
      colours.push((hue>>16)/255,((hue>>8)&255)/255,(hue&255)/255)
      radii.push(r)
    }
    lamp(-16.41,7.91,0,0xff4833,7.4)
    lamp(17.32,7.8,0,0xfff7ce,6.8)
    for(const s of [-1,1]){
      lamp(17.3,4.48,s*6.05,s>0?0xff4227:0x39ffb8,6.46)
      lamp(-16.41,4.9,s*2.95,0xffb951,5.3)
      // Cool rail lights distinguish the rear decks through the warm
      // foreground line, without changing the red and green sidelights.
      const rail=site<5?0xffbd59:0x68defe
      for(const x of [-14.85,-8.65,-2.87,2.87,8.65,14.85])lamp(x,4.72,s*5.91,rail,4.6)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('hue',new T.Float32BufferAttribute(colours,3))
  g.setAttribute('radius',new T.Float32BufferAttribute(radii,1))
  const material=new T.ShaderMaterial({
    uniforms:{pixels:{value:720},intensity:{value:1},time:{value:0}},
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 hue;attribute float radius;varying vec3 light;
      uniform float pixels,intensity,time;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        float beacon=step(7.,radius)*(.19+.18*sin(time+position.x*.04));
        light=hue*(intensity+beacon)*(1.-smoothstep(1180.,2160.,-pos.z));
        pos.z+=.16;
        gl_Position=projectionMatrix*pos;
        gl_PointSize=clamp(radius*pixels/max(1.,-pos.z),1.6,103.);
      }`,
    fragmentShader:`varying vec3 light;
      void main(){
        float a=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(light,a*a*a*(.78+.64*a*a*a));
      }`
  })
  const mesh=new T.Points(g,material),viewport=new T.Vector2()
  mesh.name='Deck lights'
  mesh.renderOrder=3
  mesh.layers.enable(1)
  mesh.onBeforeRender=renderer=>{material.uniforms.pixels.value=renderer.getDrawingBufferSize(viewport).y}
  return mesh
}

export function showboats(){
  const root=new T.Group()
  root.name='Harbour 2027'
  const matrices=sites.map(p=>new T.Matrix4().makeRotationY(p.yaw).setPosition(p.x,0,p.z))
  const lights=lamps(matrices)
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const near=new T.InstancedMesh(vessel(false),material,sites.length)
  const far=new T.InstancedMesh(vessel(true),material,sites.length)
  const mirror=new T.InstancedMesh(far.geometry,material,sites.length)
  near.name='Deck detail';far.name='Barge silhouette';mirror.name='Barge reflections'
  // The water camera has independent overscan. Always use its inexpensive
  // silhouette batch, even when a main-camera boat has changed level.
  mirror.layers.set(1)
  matrices.forEach((m,i)=>mirror.setMatrixAt(i,m))
  mirror.computeBoundingSphere()
  root.add(near,far,mirror,lights)
  near.count=far.count=0
  near.visible=far.visible=false
  near.frustumCulled=far.frustumCulled=false
  const view=new T.Frustum(),clip=new T.Matrix4(),bound=new T.Sphere(new T.Vector3(),21.5)
  const range=289
  let detail=0,silhouette=0,disposed=false
  function apply(mesh:T.InstancedMesh,mask:number){
    let n=0
    for(let i=0;i<sites.length;i++)if(mask&(1<<i))mesh.setMatrixAt(n++,matrices[i])
    mesh.count=n
    mesh.visible=n>0
    if(n)mesh.instanceMatrix.needsUpdate=true
  }
  function tick(camera:T.Camera,now:number,day:number,active:boolean){
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let close=0,distant=0
    for(let i=0;i<sites.length;i++){
      const p=sites[i],bit=1<<i
      bound.center.set(p.x,4,p.z)
      if(!view.intersectsSphere(bound))continue
      const d=camera.position.distanceToSquared(bound.center)
      const threshold=range+(detail&bit?25:0)
      if(d<threshold*threshold)close|=bit
      else if(d<2160*2160)distant|=bit
    }
    if(close!==detail){detail=close;apply(near,close)}
    if(distant!==silhouette){silhouette=distant;apply(far,distant)}
    lights.material.uniforms.intensity.value=T.MathUtils.lerp(active?1.53:1.02,.29,day)
    lights.material.uniforms.time.value=tau*(now%4100)/4100
  }
  function dispose(){
    if(disposed)return
    disposed=true
    root.removeFromParent()
    for(const mesh of [near,far,mirror])mesh.dispose()
    near.geometry.dispose();far.geometry.dispose();material.dispose()
    lights.geometry.dispose();lights.material.dispose()
    root.clear()
  }
  return {root,tick,dispose}
}
