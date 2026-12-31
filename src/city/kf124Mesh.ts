import * as T from 'three'
import {box,metal,type Kit,type Surface,type V} from '../model.ts'
import {spanGuards,stationPlates} from './stationTurn.ts'
import {spanEdges,liftSill} from './kf124.ts'
import type {P} from './atlas.ts'

const glass=new T.MeshStandardMaterial({color:0x92bcbe,roughness:.18,metalness:.13,
  transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide})
const deck=new T.BufferGeometry(),points:number[]=[],faces:number[]=[]
// The deck is a taper, not a fixed-width box: 10.7 m at the seaward
// end, 5.4 m at the stair end. Keep a lip under the leaning rail feet.
for(const [s,left,right,h] of spanEdges){
  const i=points.length/3
  for(const t of [left-.13,right+.13]){
    const p=stationPlates[0].axis.at(s,t)
    points.push(p.x,h-.011,p.z,p.x,h-.22,p.z)
  }
  if(i)faces.push(i-4,i-2,i,i,i-2,i+2,i-1,i-3,i+1,i-1,i+1,i+3,
    i-4,i,i+1,i-4,i+1,i-3,i-2,i-1,i+3,i-2,i+3,i+2)
}
deck.setAttribute('position',new T.Float32BufferAttribute(points,3))
deck.setIndex(faces)
deck.name='KF124 bridge deck'
deck.computeVertexNormals()

// Reuse the same sloped frames for the low stone wall and the guard.
// Positive transverse offset points to the left of a -> b in map view.
function frame(k:Kit,a:P,b:P){
  const x=b.x-a.x,z=b.z-a.z,y=b.y-a.y,h=Math.hypot(x,z),l=Math.hypot(h,y)
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(y,h),Math.atan2(x,z),0,'YXZ'))
  const pos=(t:number,d:number,r:number):V=>[a.x+t*x-z*d/h,a.y+t*y+r,a.z+t*z+x*d/h]
  function strip(mat:Surface,d:number,r:number,w:number,height:number,len=l+.013,t=.5,lit=false){
    k.form(box,mat,pos(t,d,r),[w,height,len],rotation,0xffffff,lit)
  }
  return {strip,pos,l}
}
export function openSpanMesh(k:Kit,stone:T.Material){
  k.form(deck,stone,[0,0,0])
  for(const [j,chain] of spanGuards.entries())for(let i=1;i<chain.length;i++){
    const a=chain[i-1],b=chain[i],{pos,strip,l}=frame(k,a,b),side=j===0?-1:1
    strip(0x63706c,0,.051,.16,.144)
    strip(0x233233,-side*.174,.001,.18,.018)
    for(const d of [.097,.154,.235])strip(0x909594,-side*d,.012,.016,.02)
    strip(metal,side*.025,1.127,.093,.071)
    strip(glass,0,.591,.023,1.013,l-.014)
    const n=Math.ceil(l/2.11)
    for(let r=0;r<=n;r++){
      if(i>1&&!r)continue
      k.line(0x646864,pos(r/n,side*.048,.087),pos(r/n,side*.048,1.122),.032)
      k.line(0xa9a599,pos(r/n,side*.138,.077),pos(r/n,side*.06,1.1),.024)
    }
  }
  // Raised tactile strip just short of the closed lift. Six millimetres
  // above the tile face, below the 14 mm allowance for walking.
  const axis=stationPlates[1].axis,p=axis.at(.17,5.637)
  k.block(0x545b60,p.x,liftSill-.009,p.z,1.47,.009,.438,[0,axis.yaw,0])
  for(let i=-10;i<=10;i++)for(let j=-2;j<=2;j++){
    const q=axis.at(.17+i*.068,5.637+j*.074)
    k.line(0x999f9d,[q.x,liftSill-.004,q.z],[q.x,liftSill+.002,q.z],.014)
  }
}

export function podiumWall(k:Kit,a:P,b:P,side:number){
  const {pos,strip,l}=frame(k,a,b)
  if(l<.015)return
  const n=Math.ceil(l/1.08)
  strip(0xa5a39d,side*.062,.407,.092,1.201,l+.065)
  strip(0x5e5e5b,side*.049,1.014,.115,.075,l+.085)
  strip(0x777369,side*.062,.037,.099,.091)
  for(const h of [.35,.666,.962])strip(0x777773,side*.014,h,.005,.009)
  for(let j=0;j<n;j++){
    const f=(j+.5)/n
    strip(0x72736f,side*.014,.523,.005,.934,.009,f)
    strip(0x979791,side*.049,1.051,.113,.005,.009,f)
    k.line(0x686863,pos(f,-side*.05,.828),pos(f,-side*.019,.867),.017)
    if(j%3===1){
      strip(0x515351,-side*.067,.218,.023,.103,.283,f)
      strip(0xe8dfc1,-side*.004,.211,.007,.041,.243,f,true)
    }
  }
  k.line(metal,pos(0,-side*.019,.879),pos(1,-side*.019,.879),.025)
}
