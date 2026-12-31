import * as T from 'three'
import {portraitStyle,liveVertexPars,liveVertex,liveFragmentPars,liveFragment} from './portraitStyle.ts'
import {faceUniforms,skinMaps} from './complexion.ts'
import {femaleSkin} from './skinMap.ts'
import {irisRadius} from './personFace.ts'
import {earAxis,earOffsets,mouthY} from './headSurface.ts'
import { hairVertexPars, hairVertex, hairFragmentPars, hairFragment } from './hairShader.ts'
import { faceVertexPars, faceVertex, faceFragmentPars, faceFragment, walkingVertexPars, walkingVertex, walkingFragmentPars, walkingFragment, fringeShade } from './skin.ts'
import {type Hair,type HairColor,defaultHair,stature} from '../avatar.ts'
import {renderStyle,type RenderStyle} from './renderStyle.ts'
import {textileUniforms} from './clothBadges.ts'
import {textilePars,fabricVertexPars,fabricVertex,fabricFragmentPars,fabricFragment} from './portraitFabric.ts'
import {portraitLightPars,portraitLightFragment,portraitUniforms,type PortraitUniforms} from './portraitLight.ts'
import {garmentHem,palettes} from './appearance.ts'
import {angular,clamp,type Person} from '../world.ts'
import {ankleY,arm,coatFront,elbowY,fingers,garment,handBase,hipX,hipY,kneeY,leg,lengths,
  shoulder,shoulderY,wristY,type Look} from './personShape.ts'
import {Footstep,rollY,rollZ} from './stride.ts'
import {boardingPosture} from './boarding.ts'
import {seatHeight} from './city.ts'
import {seatFit} from './seatFit.ts'
import {visitorStride} from './visitorFormat.ts'

const pi=Math.PI,tau=2*pi
const down=new T.Vector3(0,-1,0)
const smooth=(x:number)=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
// Proximal flexion, tip flexion and adduction. The longer middle
// finger reaches over the outer edge while the little finger rests on it.
const slingFingers=[
  [1.313,1.375,.047],[1.027,1.593,.014],[1.336,1.496,-.036],[1.552,.681,-.063],
]
// A relaxed arc from the index towards the little finger and a V
// with the thumb folded onto the curled ring finger.
const heartFingers=[
  [.394,.491,0],[.456,.556,0],[.488,.584,0],[.504,.592,0],
]
const peaceFingers=[
  [.088,.106,.339],[.035,.117,-.294],[1.48,1.688,.058],[1.372,1.664,.073],
]
// The same room slot has the same resting posture on every client.
// Load, extra half-width and the free foot's lead are in metres.
// The sign of the hip shift picks the supporting leg.
const standing=[
  {load: .059,width:.019,lead:.051,turn: .088,look:-.036,tip:-.029,hands:'sling'},
  {load:-.042,width:.041,lead:.029,turn:-.124,look: .122,tip: .022,hands:'loose'},
  {load:-.061,width:.007,lead:.063,turn: .107,look:-.155,tip:-.041,hands:'fold'},
  {load: .044,width:.034,lead:.046,turn:-.071,look: .147,tip: .018,hands:'pocket'},
  {load: .048,width:.011,lead:.076,turn: .151,look:-.145,tip: .058,hands:'pocket'},
  {load:-.056,width:.022,lead:.052,turn:-.103,look:-.075,tip:-.047,hands:'pocket'},
  {load: .037,width:.045,lead:.027,turn: .062,look: .151,tip:-.038,hands:'loose'},
  {load:-.035,width:.009,lead:.036,turn:-.072,look: .135,tip: .025,hands:'fold'},
]
// A fitting should show the garment from cuff to hem, independent of
// the slot number. One leg carries the weight. The other shoe rests
// slightly forward. The face stays near frontal for comparing options.
const fittingStance={load:-.052,width:.038,lead:.077,turn:.083,look:-.015,tip:-.028,hands:'free'}
const shapes=new Map<string,{geometry:T.BufferGeometry,uses:number}>()

// Each bone is specified at its anatomical pivot in the same standing
// coordinates as the garment. Fingers have a proximal and a distal joint.
function skeleton(style:Look,span:number,lapBones:boolean){
  const bones:T.Bone[]=[],origin:T.Vector3[]=[]
  function bone(index:number,name:string,parent:number,x:number,y:number,z=0){
    const b=bones[index]=new T.Bone()
    b.name=name
    origin[index]=new T.Vector3(x,y,z)
    b.position.copy(origin[index])
    if(parent>=0){
      b.position.sub(origin[parent])
      bones[parent].add(b)
    }
  }
  bone(0,'Hips',-1,0,hipY)
  bone(1,'Spine',0,0,.968)
  bone(2,'Head',1,0,1.469,-.012)
  bone(3,'Eyelids',2,0,1.601,-.112)
  bone(4,'Hem',0,0,hipY)
  bone(35,'Locks',2,0,1.618,.119)
  for(let i=0;i<2;i++){
    const s=i*2-1,x=s*span,side=i?'Right':'Left',u=leg(i),a=arm(i)
    if(style==='coat')bone(36+i,side+' coat tail',0,s*hipX,hipY)
    bone(u,side+' thigh',0,s*hipX,hipY)
    if(style==='coat'&&lapBones)bone(coatFront(i),side+' coat front',u,s*hipX,hipY)
    bone(u+1,side+' shin',u,s*hipX,kneeY)
    bone(u+2,side+' shoe',u+1,s*hipX,ankleY)
    bone(a,side+' sleeve',1,x,shoulderY)
    bone(a+1,side+' forearm',a,x,elbowY)
    bone(a+2,side+' hand',a+1,x,wristY)
    for(let j=0;j<4;j++){
      const m=a+3+j*2,fx=x+s*fingers[j],digit=side+' '+['index','middle','ring','little'][j]
      bone(m,digit,a+2,fx,handBase)
      bone(m+1,digit+' tip',m,fx,handBase-lengths[j]*.52,-.002)
    }
    bone(a+11,side+' thumb',a+2,x+s*.025,wristY-.024,-.006)
  }
  return bones
}

function groundContact(){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    uniforms:{feet:{value:new T.Vector4()},track:{value:new T.Vector2()},shade:{value:.75}},
    vertexShader:`varying vec2 v;
      void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform vec4 feet;
      uniform vec2 track;
      uniform float shade;
      float sole(float x,float z,float w){
        vec2 q=(v-vec2(x,z-.053))*vec2(9.5,4.72);
        return w*exp(-dot(q,q)*1.52);
      }
      void main(){
        float body=.41*exp(-11.*dot(v,v));
        float shoe=sole(track.x,feet.x,feet.z)+sole(track.y,feet.y,feet.w);
        gl_FragColor=vec4(.026,.019,.03,shade*min(1.,body+shoe));
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(1.36,1.93).rotateX(-pi/2),material)
  mesh.name='Contact'
  mesh.position.y=.017
  mesh.renderOrder=1
  return mesh
}

// The player mesh keeps its atlas during a walk, without requesting
// the high-detail head, a second material or a portrait depth pass.
function walkingLight(material:T.MeshStandardMaterial,style:RenderStyle,look:Look,geometry:T.BufferGeometry,light?:PortraitUniforms){
  material.customProgramCacheKey=()=>material.userData.cityDisplay?'walking-city':'walking-studio'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,skinMaps,faceUniforms(style),textileUniforms(look,style,shoulder(look,style.body,style.frame)),{
      portraitStyle,portraitSun:light?.portraitSun??{value:1},
      irisTint:{value:new T.Color(palettes.iris[style.iris][1])},
      faceTint:{value:new T.Color(palettes.skin[style.skin][1])},
    })
    const fine=femaleSkin(style)
    const [top,bottom]=geometry.userData.aperture??[5,-5]
    shader.uniforms.fineSkin={value:fine?1:0}
    shader.uniforms.portraitMatch={value:(!fine&&style.face===0)||(fine&&style.face===3)?1:0}
    shader.uniforms.roundJaw={value:jawRetention(style)}
    shader.uniforms.faceShape={value:faceDimensions(style,top,bottom)}
    shader.vertexShader=liveVertexPars+walkingVertexPars+shader.vertexShader.replace('#include <begin_vertex>','\n#include <begin_vertex>\n'+walkingVertex+liveVertex)
    shader.fragmentShader=textilePars+liveFragmentPars+walkingFragmentPars+shader.fragmentShader.replace('#include <color_fragment>','\n#include <color_fragment>\n'+walkingFragment+'\nif(vRegion>6.5&&vRegion<8.5)diffuseColor.rgb=embroider(diffuseColor.rgb,vSkin);')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clothRoughness(floor(vRegion-5.5),vSkin,roughnessFactor);')
      .replace('#include <opaque_fragment>',liveFragment+'\n#include <opaque_fragment>')
  }
}

function jawRetention(style:RenderStyle){
  // Preserve the distinctive jaw of the broad and tapered portraits.
  if(style.face===1||style.head===7)return 1
  return style.head===3||style.head===5?.7:0
}

function faceDimensions(style:RenderStyle,top:number,bottom:number){
  return new T.Vector4(top,bottom,[4.4,6.7,.3,8.4,2.6,3.2][style.mouth],-mouthY[style.face])
}

// A close-up shares one skin shader and light rig across the two people.
function portraitLight(material:T.MeshStandardMaterial,style:RenderStyle,geometry:T.BufferGeometry,grip:{value:number},look:Look,light=portraitUniforms()){
  const [top,bottom]=geometry.userData.aperture??[5,-5]
  const orbit=faceDimensions(style,top,bottom)
  const expression={value:0},raised={value:new T.Vector2()}
  material.customProgramCacheKey=()=>material.userData.cityDisplay?'portrait-city':'portrait-studio'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,light,skinMaps,faceUniforms(style),textileUniforms(look,style,shoulder(look,style.body,style.frame)))
    const fine=femaleSkin(style)
    shader.uniforms.fineSkin={value:fine?1:0}
    shader.uniforms.naturalBrow={value:style.brows===(fine?1:2)?1:0}
    shader.uniforms.portraitMatch={value:(!fine&&style.face===0)||(fine&&style.face===3)?1:0}
    shader.uniforms.skinDetail={value:style.detail}
    shader.uniforms.faceTint={value:new T.Color(palettes.skin[style.skin][1])}
    shader.uniforms.grip=grip
    shader.uniforms.handSpan={value:1000*shoulder(look,style.body,style.frame)}
    shader.uniforms.portraitStyle=portraitStyle
    shader.uniforms.expression=expression
    shader.uniforms.raised=raised
    shader.uniforms.roundJaw={value:jawRetention(style)}
    shader.uniforms.faceShape={value:orbit}
    shader.uniforms.irisSize={value:irisRadius(style.face)}
    shader.uniforms.earAxis={value:earAxis(style.face)}
    shader.uniforms.earOffset={value:earOffsets[style.ears]}
    shader.uniforms.fringeShade={value:geometry.userData.fringeShade??=fringeShade(geometry)}
    shader.vertexShader=faceVertexPars+hairVertexPars+fabricVertexPars+shader.vertexShader.replace('#include <begin_vertex>','\n#include <begin_vertex>\n'+faceVertex+hairVertex+fabricVertex)
    shader.fragmentShader='uniform float grip, handSpan; uniform vec2 raised;\n'+faceFragmentPars+hairFragmentPars+textilePars+fabricFragmentPars+portraitLightPars+shader.fragmentShader
      .replace('#include <color_fragment>','\n#include <color_fragment>\nif(vFabric>.5&&vFabric<2.5)diffuseColor.rgb=embroider(diffuseColor.rgb,vSkin);')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clothRoughness(floor(vFabric+.5),vSkin,roughnessFactor);')
      .replace('#include <opaque_fragment>',`
      ${portraitLightFragment}
      ${faceFragment}
      ${hairFragment}
      ${fabricFragment}
      // Bind-space coordinates in mm keep the ridges on the knuckles
      // and the shadow of the cuff on the wrist as the arm turns.
      if(grip>.0&&abs(vFabric-4.)<.5&&vSkin.z< -80.){
        // Contact shade follows the diagonal run of the strap while
        // the palm and the thumb press the leather against the chest.
        vec2 band=vSkin.xy+vec2(14.,381.);
        float along=dot(band,vec2(-.57,.82));
        float cover=1.-smoothstep(35.,66.,abs(along-3.));
        float thumb=1.-smoothstep(8.,20.,length(band-vec2(-29.,32.)));
        outgoingLight*=1.-grip*(.45*cover+.21*thumb);
      }
      // Mirror the knuckle and nail pattern across the bind pose.
      float detail=vSkin.x<0.?grip+raised.x:raised.y;
      if(detail>.0&&vFabric>5.5){
        vec3 h=vec3(handSpan-abs(vSkin.x),vSkin.y+780.,vSkin.z);
        float back=smoothstep(0.,9.,h.z);
        float along=h.y+84.;
        float across=h.x*(1.+.29*smoothstep(6.,78.,along));
        float row=clamp(floor((h.x+40.)*.05),0.,3.);
        float len=row<.5?79.:row<1.5?87.:row<2.5?80.:63.;
        float joint=along+.52*len;
        float ridge=-cos(across*.311);
        float knuckle=exp(-pow(abs(along-4.-.011*h.x*h.x)*.09,2.));
        float tendon=smoothstep(-3.,11.,along)*(1.-smoothstep(14.,65.,along));
        float between=1.-smoothstep(.0,.67,max(.0,dot(normal,normalize(vViewPosition))));
        float fold=exp(-pow(abs(joint)*.124,2.));
        float web=(1.-smoothstep(.0,11.,abs(along+10.)))*(.5+.5*cos(h.x*.311));
        // The palm already receives the portrait key. Add only local
        // relief here so starting a gesture doesn't dim the whole hand.
        float tone=.97-.22*between;
        tone+=(.056*tendon*ridge+(.122+.099*ridge)*knuckle)*back-.23*web-.22*smoothstep(58.,84.,along);
        float line=exp(-pow(abs(joint+1.5*ridge+1.)*.71,2.))+.65*exp(-pow(abs(joint+ridge-2.2)*.83,2.));
        tone+=.135*fold-.23*smoothstep(39.,66.,-along)-.091*back*line;
        float flush=.071*knuckle+.102*fold;
        vec3 tint=vec3(tone,tone-flush,tone-.61*flush);
        // The thumbnail rolls onto the side, leaving the pad free to
        // grip the leather. Work in the thumb's unbent frame.
        if(h.x< -44.&&h.z< -9.){
          vec3 p=h-vec3(-59.,-78.,-22.7);
          vec2 nail=vec2(dot(p,vec3(.68,-.28,.678)),dot(p,vec3(.08,-.91,-.404)))/vec2(6.1,6.65);
          float rim=pow(dot(nail*nail,nail*nail),.25);
          float layer=smoothstep(5.,7.,dot(p,vec3(-.73,-.32,.615))+8.);
          float plate=layer*(1.-smoothstep(.82,1.18,rim));
          tint*=1.-.13*layer*exp(-pow(abs(rim-1.07)*6.,2.));
          tint=mix(tint,vec3(.962,.85,.86)+.11*smoothstep(.58,1.,nail.y)+.075*exp(-pow(abs(nail.x+.33)*3.,2.)),plate);
        }
        outgoingLight*=mix(vec3(1.),tint,detail);
      }
      #include <opaque_fragment>`)
    if(material.userData.cityDisplay)shader.fragmentShader='#define CITY_PORTRAIT\n'+shader.fragmentShader
  }
  return {expression,raised}
}

export function human(id:number,style:Look,hair:Hair=defaultHair(style),hairColor:HairColor='black',styleCode?:string,close=false,lighting?:PortraitUniforms,
  visitor?:{geometry:T.BufferGeometry;phoneLift?:number;step?:{f:number;w:number}}){
  const root=new T.Group()
  root.name='Pedestrian '+id+' / '+style
  const outfit=style+'/'+hair+'/'+hairColor+'/'+(styleCode??'')
  const appearance=renderStyle(styleCode,style)
  // The crowd parent already applies this same factor to every level of detail.
  // Scale the rig uniformly around the soles. Bone lengths, hands, clothes
  // and facial proportions therefore stay in one coordinate system.
  const size=visitor?1:(appearance.height??stature.base)/stature.base
  if(!visitor)root.scale.setScalar(size)
  const grip={value:0}
  function surface(detail:boolean){
    const key=(detail?'portrait/':'')+outfit
    // Visitor batches own their buffers independently of the player cache.
    let shape=visitor?{geometry:visitor.geometry,uses:0}:shapes.get(key)
    if(!shape){
      shape={geometry:garment(style,hair,hairColor,styleCode,detail),uses:0}
      shapes.set(key,shape)
    }
    shape.uses++
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.84})
    const face=detail?portraitLight(material,appearance,shape.geometry,grip,style,lighting):undefined
    if(!detail)walkingLight(material,appearance,style,shape.geometry,lighting)
    return {key,shape,material,face}
  }
  type Surface=ReturnType<typeof surface>
  function release(s:Surface){
    s.material.dispose()
    if(!visitor&&!--s.shape.uses){
      s.shape.geometry.userData.fringeShade?.dispose()
      s.shape.geometry.dispose()
      shapes.delete(s.key)
    }
  }
  let current=surface(close),spare:Surface|undefined,until=0
  let face=current.face
  const body=new T.SkinnedMesh(current.shape.geometry,current.material)
  // Both meshes use the same bind pose. Swap only the surface so that
  // changing distance doesn't reset stride, ground contact or gestures.
  // Keep at most one alternate briefly while crossing back and forth.
  function setDetail(next:boolean,stamp:number){
    if(disposed||visitor||next===close)return false
    const previous=current
    current=spare??surface(next)
    spare=previous
    until=stamp+12000
    close=next
    face=current.face
    body.geometry=current.shape.geometry
    body.material=current.material
    return true
  }
  function trimDetail(stamp:number){
    if(spare&&stamp>=until){
      release(spare)
      spare=undefined
    }
  }
  body.name='Outfit'
  // Include a jump, a seated pose, outstretched fingers and a full stride.
  body.boundingSphere=new T.Sphere(new T.Vector3(0,1.24,0),1.63)
  const build=appearance.body
  const armSpan=shoulder(style,build,appearance.frame)
  const bones=skeleton(style,armSpan,!visitor)
  body.add(bones[0])
  const rig=new T.Skeleton(bones)
  body.bind(rig)
  const contact=groundContact()
  root.add(body,contact)
  const feet:T.Vector4=contact.material.uniforms.feet.value
  const track:T.Vector2=contact.material.uniforms.track.value
  const chin=bones[2],chest=bones[1],hips=bones[0]
  const neckY=chin.position.y,neckZ=chin.position.z
  const target=new T.Vector3(),pole=new T.Vector3(),upper=new T.Vector3(),lower=new T.Vector3()
  const mx=new T.Matrix4(),axisX=new T.Vector3(),axisY=new T.Vector3(),axisZ=new T.Vector3()
  const handPose=new T.Quaternion(),goal=new T.Quaternion(),forearm=new T.Quaternion()
  const footPose=new T.Quaternion(),footAngles=new T.Euler()
  const reach=shoulderY-elbowY,fore=elbowY-wristY
  const thigh=hipY-kneeY,calf=kneeY-ankleY
  const hemDepth=hipY-garmentHem(style,appearance.tailoring)
  const shortCoat=hemDepth<.3
  // Rest the palm over the knee, with room for the tied overlap and
  // the added thickness of the roomier thigh and hip patterns.
  const palmEase=(build===1?.006:0)+(appearance.frame===3?.01:appearance.frame===2?.007:0)+
    (appearance.tailoring===2?.01:0)
  const standingReach=Math.sqrt(thigh*thigh+calf*calf+2*thigh*calf*Math.cos(pi/30))
  const shoreFit=seatFit(size,false),deckFit=seatFit(size,true)
  // Match the front of the fitted jacket on each frame. The slim cut
  // sits closer to the rib cage, the two fuller cuts sit farther out.
  const strapDepth=[0,-.0095,.0124,.0109][appearance.frame??0]+(current.shape.geometry.userData.slingEase??0)
  const hasStrap=build===1&&style==='jacket'&&!appearance.tailoring
  const puff=style==='parka'
  let resting=1
  const soles=[new Footstep(-1),new Footstep(1)]
  const ankles=[new T.Vector3(),new T.Vector3()]
  const inverseHips=new T.Quaternion()
  const armAngles=[new T.Vector2(-.082,.32),new T.Vector2(-.082,.32)]
  let gait=0,run=0,phase=0,pace=0,disposed=false
  let wasMoving=false,bank=0,gaze=0,drive=0,inertia=0,stopping=1,launch=1
  let lean=0,supportTime=0,leadFoot=0

  // Specify the direction of the fingers and the palm independently of
  // the elbow. This keeps the V facing the lens and the two palms parallel.
  function palm(q:T.Quaternion,fx:number,fy:number,fz:number,nx:number,ny:number,nz:number){
    axisY.set(-fx,-fy,-fz).normalize()
    axisZ.set(-nx,-ny,-nz)
    axisX.crossVectors(axisY,axisZ).normalize()
    axisZ.crossVectors(axisX,axisY)
    q.setFromRotationMatrix(mx.makeBasis(axisX,axisY,axisZ))
  }
  const roll=new T.Quaternion()
  const axial=(angle:number)=>roll.set(0,Math.sin(angle*.5),0,Math.cos(angle*.5))
  function reachTo(a:number,s:number,active:number,relaxed:number,lift:'heart'|'peace'|undefined,hang:number){
    const distance=clamp(target.length(),.075,reach+fore-.0004)
    target.normalize()
    pole.addScaledVector(target,-pole.dot(target)).normalize()
    const along=(distance*distance+reach*reach-fore*fore)/(2*distance)
    upper.copy(target).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,reach*reach-along*along)))
    lower.copy(target).multiplyScalar(distance).sub(upper).normalize()
    bones[a].quaternion.setFromUnitVectors(down,upper.normalize())
    // Carry the sleeve frame across the elbow. Re-aiming both bones
    // from vertical independently flips the cuff when the forearm rises.
    forearm.setFromUnitVectors(upper,lower).multiply(bones[a].quaternion)
    bones[a+1].quaternion.copy(bones[a].quaternion).invert().multiply(forearm)
    const hand=bones[a+2].quaternion.copy(forearm).invert().multiply(handPose)
    // Keep the natural roll of the palm. Ease only the sideways bend
    // towards the solved forearm when a hand hangs beside the seam.
    if(hang){
      axisY.copy(down).applyQuaternion(hand)
      axisX.copy(axisY).lerp(down,hang).normalize()
      hand.premultiply(roll.setFromUnitVectors(axisY,axisX))
    }
    // Split axial rotation between shoulder, forearm and palm while
    // keeping both IK end points fixed. Use the relaxed palm as reference
    // so reaching up past the vertical never flips a sleeve through 180°.
    const neutral=s*1.23
    if(lift&&active>0&&active<1){
      // Both halves of the lift share a forearm-relative palm midway.
      // Interpolating opposite world poses directly can flip the sleeve.
      const turn=lift==='heart'?-.41:3.32
      const middle=smooth(2*Math.min(active,1-active))
      hand.slerp(axial(s*mix(1.34,turn,active)),middle)
      if(lift==='heart'){
        // Bring fingertips inwards past a neighbour, then release
        // the wrist on the way above the hair and winter headwear.
        const bend=2.42*active*(1-active)*(1.42-active)*(1-smooth((active-.62)/.23))
        hand.multiply(roll.set(Math.sin(bend),0,0,Math.cos(bend)))
      }
    }
    const twist=neutral+angular(2*Math.atan2(hand.y,hand.w)-neutral)
    const elbow=bones[a+1].quaternion
    const transfer=.68*twist
    // Let the forearm turn into the hold without winding up the sleeve cap.
    const shoulderTwist=transfer*(1-.57*relaxed)*(1-.56*active)*(1-.59*grip.value)
    bones[a].quaternion.multiply(axial(shoulderTwist))
    elbow.premultiply(axial(-shoulderTwist)).multiply(axial(transfer))
    hand.premultiply(axial(-transfer))
  }

  function animate(p:Person,now:number,dt:number,speed:number,reduce:boolean,lens?:T.Vector3,framing:number|'wide'|'walk'|'harbour'|'fitting'=0){
    // Photo direction is independent of the mesh. A nearby walker can
    // wear the full head without freezing their blink or facing the lens.
    const portrait=close&&(typeof framing==='number'||framing==='harbour')
    let poseLean=typeof framing==='number'?framing:0
    // A recycled visitor rig adopts its new owner's idle pose and blink.
    const identity=visitor?p.id:id
    const fitting=framing==='fitting'
    const idle=fitting?fittingStance:standing[identity&7],support=Math.sign(idle.load)
    const catchStrap=idle.hands==='sling'&&hasStrap
    const wearStrap=catchStrap||hasStrap&&idle.hands==='loose'&&support<0
    const bendAtHip=idle.hands==='pocket'||(idle.hands==='sling'&&!catchStrap)
    const scarf=puff&&build===2&&bendAtHip
    const seated=p.seat>=0||p.aboard,aboard=p.aboard||!!p.wheel&&seated
    const j=seated||!p.jump?0:clamp((now-p.jump)/790,0,1)
    const lift=3.28*j*(1-j),air=j===1?0:Math.sin(j*pi)
    const time=now-p.wave,action=p.gesture
    const span=action==='dance'?5000:action==='peace'||action==='heart'?4000:action?3000:1770
    const both=action==='clap'||action==='heart'||action==='cheer'||action==='bow'||action==='dance'
    const fade=action==='bow'?735:both&&action!=='clap'?444:255
    const pose=p.wave?smooth(time/fade)*smooth((span-time)/(fade+35)):0
    const beat=pose?time*pi/(reduce?990:533):0
    const beatSide=Math.sin(beat),pulse=Math.sin(beat*2)
    const bow=action==='bow'?pose*(seated?.426:.682)*(reduce?.51:1):0
    const cheer=action==='cheer'?pose:0
    const heart=action==='heart'?pose:0
    const liftHand=action==='heart'||action==='peace'?action:undefined
    const digits=action==='heart'?heartFingers:action==='peace'?peaceFingers:undefined
    if(face){
      const grin=action==='heart'||action==='peace'||action==='cheer'?1:action==='clap'||action==='dance'?.65:0
      const warm=[.26,.42,0,.52,.14,.19][appearance.mouth]
      face.raised.value.set(.77*heart,liftHand ? .77*pose : 0)
      face.expression.value=pose*grin+(1-pose)*(lens?Math.min(.79,warm*2.45):warm*.44)
    }
    const wink=reduce||(close&&framing!=='walk')?0:Math.max(0,1-Math.abs(((now+identity*733)%4590)-2180)/83)
    const breath=reduce?0:Math.sin(now*.00283+identity)
    const swingRate=reduce?.55:1
    const step=Math.min(.09,Math.max(0,dt))
    // Stride and foot locks use rig metres. Travel speed stays in world
    // metres per second, so a shorter walker takes more steps.
    const sample=visitor?.step
    // Street motion must stop against a barrier, even if a stale peer
    // speed survives. Visitor poses and in-place previews have their own clock.
    const blocked=framing==='walk'&&!sample&&p.x===root.position.x&&p.z===root.position.z
    const velocity=seated||blocked||speed<=.03?0:clamp(speed,0,6.2)/size,moving=clamp(velocity/1.36,0,1)
    if(sample)root.rotation.y=p.a
    const heading=angular(p.a-root.rotation.y)
    const turn=heading*(1-Math.exp(-step*18))
    root.rotation.y+=turn
    const dx=(root.position.x-p.x)/size,dz=(root.position.z-p.z)/size
    const c=Math.cos(root.rotation.y),sn=Math.sin(root.rotation.y)
    // A preview can drive the skeleton in place. In the world use real
    // displacement, including steering, collision slides and peer samples.
    const along=dx||dz?dx*sn+dz*c:velocity*step
    const across=dx*c-dz*sn
    root.position.set(p.x,0,p.z)
    const reset=!!sample||seated||Math.hypot(dx,dz)*size>1||dt>.18
    if(reset){
      gait=run=pace=bank=gaze=drive=inertia=0
      wasMoving=false
      for(const angle of armAngles)angle.set(-.082,.32)
      launch=stopping=1
    }
    // The release in a double tap can last only one frame. Replant the
    // supporting shoe before switching from walking to a full stride.
    const starting=!sample&&!wasMoving&&velocity>0&&(gait<.04||stopping>.075||velocity>3.35)
    if(velocity){
      if(starting){
        launch=0
        leadFoot=soles[0].clearance<=soles[1].clearance?0:1
        soles[leadFoot].plant()
      }
      stopping=1
    }else if(wasMoving&&gait>.035&&!air){
      stopping=0
      // In flight, catch the weight on the forward foot. The trailing
      // toe may still be lower even though it has already pushed off.
      const [a,b]=soles
      const left=a.clearance>0&&b.clearance>0?a.z<b.z:a.clearance<=b.clearance
      soles[0].brake(left)
      soles[1].brake(!left)
    }
    wasMoving=velocity>0
    stopping=Math.min(1,stopping+step)
    launch=Math.min(1,launch+step)
    // Forward loading responds to changes of speed. A turn is led by the
    // gaze and shoulders, with the pelvis banking into the curve a beat later.
    drive+=(clamp((velocity-inertia)*.25,-1,1)-drive)*(1-Math.exp(-step*17))
    inertia+=(velocity-inertia)*(1-Math.exp(-step*12))
    gaze+=(clamp(heading,-1.2,1.2)-gaze)*(1-Math.exp(-step*38))
    bank+=(clamp(turn/Math.max(step,.001)*.49,-1,1)-bank)*(1-Math.exp(-step*16))
    gait+=(moving-gait)*(1-Math.exp(-step*(moving?23:11)))
    // End the decay before the last braking step settles. Otherwise an
    // idle foot can still carry a tiny positive lift many seconds later.
    if(!moving&&gait<.0001)gait=0
    pace+=(velocity-pace)*(starting?1:1-Math.exp(-step*17))
    run+=(smooth((velocity-1.86)/1.49)-run)*(starting?1:1-Math.exp(-step*13))
    if(sample){
      // Visitor rigs can be promoted, recycled or first seen mid-stride.
      // Use the same distance and support phase as the baked walk clip.
      gait=sample.w;pace=velocity;run=bank=gaze=drive=0
    }
    const hz=mix(.688+.264*Math.min(2,pace),1.254+.069*pace,run)
    const walk=seated?0:gait*(1-air)
    const energy=walk*swingRate
    const strideLength=sample?visitorStride:Math.max(1.36,pace)/hz
    // Plant the running shoe closer to the hip. Keep the cadence tied
    // to distance so the shorter support still matches the ground.
    const spanZ=Math.min(mix(.57,.372,run)*strideLength,.79-.028*run)
    const requested=spanZ/strideLength
    // Changing speed mid-step must not skip the knee lift or rewind the
    // swing into a second landing. Spread timing changes across the step.
    const timing=clamp(requested-supportTime,-1.38*step,.99*step)
    if(sample||starting||!moving)supportTime=requested
    else{
      if(timing>0)phase+=timing*Math.min(1,(phase%.5)/supportTime)
      supportTime+=timing
    }
    const stance=supportTime,distance=spanZ/stance,plant=spanZ*mix(.43,.206,run)
    // Begin with the loaded foot under the pelvis. Its stride follows
    // distance immediately while the other knee and the arms gather speed.
    if(starting)phase=leadFoot*.5+clamp((plant+soles[leadFoot].z)/distance,0,stance)
    phase=(phase+step*(moving?clamp(velocity/(distance*Math.max(moving,.01)),hz*.8,hz*1.32):hz*gait))%1
    if(sample)phase=(sample.f/tau+plant/distance+1/48)%1
    const weight=.5+.5*Math.cos(2*tau*(phase-mix(.012,stance*.47,run)))
    const settle=.021*smooth((pace-1.68)/.67)*(1-smooth((pace-3.2)/1.63))
    // Keep cadence and the support track in reduced motion. Reduce the
    // airborne lift, vertical excursion and upper-body movement instead.
    // Load the knee and hip together over the support leg, then let
    // the heel rise as the knee straightens.
    const pressure=weight*(1-.43*run*(1-weight))
    const compression=reduce?.64+.36*pressure:pressure
    const bounce=(mix(-.002-.05*compression,.003-.067*compression,run)-settle)*walk*walk
    const steering=bank*energy
    const lookAhead=gaze*energy
    const driveAngle=drive*(reduce?0:1)*(1-air)
    const armPhase=phase+.021+.151*run
    const stride=Math.cos(tau*armPhase)*energy
    // The forearm reverses after the shoulder. At walking pace the
    // wrist and loose fingertips follow the forearm a little later.
    const foreSwing=Math.cos(tau*(armPhase-mix(.044,.033,run)))*energy
    const loose=energy*(1-run),follow=loose*Math.sin(tau*(armPhase-.053))
    // Transfer weight to the planted foot, then alternate an outward tap
    // with a forward kick. Only the upper body grooves while travelling.
    const dance=action==='dance'?pose*(reduce?.38:1):0
    const steps=seated?0:dance*(1-moving)*(1-air)
    const kick=.5-.5*Math.cos(beat*.5)
    const rock=steps*.094*beatSide
    const pump=reduce?0:cheer*(.5+.5*pulse)
    const heel=seated?0:.037*pump*(1-walk)*(1-air)
    // Fold at the knees and waist under the beams while the foot solver
    // keeps a planted shoe on the deck. Tilt the head slightly forward.
    const duck=visitor||seated?0:(boardingPosture(p,now)?.duck??0)/size
    // Seat boards are fixed in world space, not scaled with the guest.
    const fit=aboard?deckFit:seated&&seatHeight(p.seat)!==.442?seatFit(size,false,seatHeight(p.seat)):shoreFit
    let height=seated?fit.hipY:hipY-.006+lift+bounce-.028*Math.abs(driveAngle)+
      heel-steps*(.041+.032*Math.cos(2*beat))-.014*bow-.87*duck
    // A sprint changes ground speed immediately. Load the torso over
    // the first push-off even if a short tap left the gait half active.
    const sprint=run*smooth((pace*size-3)/3.2)
    const pitch=(.052+(.102+.024*weight)*run+(.113+.012*weight)*sprint)*energy+driveAngle*.198
    lean=reset?pitch:lean+clamp(pitch-lean,-3.7*step,3.7*step)
    // Release a hold on the first step. Transfer weight more gradually
    // on stopping, while the free foot lands. No extra idle oscillation.
    if(sample)resting=1-sample.w
    else if(reset)resting=(moving||seated)?0:1
    else resting=clamp(resting+(moving?-step/.188:step/.365),0,1)
    const still=seated?0:smooth(resting)*(1-air)*(1-pose)
    const rest=portrait?0:still
    // The sea-facing photograph keeps a frontal body and gaze, with
    // the same hand poses as an ordinary group standing at rest.
    const armRest=framing==='harbour'&&lens&&!moving&&!air?still:rest
    // In a wide shot a raised arm leaves the weight on the supporting
    // leg. Keep both existing footprints and soften the opposite knee.
    const wide=framing==='wide'&&lens&&!seated&&!moving&&!air&&action!=='bow'&&action!=='dance'
      ?smooth(resting)*pose:0
    // The nearer sitter bends a knee and turns the outside shoulder in.
    // Transfer weight through the hips, keeping both shoe targets fixed.
    const candid=portrait&&lens&&!seated?clamp((Math.abs(poseLean)-.041)*15,0,1)*(1-moving):0
    const paired=candid*smooth(resting)*(1-pose)*(1-air)
    const near=poseLean<0,inward=Math.sign(poseLean)*paired
    const turnIn=(near?.18:.04)*inward
    height-=(near?.016:.002)*paired
    const load=idle.load*(rest+1.08*wide)
    const hipLoad=load-.037*inward
    const shift=hipLoad-mix(.03,.018,run)*Math.cos(tau*(phase-.21+.094*run))*energy-.04*steering
    const hipYaw=-1.38*hipLoad-mix(.10,.116,run)*Math.cos(tau*(phase+.078))*energy
    const hipRoll=(1.22+.56*wide+.76*paired)*hipLoad-(.046+.011*run)*Math.sin(tau*(phase+.058))*energy+.037*steering
    const shoulders=idle.turn*(rest+wide)+mix(.081,.210,run)*Math.cos(tau*(phase+.121))*energy
    const tiltBody=-.81*load+.033*Math.sin(tau*(phase+.137))*energy+steering*(.06+.123*run)
    hips.rotation.set(0,hipYaw,hipRoll,'YXZ')
    inverseHips.copy(hips.quaternion).invert()
    const hipCos=Math.cos(hipYaw),hipSin=Math.sin(hipYaw)
    const rollCos=Math.cos(hipRoll),rollSin=Math.sin(hipRoll)
    // Lead with the chin, then turn back towards the lens. Ease out of
    // this stance while the hands rise so gestures keep their clearance.
    grip.value=hasStrap?candid*(1-pose)+(wearStrap?armRest:0)+(catchStrap&&!both?wide:0):0
    poseLean*=1-.58*pose-(near?.13:.32)*paired
    chin.position.y=neckY-.011*paired
    chin.position.z=neckZ-.009*paired
    chest.rotation.set(-lean-1.15*duck-.066*air-(seated?.053:0)+.004*breath-bow+
      dance*(.056*pulse-.034)+.044*cheer-(near?.065:.055)*paired,
      shoulders-hipYaw+.105*steering+.081*lookAhead+(action==='point'?pose*.12:0)+.231*dance*Math.cos(beat)+turnIn,
      tiltBody-hipRoll+.106*dance*beatSide+.033*heart+poseLean,'YXZ')
    chin.rotation.set(.81*lean-.27*duck+.013*breath+(seated?.038:0)-.23*bow+
      .071*cheer-.071*dance*pulse+.48*idle.tip*rest+(near?.041:.063)*paired,
      idle.look*rest-.81*shoulders+.137*steering+.236*lookAhead+(reduce?0:.046*Math.sin(now*.00151+identity))-(action==='point'?pose*.11:0)-.116*dance*Math.cos(beat)-turnIn-.018*inward,
      idle.tip*(rest+wide+.25*paired)-.61*tiltBody+(action==='peace'?-.122*pose:0)-.103*heart-.161*dance*beatSide-.48*poseLean-(near?.10:0)*paired)
    // Each person looks toward the same lens from their own spot. Keep
    // the stance and hand poses intact, and let a bow take precedence.
    if(lens){
      const dx=p.x-lens.x,dz=p.z-lens.z
      const eyes=(p.y??0)+(height+1.601-hipY)*size
      const attention=(1-gait)*(1-air)*(1-(action==='bow'?pose:0))
      const azimuth=angular(Math.atan2(dx,dz)-root.rotation.y)
      const residual=portrait?0:idle.look*rest+.19*shoulders
      chin.rotation.y+=attention*(clamp(azimuth,-.68,.68)-residual-(reduce?0:.046*Math.sin(now*.00151+identity)))
      chin.rotation.x+=attention*(clamp(Math.atan2(lens.y-eyes,Math.hypot(dx,dz)),-.16,.16)
        -candid*(appearance.body===2?.03:.013)*(1-pose))
    }
    if(visitor?.phoneLift!==undefined){
      chin.rotation.x-=.275*(1-visitor.phoneLift)
      chin.rotation.y=chin.rotation.y*.35+.087
    }
    bones[3].scale.y=1-.952*wink
    bones[4].scale.y=seated?.285:1
    bones[4].rotation.x=seated?.08:-.052*walk
    const lowTie=hair==='tied'||hair==='airytie'
    const trail=reduce?0:hair==='ponytail'?1:lowTie?.63:hair==='long'?.39:.13
    bones[35].rotation.set(-trail*(walk*(.125+.16*run+.123*Math.sin(2*tau*(phase-.18)))+.19*air+.07*dance*pulse),
      0,trail*(.136*Math.sin(tau*(phase-.14))*walk+.12*dance*beatSide+.019*breath))
    if(lowTie){
      // Gravity keeps the free end of the ponytail near the vertical
      // even when the head tilts back or turns to follow the camera.
      const locks=bones[35].rotation
      locks.x-=Math.max(0,chin.rotation.x)*.79
      locks.y-=chin.rotation.y*.61
      locks.z-=chin.rotation.z*.69
    }
    contact.visible=!visitor&&!seated
    contact.material.uniforms.shade.value=.79/(1+lift*2.74)
    const footMotion={stance,distance,plant,run,pace,swingRate,dx:across,dz:along,
      turn,lead:steering*.158,lock:!reset&&!air&&moving>.02,dt:step}
    // A resting support leg keeps six degrees of flexion. Let the stance
    // set the height without loading the same pelvis once per foot.
    const clearancePose=1-smooth(duck/.025)
    const upright=rest*clearancePose
    height+=.006*upright
    let compressionY=0
    for(let i=0;i<2;i++){
      const s=i*2-1,foot=soles[i],target=ankles[i]
      const tap=steps*Math.max(0,-s*beatSide)**2
      const stepSize=launch<.14?mix(i===leadFoot?moving:0,walk,smooth(launch/.14)):walk
      let landing=1
      if(stopping<1&&!seated&&!air)landing=foot.settle(stopping)
      else foot.advance((phase+i*.5)%1,stepSize,footMotion)
      if(!portrait&&!seated&&!moving){
        // Each shoe settles on its own clock. Store the actual footprint
        // so the walking solver can push off without sliding the sole.
        const place=landing*(1-air)*(1-steps)
        if(landing<1)foot.clearance=Math.max(foot.clearance,.06*landing*(1-landing))
        foot.x+=s*idle.width*place
        foot.z+=(s===support?.3:-1)*idle.lead*place
        foot.yaw-=s*(s===support?.061:.169)*place
      }
      const toe=foot.pitch-.197*tap-heel/.19
      const roll=rollZ(toe)
      const footX=foot.x+Math.sin(foot.yaw)*roll+s*tap*(.116-.068*kick)
      const footZ=foot.z+Math.cos(foot.yaw)*roll+.045*air*s-(.069+.196*kick)*tap
      const ankle=rollY(toe)+foot.clearance+.094*tap
      track.setComponent(i,footX)
      feet.setComponent(i,footZ)
      feet.setComponent(i+2,Math.max(0,1-(ankle-ankleY)*4-foot.clearance*4)/(1+lift*3))
      // Hip roll raises the stance side. Remove the yaw here and unwind
      // the roll in the thigh rotation, leaving the shoe fixed in space.
      const x=footX-rock-shift
      target.set(x*hipCos-footZ*hipSin-s*hipX*rollCos,
        ankle+lift+.128*air-s*hipX*rollSin,x*hipSin+footZ*hipCos)
      if(!seated&&foot.clearance<.045){
        const radius=mix(calf+thigh-.002,standingReach,upright)
        const limit=target.y+Math.sqrt(Math.max(0,radius*radius-target.x**2-target.z**2))
        const padding=.009*(1-upright)
        const gap=Math.max(0,padding-Math.abs(limit-height))
        const drop=Math.max(0,height-limit)+(padding?gap*gap/(4*padding):0)
        compressionY=Math.max(compressionY,drop*(1-smooth(foot.clearance/.045)))
      }
    }
    height-=compressionY
    const travelling=!reset&&!pose&&!air&&walk>.02
    if(travelling)height=clamp(height,hips.position.y-1.27*step,hips.position.y+1.27*step)
    hips.position.set(seated?0:shift+rock,height,seated?.019-fit.forward/size:0)
    for(let i=0;i<2;i++){
      const s=i*2-1,hip=leg(i),a=arm(i),foot=soles[i]
      const {x:lateral,y,z}=ankles[i]
      const toe=foot.pitch-.197*steps*Math.max(0,-s*beatSide)**2-heel/.19
      let downY=height-y
      if(foot.clearance>0&&!seated){
        const ease=smooth(foot.clearance/.055)
        const radius=calf+thigh-.002-ease*(.005+.006*run)
        const limit=Math.sqrt(Math.max(0,radius*radius-z*z-lateral*lateral))
        const padding=.024*ease
        const gap=Math.max(0,padding-Math.abs(downY-limit))
        // Squaring a very small lift in smooth() can underflow to zero.
        // At zero width use the exact limit, keeping all three leg bones finite.
        downY=Math.min(downY,limit)-(padding?gap*gap/(4*padding):0)
      }
      if(travelling){
        // Retiming a step changes the extension limit. Rate-limit the
        // knee in angle space, using the remaining clearance before the
        // sole reaches the ground. Keep the horizontal footprint intact.
        const previous=-bones[hip+1].rotation.x
        const base=thigh*thigh+calf*calf-lateral*lateral-z*z
        const near=clamp(previous+step*17,0,2.5)
        const far=clamp(previous-step*17,.135,2.5)
        const high=Math.sqrt(Math.max(0,base+2*thigh*calf*Math.cos(far)))
        const low=Math.sqrt(Math.max(0,base+2*thigh*calf*Math.cos(near)))
        // Leave part of the lift visible on a pivot. Consuming it all
        // makes the released toe slide sideways along the pavement.
        downY=Math.min(height-y+foot.clearance*.5,clamp(downY,low,high))
      }
      const vertical=Math.hypot(downY,lateral)
      const len=clamp(Math.hypot(z,vertical),.12,calf+thigh)
      const angle=Math.atan2(-z,vertical)+Math.acos(clamp((thigh*thigh+len*len-calf*calf)/(2*thigh*len),-1,1))
      const flex=Math.acos(clamp((len*len-thigh*thigh-calf*calf)/(2*thigh*calf),-1,1))
      const thighAngle=seated?Math.acos(clamp(fit.drop/thigh,-1,1)):angle
      const shinAngle=seated?(aboard?-.145:.145)+.177*dance*Math.max(0,-s*beatSide):angle-flex
      const tilt=Math.atan2(lateral,downY)-hipRoll
      bones[hip].rotation.set(thighAngle,0,tilt,'ZXY')
      bones[hip+1].rotation.x=shinAngle-thighAngle
      if(style==='coat'){
        bones[36+i].rotation.x=seated?.08:Math.min(-.07*walk,thighAngle*.89-.084*walk)
        // Turn the back hem under the hips to the same seat contact
        // point regardless of the length of the standing coat.
        bones[36+i].scale.y=seated?.121/hemDepth:1
        bones[36+i].position.y=seated?.027:0
        // A standing thigh is thinner than the coat's full waist-to-back
        // depth. Compress the front panels over the lap independently of
        // the trousers. Both helpers follow their thighs exactly in motion.
        const front=bones[coatFront(i)]
        if(front){
          front.scale.set(1,seated?.922:1,seated?(shortCoat?.688:.733):1)
          front.rotation.x=seated?(shortCoat?-.077:-.038):0
        }
      }
      // The toe is .193 forward and .08 below the ankle. Point it down
      // just enough for contact, including a seated dancer's tapping foot.
      const pitch=seated?Math.atan2(.08,.193)-Math.asin(clamp(
        (fit.kneeY-calf*Math.cos(shinAngle)-.001/size)/Math.hypot(.08,.193),0,1)):toe-.16*air
      footPose.setFromEuler(footAngles.set(pitch,foot.yaw,0,'YXZ'))
        .premultiply(inverseHips)
      bones[hip+2].quaternion.setFromEuler(footAngles.set(shinAngle,0,tilt,'ZXY')).invert().multiply(footPose)

      const swing=s*stride,active=both||i===1?pose:0
      const arc=active*(1-active)*4
      if(seated){
        if(style==='coat')target.set(s*(.12-armSpan),-.336-.94*fit.drop+palmEase,-.291)
        else target.set(s*(.128-armSpan),-.326,-.247)
        palm(handPose,-.07*s,-.14,-1,0,-1,0)
        pole.set(s*(style==='coat'?.489:.43),-.62,.85)
      }else{
        // Counter-swing from the shoulder. A bent elbow brings the hand
        // toward the sternum on the drive and just past the hip on return.
        const driveArm=run*energy
        const arm=armAngles[i]
        // Chest pitch already rotates both arms. Keep these angles local,
        // opening the swing gradually from a jog to a full sprint.
        const liftArm=visitor?-.102+.236*swing:-.082+.062*driveArm+(.364+.164*run+.199*sprint)*swing
        const liftForearm=visitor?.253+.293*s*foreSwing:
          .32+.95*driveArm+.233*sprint*energy+(.431+.319*run+.280*sprint)*s*foreSwing
        if(sample)arm.set(liftArm,liftForearm)
        else{
          arm.x+=clamp(liftArm-arm.x,-10.8*step,10.8*step)
          arm.y+=clamp(liftForearm-arm.y,-12*step,12*step)
        }
        const humerus=arm.x,radius=arm.y
        const mid=(humerus+radius)*.5
        // Give the low wrist room beside the hem and the right-hand bag.
        // Release that width as the hand comes forward of the jacket.
        const pass=energy*(1-smooth((swing+mix(-.047,.11,run))/.66))
        const bag=i===1&&style==='jacket'&&!appearance.tailoring
        const room=pass*((build===2?.037:.012)+(appearance.frame===3?.011:0)+
          (puff?.014*(1-run):0)+(bag?.047*smooth((.06-swing)/.65):0))
        const clearance=build===2?(style==='parka'?.028:.018):0
        target.set(s*(.049+clearance+room+.006*driveArm-.075*run*Math.max(0,swing)+.146*air),
          -reach*Math.cos(humerus)-fore*Math.cos(radius)+.20*air,
          -reach*Math.sin(humerus)-fore*Math.sin(radius)-.056*air)
        if(visitor){
          // Widen the swing around the hip without extending the arm.
          // Simply adding the lateral offset can lock the elbow.
          const shorten=Math.sqrt(1-target.x**2/(target.y**2+target.z**2))
          target.y*=shorten
          target.z*=shorten
        }
        const outward=.195+(.017+.121*Math.max(0,swing)-room)*driveArm
        pole.set(s*outward,-Math.sin(mid),Math.cos(mid))
        const wrist=radius-.095+s*.114*follow
        palm(handPose,-.051*s,-Math.cos(wrist),-Math.sin(wrist),-s,0,-.18)
      }
      // Bring the elbow forward when crossing a cuff and in towards
      // the ribs for a hanging hand. Arc around the coat on release.
      let curlIdle=.023,hang=visitor?.3:0
      if(armRest&&(!wearStrap||i!==0)){
        const loaded=s===support
        if(visitor){
          // A bystander has nothing to clasp in mid-air. Let each wrist
          // settle against the outer seam with a soft, asymmetric elbow.
          // Set the arm's reach from its flexion so a padded coat only
          // changes the width, never straightens or locks the elbow.
          const bag=i===1&&style==='jacket'&&!appearance.tailoring
          const room=build===2?(style==='coat'?.043:puff?.017:.02)+(appearance.frame===3?.008:0):0
          const side=(puff?.046:style==='coat'?.047:.034)+room+(bag?.043:0)+
            (appearance.bottom===2?.008:0)+(loaded?.004:0)
          const bend=(loaded?.211:.304)+idle.width*1.68+s*.169*idle.turn
          const forward=(loaded?.031:.071)+idle.lead*.26-s*idle.turn*.152
          const drop=Math.sqrt(reach*reach+fore*fore+2*reach*fore*Math.cos(bend)-side*side-forward*forward)
          target.lerp(upper.set(s*side,-drop,-forward),armRest)
          // A wool hem swings outward as the leading knee straightens.
          // Clear it by another 15 mm midway through a start or stop.
          if(style==='coat')target.x+=s*.06*armRest*(1-armRest)
          pole.lerp(upper.set(s*(puff?.24:.16),-.074,.99),armRest)
          palm(goal,-s*(loaded?.019:.036),-1,loaded?-.087:-.151,-s,0,.13)
          hang+=.14*armRest
          curlIdle=loaded?-.048:-.013
        }else if(fitting){
          // Soft elbows and a small palm turn put the fingers alongside
          // the seam, without either forearm cutting across the coat.
          const side=puff?.047:style==='coat'?.039:.034
          const room=build===2?(puff?.008:style==='coat'?.036:.018):0
          const extra=appearance.bottom===2||appearance.frame===3&&build===2?.008:0
          target.lerp(upper.set(s*(side+room+extra+(loaded?.006:0)),loaded?-.541:-.529,
            loaded?-.065:-.134),armRest)
          hang=.48*armRest*clearancePose
          pole.lerp(upper.set(s*(puff?.19:.15),-.06,.97),armRest)
          palm(goal,-s*(loaded?.027:.086),-1,loaded?-.097:-.206,-s,0,loaded?.1:.28)
          curlIdle=loaded?.006:.072
        }else if(idle.hands==='fold'&&puff){
          target.lerp(upper.set(s*((loaded?.073:.083)-armSpan),loaded?-.38:-.411,loaded?-.315:-.257),armRest)
          target.z-=.19*armRest*(1-armRest)
          pole.lerp(upper.set(s*1.18,-.26,-.64),armRest)
          palm(goal,-s*.81,loaded?-.53:-.51,-.07,-.05*s,-.16,1)
        }else if(idle.hands==='fold'){
          target.lerp(upper.set(s*((loaded?.054:.093)-armSpan),loaded?-.406:-.455,loaded?-.289:-.219),armRest)
          target.z-=.19*armRest*(1-armRest)
          pole.lerp(upper.set(s*.322,-.54,-.915),armRest)
          if(loaded)palm(goal,-s*.96,-.49,-.135,-.04*s,-.08,1)
          else palm(goal,-s*.296,-1,-.08,-.37*s,-.056,1)
          curlIdle=loaded?.23:.135
        }else if((style==='coat'&&bendAtHip&&build===1)||(scarf&&loaded)){
          // Rest behind the waist, taking the elbow past the side seam.
          target.lerp(upper.set(s*(.103-armSpan),-.437,.225),armRest)
          target.x+=s*.42*armRest*(1-armRest)
          pole.lerp(upper.set(s*.425,-.46,.804),armRest)
          palm(goal,-s*.36,-1,.089,-s,0,-.36)
        }else if(scarf){
          // Turn the free palm towards the edge of the scarf.
          target.lerp(upper.set(s*(.104-armSpan),-.186,-.247),armRest)
          target.z-=.175*armRest*(1-armRest)
          pole.lerp(upper.set(s*.195,-.95,-.306),armRest)
          palm(goal,-s*.69,.71,-.27,-.26*s,-.29,.93)
          curlIdle=.54
        }else if(loaded&&idle.hands==='loose'&&style==='coat'&&build!==1){
          target.lerp(upper.set(s*(.096-armSpan),-.173,-.21),armRest)
          target.z-=.16*armRest*(1-armRest)
          pole.lerp(upper.set(s*.134,-.98,-.14),armRest)
          palm(goal,-s*.62,.77,-.222,-.244*s,-.07,1)
          curlIdle=.69
        }else if(loaded&&bendAtHip){
          const hem=style==='jacket'&&build===2
          target.lerp(upper.set(s*(puff?.058:hem?.139-armSpan:.002),hem?-.406:-.437,puff?-.177:hem?-.161:-.167),armRest)
          target.z-=.115*armRest*(1-armRest)
          pole.lerp(upper.set(s*(puff?.428:.193),-.54,.229),armRest)
          if(hem){
            palm(goal,-s*.47,-1,-.43,-s*.39,-.32,.84)
            curlIdle=.349
          }else palm(goal,-s*.173,-1,-.428,-s*.75,-.36,.54)
        }else{
          const cargo=appearance.bottom===2
          const bulky=puff||wearStrap&&appearance.frame===3
          const straight=build===1&&(loaded||wearStrap)&&style==='jacket'&&!bulky
          const out=(bulky?.092:style==='coat'?.075:straight?.043:.063)+(cargo?.015:0)
          const loose=!bendAtHip&&idle.hands!=='fold'?clearancePose:0
          const drop=mix(straight?.525:.521,straight?.541:.529,loose)
          target.lerp(upper.set(s*out,-drop,straight?-.038:-.122),armRest)
          hang=(straight?.12:.48)*armRest*loose
          pole.lerp(upper.set(s*(bulky?.61:straight?.374:.269),-.11,.96),armRest)
          palm(goal,-s*.063,-1,-.18,-s,0,.12)
        }
        handPose.slerp(goal,armRest)
      }
      // Let one hand rest on the sling, or brush a coat pocket. These
      // are chest-local wrist goals, shared by the live and still pose.
      const sling=candid&&style==='jacket'&&!appearance.tailoring&&i===0
      const hold=i===0?grip.value:0
      if(hold){
        // Slide the resting hand down the strap and tuck the elbow in.
        // Clear the chest on release before lifting into a gesture.
        target.lerp(upper.set(armSpan-.070+.016*armRest,-.217-.023*armRest,-.191-strapDepth+.002*armRest),hold)
        target.z-=.16*hold*(1-hold)
        const closeGrip=portrait&&framing!=='harbour'
        const elbow=appearance.frame===3?-.14:.078
        pole.lerp(upper.set(closeGrip?-.42:-.79+.37*armRest,-.98,closeGrip?.04:-.308+elbow*armRest),hold)
        palm(goal,.74,.526,-.37,.22,.372,.89)
        handPose.slerp(goal,hold)
      }else if(candid&&sling){
        const f=candid*(1-pose)
        target.lerp(upper.set(armSpan-.084,-.223,-.189),f)
        pole.lerp(upper.set(-.74,-.86,.17),f)
        palm(goal,.704,.709,.069,-.349,.29,.907)
        handPose.slerp(goal,f)
      }else if(candid){
        const bent=i===(poseLean>0?1:0),f=candid*(1-pose)
        if(bent&&style==='coat'){
          // Bring the cuff towards the belt and the elbow forward.
          target.lerp(upper.set(s*(.092-armSpan),-.48,-.204),f)
          pole.lerp(upper.set(s*.1,-.95,-.24),f)
          palm(goal,-s*.64,-.97,-.14,-s*.65,-.1,.65)
        }else{
          target.lerp(upper.set(s*(bent?-.029:.043),bent?-.493:-.54,bent?-.156:-.103),f)
          pole.lerp(upper.set(s*.32,-.14,.91),f)
          palm(goal,-s*(bent?.56:.064),-1,bent?.19:-.178,-s,0,.37)
        }
        handPose.slerp(goal,f)
      }
      if(wide&&!active&&!hold){
        // Keep the free elbow clear of the side seam as the hand brushes
        // the lapel, rests on a hip or hangs by the pocket.
        if(idle.hands==='fold'){
          target.lerp(upper.set(armSpan-.095,-.156,puff?-.245:-.202),wide)
          pole.lerp(upper.set(-.36,-.98,-.22),wide)
          palm(goal,.82,.54,-.234,.05,.14,1)
        }else{
          const hip=idle.hands==='loose'
          target.lerp(upper.set(armSpan-(hip?.224:.2),hip?-.373:-.459,puff?-.19:-.148),wide)
          pole.lerp(upper.set(hip?-.85:-.72,-.23,hip?.34:.27),wide)
          palm(goal,hip?.84:.37,-1,hip?-.201:-.15,.33,-.12,1)
        }
        handPose.slerp(goal,wide)
      }
      if(active>0){
        let x=0,y=0,z=0,bend=.92
        if(action==='heart'){
          // Turn the palms down. The index and middle fingertips meet
          // in the notch, forward of the head even under a winter hat.
          x=.14145-armSpan;y=.495;z=-.129;bend=1.81
          palm(goal,-s,-.132,-.032,0,-1,-.06)
        }else if(action==='cheer'){
          x=(seated?.124:.15)+.037*(1-pump)
          y=.421+.092*pump+.022*s*(reduce?0:beatSide)
          z=-.117;bend=1.61
          palm(goal,.109*s,1,-.167,-s,.03,-.41)
        }else if(action==='bow'){
          x=.126-armSpan;y=seated?-.219:-.44;z=seated?-.184:-.27
          bend=.41
          if(seated)palm(goal,-.17*s,.41,-1,0,-1,-.41)
          else palm(goal,-.052*s,-.79,-.64,-.75*s,-.48,.62)
        }else if(action==='dance'){
          const beatArm=s*beatSide*(reduce?.35:1),sway=reduce?0:Math.cos(beat)
          x=.074+.098*beatArm+.039*s*sway
          y=-.092+.226*beatArm+.123*(reduce?0:Math.sin(beat*.5))+(seated?.044:0)
          z=-.326+.056*beatArm
          bend=1.15
          palm(goal,s*(.12+.29*beatArm),.51+beatArm,-.67,-s,0,-.17)
        }else if(action==='peace'){
          const high=idle.turn>0?wide:0
          x=.158+.011*high-armSpan;y=.083+.086*high-.026*wide;z=-.216
          bend-=.45*wide
          palm(goal,.061-.194*high,1,.146,.288,.08,-1)
        }else if(action==='point'){
          x=.048;y=.021;z=-.546
          palm(goal,.094,.12,-1,-.26,-1,-.06)
        }else if(action==='clap'){
          const gap=(.5+.5*Math.cos(time*(reduce?.0065:.0148)))**.74
          x=.021+.144*gap-armSpan;y=-.136+.018*gap;z=-.373+.054*gap
          bend=1.23
          palm(goal,.012*s,.627,-1,-s,0,0)
        }else{
          const sweep=Math.sin(time*.016)*swingRate
          x=.176+.049*sweep-wide*(.16+.026*sweep);y=.181-.046*wide;z=-.127-.109*wide
          bend-=.69*wide
          palm(goal,.45*sweep+.069,1,-.14,0,0,-1)
        }
        const outward=action==='heart'?.144:action==='cheer'?.225:action==='bow'?.008:.042
        const forward=action==='heart'?.084:action==='bow'?.027:.145
        target.set(mix(target.x,x*s,active)+s*outward*arc,mix(target.y,y,active),
          mix(target.z,z,active)-forward*arc)
        pole.set(mix(pole.x,s*bend,active),mix(pole.y,-.9,active),mix(pole.z,.28,active))
        if(!liftHand)handPose.slerp(goal,active)
        else if(active>=.5)handPose.copy(goal)
      }
      const phone=i===0?visitor?.phoneLift:undefined
      if(phone!==undefined){
        // The left hand reads the phone at chest height, then raises it
        // to eye level. The palm and lens stay upright through the lift.
        target.set(armSpan-.106,-.241+.329*phone,-.327-.081*phone)
        pole.set(-.54,-1,.12)
        palm(handPose,.06,1,-.25*(1-phone),0,0,1)
      }
      // A palm-down resting hand used to wind the sleeve head through
      // more than a quarter-turn. Share the roll with the forearm instead.
      const relaxed=seated&&style==='coat'?.69*(1-active):puff?0:armRest
      reachTo(a,s,active,relaxed,liftHand,phone===undefined?hang*(1-active)*(1-hold):0)
      for(let finger=0;finger<4;finger++){
        const base=a+3+2*finger
        const digit=digits?.[finger]
        const closed=action==='cheer'||(action==='point'&&finger>0)
        const spread=digit?.[2]??(!action?(1.5-finger)*.119:0)
        const relaxed=phone!==undefined?.07+.027*finger:(seated?.075:.165)+armRest*curlIdle+(active?0:wide)*.104+finger*.052+run*walk*.82+loose*.076+s*.047*follow+(sling?(.283+.089*finger)*candid*(1-pose):0)
        const curl=digit?.[0]??(closed?1.33:action==='dance'?.69:.013)
        const bend=mix(relaxed,curl,active),fan=s*mix((1.5-finger)*.026,spread,active)
        const tip=mix(relaxed+(phone!==undefined?.065:sling?.667:.124+s*.039*follow),digit?.[1]??(closed?1.51:curl+.047),active)
        const [knuckle,end,across]=slingFingers[finger]
        bones[base].rotation.set(mix(bend,knuckle,hold),0,mix(fan,across,hold))
        bones[base+1].rotation.x=mix(tip,end,hold)
      }
      const restThumb=.059+(sling?.195:0)
      const cross=action==='heart'?restThumb+.182:action==='peace'?1:action==='point'||action==='cheer'?1.067:.1
      const flexThumb=action==='peace'?.677:action==='heart'?-.098:0
      const tuck=armRest*(.116+.48*curlIdle)*(1-hold)
      bones[a+11].rotation.set(.439*hold+active*flexThumb+.62*tuck,-.036*hold,mix(s*(restThumb-active*cross-tuck),.069,hold))
    }
  }
  function dispose(){
    if(disposed)return
    disposed=true
    root.removeFromParent()
    rig.dispose()
    release(current)
    if(spare)release(spare)
    spare=undefined
    contact.geometry.dispose()
    contact.material.dispose()
    root.clear()
  }
  return {root,animate,dispose,setDetail,trimDetail}
}
