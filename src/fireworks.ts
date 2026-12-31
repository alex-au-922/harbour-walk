import * as T from 'three'
import { clamp, midnight } from './world.ts'
import { finaleStart, programme, showSeconds, type Shell } from './score.ts'
import { spriteCanvas } from './model.ts'

import {starField,type Star} from './shell.ts'
import {droneSites,launchPoint,stations} from './sites.ts'
import {skyWriting} from './year.ts'
type Display = Shell & { origin:ReturnType<typeof launchPoint>; ascent: number; peak:number; spread:number; stars: Star[]; sound: boolean; smoke?: T.Sprite }
const haze=new T.Color(0x9ab3e4)
function burst(event: Shell, smoke?:T.Sprite): Display {
  if(smoke){
    smoke.material.color.set(event.color).lerp(haze, 0.35)
    smoke.renderOrder = 2
  }
  return { ...event,...starField(event), origin:launchPoint(event.site,event.seed),sound:false, smoke }
}
// Along the barge line several gold canopies can cover the same pixels.
// Measure other centres perpendicular to this sight line, in shell units.
// A foreground canopy obscures a rear one more than the reverse.
function willowExposure(shell:Display,veils:Display[],toward:T.Vector3){
  let layers=0
  for(const other of veils){
    if(other===shell)continue
    const dx=other.x-shell.x,dy=other.peak-shell.peak,dz=shell.z-other.z
    const depth=dx*toward.x+dy*toward.y+dz*toward.z
    const lateral2=Math.max(0,dx*dx+dy*dy+dz*dz-depth*depth)
    const radius=.24*(shell.peak+other.peak)
    const cover=Math.max(0,1-lateral2/(radius*radius))
    layers+=cover*cover*(depth>0?2.8:.76)
  }
  return 1/(1+layers)
}
function batch(scene: T.Object3D, count: number, point: boolean, observer: T.Vector4, inscription: T.Vector4) {
  const g = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const rgba = new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', pos)
  g.setAttribute('light', rgba)
  const material = new T.ShaderMaterial({
    uniforms: { pixels: { value: 720 }, observer: { value: observer }, inscription: { value: inscription } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute vec4 light; varying vec4 spark; uniform float pixels;
      uniform vec4 observer,inscription;
      void main(){
        spark=vec4(light.rgb,1.);
        float visible=1.;
        // Intersect the ray to each non-letter spark with the vertical
        // plane of the numerals, including from a moving ferry.
        if(light.w<0. && observer.w>0.){
          vec3 ray=position-observer.xyz;
          float depth=-dot(ray.xz,inscription.xy);
          if(depth>.0001){
            float k=inscription.z/depth;
            float u=(ray.x*inscription.y-ray.z*inscription.x)*k;
            float v=ray.y*k-inscription.w;
            // Half the width of the four figures and half their height.
            float edge=max(abs(u)-17.,abs(v)-5.);
            visible*=1.-observer.w*(1.-smoothstep(0.,3.28,edge))*.95;
          }
        }
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        float diameter=abs(light.w)*pixels*.14/max(1.,-p.z);
        if(light.w<0.){
          // Lines and pinpoints have a minimum pixel footprint. Keep
          // distant light from piling up as more trajectories share a
          // pixel, and project the glow through the actual vertical lens.
          float lens=projectionMatrix[1][1];
          float density=.5*lens*pixels/max(1.,-p.z);
          spark.rgb*=.39+.61*smoothstep(1.,6.4,density);
          diameter*=min(1.,.59*lens);
          spark.w=-visible;
          spark.rgb*=1.-.24*smoothstep(14.,36.,diameter);
          gl_PointSize=clamp(diameter,4.,60.);
        }else gl_PointSize=max(1.,diameter);
      }`,
    fragmentShader: point
      ? `varying vec4 spark;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        if(spark.w>=0.){
          float v=max(0.,1.-length(p));
          gl_FragColor=vec4(spark.rgb,v*v*v+.43*pow(v,13.));
          return;
        }
        // Scale radiance before the additive target clamps each channel.
        float d=dot(p,p);
        float heat=max(spark.r,max(spark.g,spark.b));
        vec3 core=mix(spark.rgb,vec3(heat),.64);
        // Behind the year, a few compact pinpoints still show depth.
        float visibility=-spark.w;
        float corona=visibility*(.174*exp2(-6.*d)+.77*exp2(-23.*d));
        float pin=mix(.12,1.,visibility)*1.52*exp2(-99.*d);
        gl_FragColor=vec4(spark.rgb*corona+core*pin,1.);
      }`
      : `varying vec4 spark;void main(){gl_FragColor=vec4(spark.rgb*abs(spark.w),1.);}`,
  })
  const item = point ? new T.Points(g, material) : new T.LineSegments(g, material)
  item.frustumCulled = false
  item.renderOrder = 5
  scene.add(item)
  let at = 0
  function push(x: number, y: number, z: number, r: number, g: number, b: number, alpha: number, size: number) {
    if (at >= count) return
    pos.setXYZ(at, x, y, z)
    rgba.setXYZW(at, r * alpha, g * alpha, b * alpha, size)
    at++
  }
  // The sign selects the hot core without another attribute or draw call.
  // Keep the separate profile for the tiny, closely packed digit sparks.
  function flare(x:number,y:number,z:number,r:number,g:number,b:number,energy:number,size:number){
    push(x,y,z,r,g,b,energy,-size)
  }
  function flush(view: number) {
    item.visible = at !== 0
    if(!at)return
    material.uniforms.pixels.value = view
    pos.clearUpdateRanges()
    rgba.clearUpdateRanges()
    pos.addUpdateRange(0, at * 3)
    rgba.addUpdateRange(0, at * 4)
    pos.needsUpdate = rgba.needsUpdate = true
    g.setDrawRange(0, at)
    at = 0
  }
  return { push, flare, flush }
}
// The rehearsal score peaks at 18 simultaneous high shells. Share just
// their current centres, radii and intensity with the three drone rigs.
export const burstLimit=20
export function burstVolumes(){
  return {
    burstCount:{value:0},
    burstBounds:{value:Array.from({length:burstLimit},()=>new T.Vector4())},
    burstGlow:{value:new Float32Array(burstLimit)},
  }
}
export function fireworks(scene: T.Object3D, reflections: T.Vector4[], boom: (scale: number) => void,
  volumes?:ReturnType<typeof burstVolumes>) {
  const launch = new T.Group()
  scene.add(launch)
  const scale = 3.08
  launch.scale.setScalar(scale)
  launch.position.y = 1.45 * (scale - 1)
  const bounds=new T.Sphere(),eye=new T.Vector3(),toward=new T.Vector3()
  const observer=new T.Vector4(),inscription=new T.Vector4()
  const fleets=droneSites.map(()=>new T.Vector4()),delta=new T.Vector3()
  const pts = batch(launch,11520,true,observer,inscription),
    streaks = batch(launch,57344,false,observer,inscription)
  // The same local coordinates are used by the geometry and its reflection.
  const writing=skyWriting(pts,streaks,(nx,nz,rho,center,size,glow)=>{
    observer.set(eye.x,eye.y,eye.z,glow)
    inscription.set(nx,nz,rho/size,(center-eye.y)/size)
  })
  const mat = new T.SpriteMaterial({
    map: spriteCanvas(),
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  const travel=new Float32Array(11),wind=new Float32Array(11),fall=new Float32Array(11),glow=new Float32Array(11)
  const current:Display[]=[],smokePool:T.Sprite[]=[],veils:Display[]=[]
  let show: Shell[] = [],
    previous = -100,
    key = -1,
    length = 0,
    next = 0
  function clear(e: Display) {
    if(!e.smoke)return
    e.smoke.removeFromParent()
    smokePool.push(e.smoke)
  }
  return (epoch: number, now: number, duration: number, pixels: number, reduced: boolean, camera?:T.Camera, view?:T.Frustum) => {
    // activeShow starts on the hour. The final pre-midnight countdown
    // is visible on the water even before that display becomes active.
    if(now>=midnight-10000&&now<midnight){epoch=midnight;duration=900}
    duration=showSeconds(duration)
    const t = (now - epoch) * 0.001
    let flash = 0
    if(epoch&&camera){
      launch.updateWorldMatrix(true,false)
      launch.worldToLocal(eye.copy(camera.position))
    }else eye.set(0,0,0)
    for(let i=0;i<reflections.length;i++)reflections[i].set(stations[i].x*scale,stations[i].depth*scale,0,0)
    if (epoch !== key || duration!==length || t < previous || t - previous > 2.25) {
      current.forEach(clear)
      current.length=0
      if (key !== epoch||duration!==length) show = epoch ? programme(duration,epoch===midnight?0:epoch) : []
      key = epoch
      length=duration
      // The score holds seeds only. Seek to the oldest shell that
      // can still be alive, even when joining a half-hour show late.
      next = 0
      let end=show.length
      while(next<end){
        const mid=(next+end)>>>1
        if(show[mid].start<t-6.3)next=mid+1
        else end=mid
      }
    }
    previous = t
    observer.set(eye.x,eye.y,eye.z,0)
    // The supporting flights can lift lettering away from a sight line.
    // They never attenuate firework cores or trails.
    const rehearsal=!!camera&&epoch!==midnight&&epoch!==0&&t>=0&&t<duration
    if(volumes)volumes.burstCount.value=0
    const radius=rehearsal?88/launch.matrixWorld.getMaxScaleOnAxis():0
    for(let i=0;i<fleets.length;i++){
      if(!rehearsal){fleets[i].w=0;continue}
      const p=droneSites[i]
      launch.worldToLocal(delta.set(p.x,p.y,p.z)).sub(eye)
      fleets[i].set(delta.x,delta.y,delta.z,radius)
    }
    if(!epoch||t>=duration||t< -10){
      current.forEach(clear)
      current.length=0
      pts.flush(0)
      streaks.flush(0)
      return 0
    }
    flash=writing(t,duration,eye,reduced,camera?.projectionMatrix.elements[0],rehearsal?fleets:undefined)
    while (next < show.length && show[next].start <= t) {
      const cue=show[next++]
      // Only the lead flowers need smoke. The quicker supporting waves
      // stay in the same two GPU batches, with no new sprite draw calls.
      const plume=!cue.supporting&&cue.pattern!=='fan'&&cue.pattern!=='cross'&&cue.pattern!=='plume'
      const group = burst(cue,plume?(smokePool.pop()??new T.Sprite(mat.clone())):undefined)
      current.push(group)
      if(group.smoke)launch.add(group.smoke)
    }
    // Gather the simultaneous closing willows before compacting current.
    // The show clock, trajectories, skyline flash and sound are shared.
    veils.length=0
    if(camera&&t>=duration-finaleStart)for(const e of current){
      if(e.pattern==='willow'&&e.start>=duration-finaleStart&&!(reduced&&e.supporting))veils.push(e)
    }
    const fade = clamp((duration - t) / 0.65, 0, 1) * (reduced ? 0.34 : 1)
    let kept=0
    for(let entry=0;entry<current.length;entry++){
      const e=current[entry]
      const elapsed = t - e.start,
        age = elapsed - e.ascent
      const low = e.ascent === 0,origin=e.origin
      const z = low?origin.z:-e.z,
        x = low?origin.x:e.x,
        y = e.peak
      if (age > 4.73) {
        clear(e)
        continue
      }
      current[kept++]=e
      if(e.smoke)e.smoke.visible=false
      // Reduced motion follows the slower five-boat score. Keep the
      // clock intact if the viewer changes this preference during a cue.
      if(reduced&&e.supporting)continue
      let visible=true
      if(view&&camera){
        // Conservative bound includes the ascent, the falling willow trails
        // and their waterline. No replay on turning back into the view.
        bounds.center.set(x,y*.65,z);bounds.radius=y*1.52+6
        visible=view.intersectsSphere(bounds.applyMatrix4(launch.matrixWorld))
      }
      if (age < 0&&!visible)continue
      if (age < 0) {
        let lastX=origin.x,lastY=origin.y,lastZ=origin.z
        for (let j = 13; j >= 0; j--) {
          const s = clamp((elapsed - j * 0.032) / e.ascent, 0, 1)
          const px=origin.x+(x-origin.x)*s,pz=origin.z+(z-origin.z)*s
          const py = origin.y+(y-origin.y)*(1.46*s-.46*s*s)
          const a = (1 - j / 14) * fade*(e.supporting?.68:1)
          if (j < 13) {
            streaks.flare(lastX, lastY, lastZ, 1, 0.42, 0.16, a * 0.43, 1)
            streaks.flare(px, py, pz, 1, 0.74, 0.4, a * 0.53, 1)
          }
          pts.flare(px, py, pz, 1, .44, .11, a * (j ? .57 : 1.61), j ? 6.2 : 13.3)
          lastX=px;lastY=py;lastZ=pz
        }
        continue
      }
      if (!e.sound && age > 0.275) {
        if (age < 0.48 && !low&&!e.supporting) boom(e.height / 36)
        e.sound = true
      }
      const rgb = e.stars[1]
      const intensity = Math.exp(-age * 1.06) * fade * (low ? 0.39 : 1.28)*(e.supporting?.32:1)
      // The original water shader has five broad bands. Split each
      // secondary glow between its neighbours. HD reflects the geometry.
      const paired=e.site>=reflections.length
      const r=reflections[paired?e.site-5:e.site]
      const weight=paired?.5:1
      r.z += rgb.r * intensity * .86*weight
      r.w += rgb.g * intensity * .72*weight
      if(paired){
        const nextBand=reflections[e.site-4]
        nextBand.z+=rgb.r*intensity*.43
        nextBand.w+=rgb.g*intensity*.36
      }
      flash = Math.max(flash, intensity)
      if(!visible)continue
      toward.set(eye.x-x,eye.y-y,eye.z-z).normalize()
      const willow = e.pattern === 'willow'
      const exposure=(willow&&veils.length>1?willowExposure(e,veils,toward):1)
        *(e.supporting?(low?.66:.82):1)
      if (e.smoke && !reduced) {
        e.smoke.visible = true
        e.smoke.position.set(x + age * 1.35, y - age * 0.69, z - age * .34)
        e.smoke.scale.set(13 + age * 18, 15 + age * 13, 1)
        e.smoke.material.opacity = (.3 + .33 * Math.exp(-age * 5)) * clamp((4.71 - age) / 3, 0, 1) * fade * (1 - .28 * observer.w) * exposure*(rehearsal?.66:1)
        pts.flare(x, y, z, 1, .55, .24, Math.exp(-age * 9) * 2.58 * fade * exposure, 52)
      }
      const gravity = low ? 4.19 : willow ? 2.19 : 2.56
      const drag = low ? 0.57 : willow ? 0.641 : 0.817
      const outline=e.pattern==='heart'||e.pattern==='star'||e.pattern==='halo'||e.pattern==='pinwheel'
      const tail =
        outline?.116:e.pattern === 'bauhinia' ? .165 : low ? .72 : willow ? 1.02 : e.pattern === 'peony' ? .33
          : e.pattern === 'palm' ? .76 : .54
      // One time sample per trail point, shared by the whole shell.
      const steps = reduced ? 3 : e.supporting ? willow ? 6 : 3 : willow ? 10 : 6
      const life = clamp(age / 0.07, 0, 1)
      // At ignition the stars share a few pixels. Let the shell take on
      // its full brilliance as the sparks separate, then cool by pattern.
      const spread=clamp(age/(low ? .36 : .78),0,1)
      const open=spread*spread*(3-2*spread)
      const shellLight=(.048+.952*open)*(e.pattern==='cross' ? .51 : e.pattern==='plume' ? .68 : 1)*exposure
      const cooling=willow ? .52 : e.pattern==='peony' ? .25 : low ? .33 : .36
      const tipSize=(.57+.43*open)*(reduced ? .78 : 1)
      const spacing=willow ? 3 : low ? 4 : 11
      let last=steps
      for(let j=0;j<=steps;j++){
        const l=j/steps,a=Math.max(0,age-l*tail)
        travel[j]=(1-Math.exp(-drag*a))/drag
        wind[j]=.56*a;fall[j]=gravity*a*a
        glow[j]=(1-l)**1.13*(j?Math.min(1,a/.39):1)
        if(a===0){last=j;break}
      }
      if(volumes&&rehearsal&&!reduced&&!low&&age>0&&volumes.burstCount.value<burstLimit){
        // Use the same drag, wind and gravity as the stars. Ease the mask
        // in and out with the shell so adjacent LEDs never blink on/off.
        const left=clamp(((willow?3.85:2.9)-age)/1.12,0,1)
        if(left>0){
          const i=volumes.burstCount.value++
          delta.set(x+wind[0],y-fall[0],z).applyMatrix4(launch.matrixWorld)
          const radius=.43*e.height*e.spread*travel[0]*launch.matrixWorld.getMaxScaleOnAxis()
          volumes.burstBounds.value[i].set(delta.x,delta.y,delta.z,Math.max(1,radius))
          volumes.burstGlow.value[i]=open*left*left*(3-2*left)*(e.supporting?.66:1)
        }
      }
      for (let i = 0; i < e.stars.length; i += reduced ? 2 : 1) {
        const s = e.stars[i]
        const delay=s.delay??0
        if (age > s.life||age<delay) continue
        const v = age / s.life
        // Near sparks stay bright. Sparks behind the central smoke lose
        // contrast; use the viewer's actual direction from either shore.
        const front=low?0:clamp((s.x*toward.x+s.y*toward.y+s.z*toward.z)/(e.height*.42*e.spread),-1,1)
        const depthLight = low ? .86 : .74+.5*front
        const remaining=clamp((1-v)/cooling,0,1)
        const brightness=depthLight*(delay?Math.min(1,(age-delay)/.09):life)*fade*shellLight
          *remaining*remaining*(3-2*remaining)
        const pulse=reduced?0:Math.sin(s.glitter*13+age*(11+s.glitter))
        const glint=Math.max(0,pulse)
        const peak=glint*glint*glint
        const glitter=1+pulse*(.08+v*.41)
        const flare=.91+.66*peak*peak
        // Darker saturated trails hold the shell colour under the white tips.
        // Warm rear willow grains separate from the pale foreground tips.
        const amber=willow && s.r>.9 ? (.58-.42*front)*(1-s.b) : 0
        const red=s.r*(.18+.82*s.r)
        const green=s.g*(.18+.82*s.g)*(1-.46*amber)
        const blue=s.b*(.18+.82*s.b)*(1-.83*amber)
        let bead=reduced?steps+1:1+Math.floor(s.glitter*9)%spacing
        let lx = 0,
          ly = 0,
          lz = 0,
          la = 0
        for (let j = 0; j <= last; j++) {
          const d = travel[j]
          const px = x + d * s.x + wind[j],
            py = (low ? origin.y : y) + d * s.y - fall[j],
            pz = z + d * s.z
          const alpha=brightness*glitter*glow[j]*(delay ? clamp((age-delay-j/steps*tail)/.085,0,1) : 1)
          if (j === 0) {
            pts.flare(px,py,pz,red,green,blue,alpha*flare,tipSize*s.size*(2.48+.34*front))
          } else {
            streaks.flare(lx,ly,lz,red,green,blue,la,1)
            streaks.flare(px,py,pz,red,green,blue,alpha*1.31,1)
            if (j===bead && j<last) {
              bead+=spacing
              // Spent grains leave the hot stream and settle below the arc.
              const drop=.83*(j/steps)**2
              pts.flare(px+drop*(s.glitter*.12-.46),py-drop,pz+drop*.07*s.z,
                red,green,blue,alpha*(.83+.72*glint),s.size*(1.38+.16*front))
            }
          }
          lx = px
          ly = py
          lz = pz
          la = alpha * 1.31
        }
      }
    }
    current.length=kept
    pts.flush(pixels * scale)
    streaks.flush(pixels * scale)
    return flash
  }
}
