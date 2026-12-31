import {glazedSpan,glassRailing} from './bridgeGlass.ts'
import { pumpProxy } from './pumpHouse.ts'
import {artMode,addArtWalk} from './artFinish.ts'
import {cultureMode} from './cultureFinish.ts'
import {addCultureWalk} from './cultureWalk.ts'
import { anchorProxyIds } from './anchorSite.ts'
import {openLiftLanding,isEntrance,entranceProxyIds} from './entranceSite.ts'
import {fitSalisburyMesh} from './salisburyMesh.ts'
import {addHarbourKiosk} from './harbourKiosk.ts'
import type { Atlas } from './atlas.ts'
import {kerbMode} from './kerbFinish.ts'
import {gardenWallMode} from './pierGardenWalls.ts'
import { heritageMode } from './heritageFinish.ts'
import { towerTrim, glassApron, kioskSill, courtTrim, fireSill, annexSill } from './heritageTrim.ts'
import { ifcBase } from './ifcBase.ts'
import { fitManKwongFeet } from './manKwongFeet.ts'
import { fitEastPlinths } from './eastPlinths.ts'
import { fitQuayStone } from './quayStones.ts'
import { fitWestFeet } from './westFeet.ts'
import { fitModyFootings } from './modyFootings.ts'
import {fitWestRail} from './westWalk.ts'
import {fitClock} from './clockSite.ts'
import { openAvenueShell } from './avenueMesh.ts'
import {openWestPassage} from './westPassage.ts'
import { openTerminalShell } from './terminalShell'
import { openEastRampShell } from './eastPaving.ts'
import { sceneFile } from './cache.ts'
import { showUniforms } from './christmasProjection'
import { planetarium } from './winterProjection'
import {assetURL,bay} from './coverage.ts'
import {graphics} from './quality'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {surveyVertex,surveyFragment} from './streetShader'
import {regentMode,regentSigns} from './regent'
import {pierMode} from './pierFinish'
import {symphonyUniforms} from './symphony'
import { wheelId } from './wheel'
import { openPierDetail } from './pierMesh'
import type { Light } from './weather'

type Entry = [key:string,kind:number,bounds:number[],bytes:number,triangles:number,reserved:number,hide:number[],images?:number]
type Model = {root:T.Group; release:()=>void}
type Item = {entry:Entry;d:number;score:number;weight:number;retry:number;abort?:AbortController;model?:Model}
const clockId='B355151718701063A0',ferryId='B354191720501063A0',ccId='B356061722201063A0'

function finishMode(key:string,kind:number){
  return heritageMode(key)||kerbMode(key)||gardenWallMode(key)||artMode(key)||cultureMode(key)||pierMode(key)||regentMode(key)||(
    key.endsWith(planetarium.id)?6:key.endsWith('B344541627001063A0')?5:
    key.endsWith(clockId)?1:key.endsWith(ccId)?3:kind===0?0:4)
}
function component(entry:Entry){
  const key=entry[0].split('/').pop()!
  if(key==='B354261731201063A0'||key==='B354441736701063A0')return 5035
  if(key==='B355121744602063A0'||key==='B355371745201063A0')return 4768
  // Keep the kit and the floor-light pattern tied to the parcel, even
  // across the single-shell and detailed geometry.
  return entry[6][0]??Number(key.slice(1,6))
}

async function load(entry:Entry,light:Light,signal:AbortSignal,atlas:Atlas):Promise<Model>{
  const [key,kind,bounds]=entry
  const response=await sceneFile('/city/detail/'+key+'.bin',{signal})
  if(!response.ok)throw Error('Unavailable survey mesh')
  const buf=await response.arrayBuffer()
  const end=4+new DataView(buf).getUint32(0,true)
  if(end!==buf.byteLength)throw Error('Unexpected payload after survey geometry')
  const bytes=await new Response(new Blob([buf.slice(4)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const view=new DataView(bytes)
  if(view.getUint32(0)!==0x56484d31||view.getUint16(6,true))throw Error('Expected geometry-only VHM1')
  const count=view.getUint16(4,true)
  const frame=new Float32Array(bytes,8,6)
  const root=new T.Group()
  root.name=key
  let stopWalk:(()=>void)|undefined
  const release=()=>{
    stopWalk?.()
    root.removeFromParent()
    for(const m of root.children)if(m instanceof T.Mesh){
      if(m instanceof T.InstancedMesh)m.dispose()
      m.geometry.dispose();m.material.dispose()
    }
  }
  const mode=finishMode(key,kind)
  const parts:T.BufferGeometry[][]=[[],[]]
  let cursor=32
  try{
    // The measured kiosk was captured with the gate closed. Use the
    // articulated model for both states and retain the same parcel mask.
    if(mode===10){
      stopWalk=addHarbourKiosk(root,light)
      return {root,release}
    }
    for(let i=0;i<count;i++){
      const n=view.getUint32(cursor,true),ic=view.getUint32(cursor+4,true)
      const tex=view.getInt16(cursor+8,true),alpha=view.getUint8(cursor+10),large=view.getUint8(cursor+11)
      cursor+=12
      const posQ=new Uint16Array(bytes,cursor,n*3)
      const p=new Float32Array(n*3)
      for(let j=0;j<p.length;j++){const a=j%3;p[j]=frame[a]+frame[a+3]*(posQ[j]/65535)}
      if(mode===1)fitClock(p)
      fitWestRail(key,tex,p)
      fitQuayStone(key,p,atlas)
      fitWestFeet(key,p,atlas)
      fitModyFootings(key,p,atlas)
      cursor+=n*6
      // UVs are used only while clipping the original terminal shell.
      let uv:Float32Array
      if(large){
        uv=new Float32Array(bytes.slice(cursor,cursor+n*8))
        cursor+=n*8
      }else{
        const st=new Uint16Array(bytes,cursor,n*2)
        uv=new Float32Array(n*2)
        for(let j=0;j<uv.length;j++)uv[j]=st[j]/21845-1
        cursor+=n*4
      }
      const ix=n>=65536?new Uint32Array(bytes.slice(cursor,cursor+ic*4)):new Uint16Array(bytes,cursor,ic)
      cursor=(cursor+ix.byteLength+3)&~3
      if(key.endsWith(wheelId)&&i!==0&&i!==2)continue
      fitEastPlinths(key,p,atlas,ix)
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.BufferAttribute(p,3))
      g.setAttribute('uv',new T.BufferAttribute(uv,2))
      g.setIndex(new T.BufferAttribute(mode===2?openPierDetail(tex,p,ix):ix,1))
      fitSalisburyMesh(key,g)
      openLiftLanding(key,g)
      openAvenueShell(g,key)
      openEastRampShell(g,key)
      openTerminalShell(g,key)
      g.deleteAttribute('uv')
      fitManKwongFeet(key,g,atlas)
      openWestPassage(key,g)
      if(g.index?.count)parts[alpha?1:0].push(g)
    }
    if(cursor!==bytes.byteLength)throw Error('Invalid survey group boundaries')
    for(const [screen,group] of parts.entries()){
      if(!group.length)continue
      // One draw per surface class, plus an instanced handrail for glass spans.
      const g=group.length===1?group[0]:mergeGeometries(group,false)
      if(!g)throw Error('Incompatible survey geometry')
      if(!screen)ifcBase(key,g)
      if(!screen&&mode===51)towerTrim(g)
      if(!screen&&mode===52){
        glassApron(g)
        if(key.endsWith('B355381731702063A0'))kioskSill(g)
      }
      if(!screen&&mode===53)courtTrim(g)
      if(!screen&&mode===54)fireSill(g)
      if(!screen&&mode===55)annexSill(g)
      g.computeBoundingSphere();g.computeBoundingBox()
      const rail=screen&&glazedSpan(key)?glassRailing(g,light):undefined
      if(rail)root.add(rail.frame)
      const material=rail?.glass??new T.ShaderMaterial({
        uniforms:{...light,...showUniforms(light),...symphonyUniforms(light),
          ...(mode>=7&&mode<=13?{regentSigns:{value:regentSigns()}}:{}),
          faceOrigin:{value:new T.Vector2((bounds[0]+bounds[3])*.5,(bounds[2]+bounds[5])*.5)},
          screening:{value:screen},baseY:{value:bounds[1]},roofY:{value:bounds[4]},
          mode:{value:mode},building:{value:component(entry)}},
        vertexShader:surveyVertex,fragmentShader:surveyFragment(mode),side:T.DoubleSide
      })
      const mesh=new T.Mesh(g,material)
      mesh.layers.enable(1)
      mesh.layers.enable(3)
      if(kind<2&&!screen)mesh.layers.enable(2)
      root.add(mesh)
    }
    if(mode===3)stopWalk=addCultureWalk(root,key,light)
    if(mode===36||mode===37)stopWalk=addArtWalk(root,key,light)
    return {root,release}
  }catch(e){release();throw e}
}

export function details(scene:T.Scene,light:Light,game:HTMLElement,atlas:Atlas){
  const mask=new Float32Array(256*128*4)
  // The survey's solid escalator proxy intersects the walkable east stair.
  // Its coarse tower and fine mesh are both superseded by the same flight.
  mask.set([-100,1100,0,0],4532*4)
  for(const id of [...entranceProxyIds,...anchorProxyIds,pumpProxy])mask.set([-100,1100,0,0],id*4)
  const spans=new Map<number,Set<Item>>()
  const replaced=new T.DataTexture(mask,256,128,T.RGBAFormat,T.FloatType)
  replaced.needsUpdate=true
  const params=new URLSearchParams(location.search)
  // All 142 waterfront meshes together fit in the old budget for a
  // single neighbourhood. Keeping them resident removes view-dependent
  // substitutions on ferries and during aerial zooms.
  const maxCount=bay?Infinity:graphics.items,maxBytes=graphics.base*1048576,maxTris=bay?Infinity:620000
  let models:Item[]=[], ready=false, disabled=false
  let changed=false,realClock=false,realWheel=false,next=0
  const last=new T.Vector3(10000,0,0)
  let desired=new Set<Item>(),pending=0
  game.dataset.detail=disabled?'base':'loading'
  let onWarm:(()=>void)|undefined
  const index=disabled?Promise.resolve():sceneFile(assetURL('layers')).then(r=>{
    if(!r.ok||!r.body)throw Error('Missing detail index')
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
  }).then((list:Entry[])=>{
    models=list.filter(([key,k])=>!isEntrance(key)&&!key.endsWith('B356431712901063A0')&&(k<2||params.get('extra')?.includes(String(k)))).map(entry=>{
      if(entry[5]||entry[7])throw Error("Photographic survey index")
      return {entry,d:1e6,score:1e6,weight:entry[3],retry:0}
    })
    ready=true
  }).catch(()=>{disabled=true;game.dataset.detail='base'})
  function switchAsset(m:Item,show:boolean){
    if(m.entry[0].endsWith(clockId))realClock=show
    if(m.entry[0].endsWith(wheelId))realWheel=show
    for(const id of m.entry[6]){
      const live=spans.get(id)??new Set<Item>()
      if(show)live.add(m);else live.delete(m)
      if(live.size)spans.set(id,live);else spans.delete(id)
      // In some surveys a single solid includes both the podium and
      // several towers. Only suppress floors covered by loaded meshes.
      const ranges=[...live].map(({entry:[key,kind,b]})=>
        kind===1||id>16000||key.endsWith(ferryId)||key.endsWith(clockId)||key.endsWith(ccId)?
        [-100,1100]:[b[1]-.57,b[4]+.43]).sort((a,b)=>a[0]-b[0])
      const united:number[][]=[]
      for(const range of ranges){
        const last=united.at(-1)
        if(last&&range[0]<=last[1]+1.49)last[1]=Math.max(last[1],range[1])
        else united.push(range)
      }
      const [first=[0,0],second=[0,0]]=united
      mask.set([first[0],first[1],second[0],second[1]],4*id)
    }
    changed=replaced.needsUpdate=true
  }
  function updateStatus(){
    const loaded=[...desired].filter(it=>it.model).length
    game.dataset.models=String(loaded)
    game.dataset.detail=pending||[...desired].some(it=>!it.model&&it.retry<=performance.now())?'loading':
      !desired.size?'base':loaded===desired.size?'ready':'partial'
  }
  function stream(){
    for(const m of desired){
      if(pending>=(bay?8:3))break
      if(m.model||m.abort||m.retry>performance.now())continue
      const a=m.abort=new AbortController()
      pending++
      load(m.entry,light,a.signal,atlas).then(model=>{
        if(!desired.has(m)||a.signal.aborted){model.release();return}
        m.model=model
        scene.add(model.root)
        switchAsset(m,true)
      }).catch(()=>{
        if(!a.signal.aborted)m.retry=performance.now()+45000
      }).finally(()=>{m.abort=undefined;pending--;stream()})
    }
    updateStatus()
    if(!pending&&onWarm){onWarm();onWarm=undefined}
  }
  async function warm(p:{x:number;y:number;z:number}){
    await index
    if(!ready||disabled)throw Error("Unable to prepare waterfront geometry")
    // Complete every requested shell before removing the loading screen.
    last.set(p.x,p.y,p.z)
    await new Promise<void>(resolve=>{onWarm=resolve;locate(last)})
    if([...desired].some(item=>!item.model))throw Error("Incomplete first view")
  }
  function locate(p:T.Vector3){
    const shortlist:Item[]=[]
    for(const m of models){
      const [key,,b]=m.entry
      const dx=Math.max(0,b[0]-p.x,p.x-b[3]),dz=Math.max(0,b[2]-p.z,p.z-b[5])
      const dy=Math.max(0,b[1]-p.y,p.y-b[4])
      if(!bay&&(dx>260||dz>260||dy>260))continue
      const hero=key.endsWith(clockId)||key.endsWith(ferryId)||key.endsWith('B344541627001063A0')||key.endsWith(ccId)
      m.d=Math.sqrt(dx*dx+dz*dz+dy*dy)
      if(!bay&&m.d>(hero?Math.min(229,graphics.near+78):graphics.near)+(m.model?17:0))continue
      m.score=m.d-(hero?45:0)-(m.model||m.abort?8:0)-Math.min(12,(b[4]-b[1])*.19)
      shortlist.push(m)
    }
    if(bay&&desired.size===models.length){
      if(game.dataset.detail==='partial')stream()
      return
    }
    shortlist.sort((a,b)=>a.score-b.score)
    const wanted=new Set<Item>()
    let used=0,tris=0
    for(const m of shortlist){
      if(wanted.size>=maxCount)break
      if(!bay&&wanted.size>0&&(used+m.weight>maxBytes||tris+m.entry[4]>maxTris))continue
      wanted.add(m)
      used+=m.weight;tris+=m.entry[4]
    }
    for(const m of desired)if(!wanted.has(m)){
      if(m.abort)m.abort.abort()
      if(m.model){m.model.release();m.model=undefined;switchAsset(m,false)}
    }
    game.dataset.modelMiB=String(Math.round(used/1048576))
    desired=wanted
    stream()
  }
  function update(p:T.Vector3,t:number){
    if(!ready||disabled)return false
    if(t>=next||last.distanceToSquared(p)>55*55){
      next=t+260
      if(last.distanceToSquared(p)>4*4){
        last.copy(p);locate(p)
      }else if(game.dataset.detail==='partial')stream()
    }
    const dirty=changed
    changed=false
    return dirty
  }
  const cameraRay=new T.Raycaster(),dir=new T.Vector3()
  const oldOrigin=new T.Vector3(),oldEnd=new T.Vector3()
  let previous=Infinity,expires=0
  function obstruction(eye:T.Vector3,cam:T.Vector3){
    if(eye.distanceToSquared(oldOrigin)<.022&&cam.distanceToSquared(oldEnd)<.026&&performance.now()<expires)return previous
    oldOrigin.copy(eye);oldEnd.copy(cam)
    expires=performance.now()+180
    cameraRay.far=dir.subVectors(cam,eye).length()+.2
    cameraRay.near=.085;cameraRay.set(eye,dir.normalize())
    previous=Infinity
    for(const m of desired){
      if(!m.model||m.d>13)continue
      const hit=cameraRay.intersectObject(m.model.root,true)[0]
      if(hit&&hit.distance<previous)cameraRay.far=previous=hit.distance
    }
    return previous
  }
  return {replaced,update,warm,obstruction,get pending(){return !!pending},get realClock(){return realClock},get realWheel(){return realWheel}}
}
