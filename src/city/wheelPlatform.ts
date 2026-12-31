import * as T from 'three'
import { Kit, joint, make, plain } from '../model'
import { wheelDeck, wheelAxle, type wheelTime } from './wheelTrip.ts'

function entrance(k:Kit){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=196
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#af1232';ctx.fillRect(0,0,1024,196)
  ctx.strokeStyle=ctx.fillStyle='#fff8e7'
  ctx.lineWidth=3;ctx.strokeRect(9,9,1006,178)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='700 82px "PingFang HK","Noto Sans TC",sans-serif'
  ctx.fillText('香港摩天輪　入口',512,71,806)
  ctx.font='bold 38px Arial,sans-serif'
  ctx.fillText('OBSERVATION WHEEL    •    BOARDING',512,147,815)
  ctx.lineWidth=12
  for(const x of [72,952]){
    ctx.beginPath();ctx.moveTo(x-32,97);ctx.lineTo(x,62);ctx.lineTo(x+32,97)
    ctx.moveTo(x,62);ctx.lineTo(x,137);ctx.stroke()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  k.block(0x462632,0,3.396,5.044,4.32,.864,.211)
  make(k.root,new T.PlaneGeometry(4.245,.812),new T.MeshBasicMaterial({map:tex}),0,3.396,5.154)
  k.lit(0xffe6ab,0,2.955,5.08,4.14,.037,.088)
  for(const x of [-1.78,1.78])k.glow(x,2.92,5.11,0xffc582,1.5,.46)
}

export function wheelPlatform(centre:T.Group){
  const deck=joint(centre,0,wheelDeck-wheelAxle,0),k=new Kit(deck)
  const bottom=4.42-wheelDeck,ground=4.6-wheelDeck
  const dark=0x364550,steel=0xbbc4c8
  // The car has a solid underpan. Recess the track between both platforms
  // and bridge the final small gap to its threshold at the centre.
  const track=-.38
  k.block(dark,0,(bottom+track)/2,0,28,track-bottom,10.2)
  for(const sign of [-1,1]){
    k.block(0x63707b,0,track/2,sign*3.19,28,-track,3.82)
    k.block(steel,0,-.074,sign*1.276,28,.148,.04)
    k.lit(0xffc95e,0,.005,sign*1.373,27.92,.009,.063)
  }
  k.block(steel,0,.003,1.237,1.053,.031,.125)
  const steps=10,run=(7.78-5.1)/steps,rise=-ground/(steps+1)
  for(let i=0;i<steps;i++){
    const h=-(i+1)*rise,z=5.1+(i+.5)*run
    k.block(i%2?0x687582:0x9da9ad,0,(h+bottom)/2,z,15.49,h-bottom,run+.002)
    k.lit(0xffdc87,0,h-.045,z+run/2+.009,15.48,.02,.022)
  }
  // The ticket queue uses the four-metre centre lane. Leave both side
  // flights roped off at the bottom so their barriers remain legible.
  for(const side of [-1,1]){
    const x=side*2
    for(const u of [2,3.85,5.7,7.55]){
      k.line(dark,[side*u,ground,7.749],[side*u,ground+1,7.749],.046)
      k.line(steel,[side*u,ground+.914,7.749],[side*u,ground+1,7.749],.062)
    }
    k.block(0xa71e38,side*4.775,ground+.821,7.748,5.55,.085,.04)
    k.block(0xb01c36,x,1.521,5.044,.133,3.05,.13)
    k.lit(0xffdc9b,x,1.91,5.117,.062,1.94,.023)
    for(const z of [1.725,3.38])k.line(dark,[x,0,z],[x,1,z],.041)
    for(const t of [.33,.666]){
      const y=ground*t,z=5.1+2.68*t
      k.line(dark,[x,y-.146,z],[x,y+1,z],.042)
    }
    for(const y of [.45,.96]){
      k.line(steel,[x,y,1.72],[x,y,5.1],.04)
      k.line(steel,[x,y,5.1],[x,ground+y,7.75],.04)
    }
    for(const z of [1.72,-1.72]){
      for(let i=0;i<=7;i++){
        const u=.665+i*1.891
        k.block(dark,side*u,.513,z,.068,1.026,.069)
      }
      for(const y of [.35,.65,1])k.block(steel,side*7.282,y,z,13.245,.044,.049)
    }
    // Inlaid arrows stay flush with the deck and point through the gate.
    for(const z of [3.282,4.094]){
      k.lit(0xf3dcad,side*.165,.006,z,.448,.009,.079,[0,-side*.593,0])
    }
  }
  k.lit(0xffc555,0,.006,1.959,3.963,.011,.067)
  entrance(k)
  const signals=plain(0xee3542)
  const leaves=[-1,1].map(sign=>{
    const leaf=joint(deck,sign*.3145,0,1.72)
    const b=new Kit(leaf)
    b.block(0xa91a32,0,.914,0,.63,.103,.055)
    b.block(steel,0,.534,0,.63,.034,.053)
    b.block(dark,-sign*.299,.722,0,.034,.441,.055)
    b.end()
    k.block(dark,sign*.67,.58,1.72,.128,1.16,.137)
    k.block(signals,sign*.67,1.137,1.72,.127,.092,.166)
    return leaf
  })
  k.end()
  return ({door,open}:ReturnType<typeof wheelTime>)=>{
    signals.color.setHex(open?0x34ef9d:0xff452f)
    leaves[1].position.x=.3145+.648*door
    leaves[0].position.x=-leaves[1].position.x
  }
}
