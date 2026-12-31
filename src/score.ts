import { clamp, random } from './world.ts'
import { stations } from './sites.ts'

// The renderer uses seconds. Room messages carry the same duration in ms.
export function showSeconds(duration:number){
  if(!Number.isFinite(duration)||duration<=0)return 60
  return Math.min(1800,duration>=10000?duration/1000:duration)
}

// The score sometimes specifies the instant a flower should open. Keep
// its flight time in one place so the renderer and the launch cues agree.
export const shellAscent=(height:number)=>1+height*.012
export const openingEnd=7.25,finaleStart=7.1
export function skyCue(elapsed:number,duration:number) {
  const length=showSeconds(duration)
  if(elapsed<0)return elapsed>=-10?Math.ceil(-elapsed):0
  return elapsed<length&&(elapsed<openingEnd||elapsed>=length-finaleStart)?2027:0
}
export const acts = ['金芒初綻', '長青樹', '流光海浪', '繁花盛放', '金色瀑布']
const colours = [
  [0xff921f, 0xffe482, 0xff5445, 0xffbc60],
  [0x13e99b, 0xffce44, 0x8cff54, 0x13dbce],
  [0x357eff, 0x36f9f0, 0x9853ff, 0x9adfff],
  [0xff2650, 0xff9934, 0xff54b5, 0xab76ff],
  [0xffb02c, 0xff6e24, 0xffd26b, 0xffe69c],
]
export type Pattern =
  | 'fan'
  | 'willow'
  | 'palm'
  | 'ring'
  | 'bloom'
  | 'peony'
  | 'cross'
  | 'bauhinia'
  | 'plume'
  | 'crown'
  | 'dahlia'
  | 'crossette'
  | 'heart'
  | 'star'
  | 'pinwheel'
  | 'halo'
export type Shell = {
  start: number
  site: number
  x: number
  height: number
  z: number
  color: number
  pattern: Pattern
  seed: number
  variant?: number
  accent?: number
  supporting?: boolean
}
// The five leading boats play the melody. The outer movements
// return to gold, with jade, blue and vermilion at the centre of the show.
const motifs:Pattern[][]=[
  ['crown','bloom','ring','peony'],
  ['palm','bloom','willow','peony'],
  ['ring','peony','crown','palm'],
  ['bauhinia','peony','bloom','ring'],
  ['willow','crown','palm','bloom'],
]
const accents=[0xff8a4b,0xff8b26,0x67eaff,0xff689a,0xffb14c]
// Each act rises and falls on a different timescale. Interpolate over
// the whole act, independent of how many formations happen to fit.
const swells=[
  [.46,.9,.32,.63,.98,.26,.8],
  [.25,.54,.88,.45,.21,.65,.95],
  [.63,.23,.97,.38,.85,.19,.74],
  [.35,.76,.24,.87,.56,.98,.42],
  [.68,.36,.79,.55,.95,.28,1],
]
const petals=[0xff385f,0xff4a87,0xff6fa5,0xec445d]
const figures:Pattern[]=['heart','star','pinwheel','halo']

// Give palms and petals time to hang. The blue waves and the closing
// chase move faster. Very short acts use their own fixed passages.
const secondsPerFormation=[12.6,13.8,10.8,12.2,10.3]
const lengths=[12,10,14,11,15,10,13,12,9,14,11,13]
// Inside-out shuffle. A new deck cannot start with the previous closer.
export function formationPicker(rng:()=>number){
  const order:number[]=[]
  let previous=-1
  return function formation(){
    if(!order.length){
      for(let j=0;j<lengths.length;j++){
        const i=Math.floor(rng()*(j+1))
        order[j]=order[i]
        order[i]=j
      }
      if(order[order.length-1]===previous){
        order[order.length-1]=order[0]
        order[0]=previous
      }
    }
    return previous=order.pop()!
  }
}

// Guests reconstruct this visit's score from the room's start timestamp.
// Seeking or rejoining preserves the score. A new preview gets a new order.
export function programme(duration:number,showId=0){
  duration=showSeconds(duration)
  const events:Shell[]=[]
  const mix = Math.imul(showId ^ (showId / 0x100000000), 0x9e3779b1)
  const rng=random(duration+2027+mix),span=duration/5
  const finish=duration-12
  let until=finish
  function add(start:number,site:number,pattern:Pattern,act:number,h:number,choice:number,
    shift=0,tint?:number,variant=Math.floor(rng()*3),depth=0){
    if(start<0||start>=until)return
    const palette=colours[act],low=pattern==='fan'||pattern==='cross'||pattern==='plume'
    events.push({
      start,site,pattern,variant,height:h,x:stations[site].x+shift,
      z:stations[site].depth+(low?0:depth+(rng()-.5)*2.8),
      color:tint??(pattern==='bauhinia'?petals:palette)[choice%4],
      accent:variant===2?accents[(act+2)%5]:palette[(choice+1+variant)%4],
      seed:Math.floor(rng()*1e7)
    })
  }

  // A separate stream lets the smaller flowers answer the score without
  // changing its shuffled formations, long arcs or signature soloists.
  const echo=random(mix^0x33d45e1)
  function reply(start:number,site:number,pattern:Pattern,act:number,height:number,tone:number,
    variant:number,x=stations[site].x,z=stations[site].depth){
    if(start<0||start>=duration)return
    const palette=colours[act]
    events.push({start,site,pattern,variant,height,x,z,supporting:true,
      color:palette[tone%4],accent:palette[(tone+1+variant)%4],seed:Math.floor(echo()*1e7)})
  }
  // The back row plays four overlapping waves. A low chase crosses all
  // nine decks, then paired flowers turn inward and the last embers hang
  // for a beat. Reverse the chases and swap tiers as the lead phrase turns.
  function counterpoint(from:number,seconds:number,act:number,shape:number,dir:number,cut=seconds){
    const scale=seconds/12
    const at=(beat:number)=>from+beat*scale
    const opening=from===0
    const tone=Math.floor(echo()*4)
    const line=[0,5,1,6,2,7,3,8,4]
    const sweep=shape%4
    for(let wave=0;wave<4;wave++){
      const reverse=(wave%2?1:-1)*dir<0
      const full=wave===sweep
      const beat=wave*2.78
      for(let j=0;j<(full?9:4);j++){
        const site=full?line[reverse?8-j:j]:5+(reverse?3-j:j)
        const t=at(beat+.17+j*(full?.246:.315))
        if(t>=from+cut)continue
        const type=(wave+shape)%3===1?'cross':'fan'
        reply(t,site,type,act,9.7+1.1*((j+shape)%4),tone+wave,(shape+wave)%3)
      }
      for(let j=0;j<4;j++){
        const lane=reverse?3-j:j,site=5+lane
        const side=lane<2?-1:1,outer=lane===0||lane===3
        const pair=wave===1||wave===3
        const order=pair?(outer===reverse?0:2)+(j<2?0:1):j
        const delay=pair?.449:.285
        const t=at(beat+.43+order*delay)
        if(t>=from+cut)continue
        const high=wave===2&&(!opening||outer)
        const rise=high?(outer?36:30):16.7+(outer?4:0)
        const height=rise+((j+shape+wave)%3)*1.86+echo()
        const variant=(shape+wave+Number(outer))%3
        // One tall silhouette and one lower reply per phrase. Deal the
        // figures and their variants independently of the main motif.
        const featured=!opening&&(wave===2&&j===0||wave===3&&j===2)
        const type=featured?figures[(shape+wave+act)%figures.length]:
          (wave+act+Number(outer))%2?'dahlia':'crossette'
        const x=side*(outer?39:11)+(j-1.5)*(high?3.1:1.6)
        const z=high?109+side*4:113-(wave%2)*6+side*2
        reply(t,site,type,act,height,tone+wave+Number(outer),variant,x,z)
      }
    }
  }
  counterpoint(0,12,0,0,1,Math.min(12,finish))

  // Reserve the upper centre for the countdown and the first inscription.
  // Bank away from the ferry lane so the nearest crown stays below the year.
  for(let i=0;i<5;i++){
    const d=Math.abs(2-i)
    add(d*.12,i,'fan',0,11+d,0)
    if(i===2)add(.03,i,'crown',0,27,i,-6,undefined,0,13)
    if(d===2)add(.51,i,'bloom',0,23.4,i,(2-i)*2,undefined,0,10)
    add(2.57+.32*i,i,i%2?'cross':'fan',0,14+rng()*3,2)
    if(i%2)add(2.22+.35*i,i,i===1?'heart':'star',0,25+rng()*3,i,(i-2)*12,
      i===1?0xff3659:0xffbf42,0,13)
    add(9.25+.14*d,i,'cross',0,14+rng()*4,i)
    if(i%2===0)add(8.1+d*.16,i,i===2?'pinwheel':'bloom',0,42-d*6.5,1,0,undefined,1,8-d*9)
  }
  add(1.22,2,'fan',0,17,3)
  for(const s of [-1,1]){
    add(1.26,2+s,'cross',0,12,1)
    add(5.31,2+s,'bloom',0,23,2,s*4,undefined,2,-6)
    add(6.21,2+s,'fan',0,10.7,1)
  }
  add(5.1,2,'halo',0,32,1,0,undefined,1,5)
  add(6.14,2,'plume',0,13,3)

  // One composed passage at the end of each act. A one-minute preview
  // goes straight from the opening through the three middle passages to
  // the finale. Back-time each launch from the desired moment of opening.
  function signature(end:number,act:number){
    until=end
    const dir=rng()<.5?1:-1,variant=Math.floor(rng()*3),offset=rng()*.14
    counterpoint(end-12,12,act,act+variant,dir)
    const at=(beat:number)=>end-12+beat
    for(let i=0;i<5;i++){
      const side=(i-2)*dir,d=Math.abs(side),site=2+side
      const low=(beat:number,type:Pattern,h:number,tone:number)=>
        add(at(beat),site,type,act,h,tone,0,undefined,(variant+d)%3)
      const open=(beat:number,type:Pattern,h:number,tone:number,form:number,depth:number,shift=0)=>
        add(at(beat+offset)-shellAscent(h),site,type,act,h,tone,shift*dir,undefined,form,depth)
      switch(act){
        case 0: // Outward sparks turn back and form one simultaneous arch.
          low(.23*d,'fan',11+d*2,0)
          open(1.83+d*.9,'peony',21+d*6,d,1,9-d*10,(i-2)*3)
          if(d)open(6.5-.58*d,'bloom',30-d*4,2,2,-10+d*9)
          low(6.74-.27*d,'cross',16-d,2)
          open(9.55,'crown',44-d*10,d?0:3,d===1?2:1,12-d*12,(2-i)*3)
          low(9.74+d*.34,'fan',16,1)
          break
        case 1: // Green fronds grow from a pair of low groves to a tall centre.
          low(.26*(2-d),'plume',12,0)
          open(4.52-d*1.28,'palm',42-d*10,d,1,-12+d*11,(2-i)*4)
          low(5.32+.4*d,'fan',11+d,2)
          if(d===1)open(6.54,'palm',25,3,2,-10,(i-2)*8)
          open(8.74+.48*d,'willow',40-d*6,d===1?1:0,1,11-d*10)
          low(10.29+.31*d,'cross',14+d,1)
          break
        case 2: // Two blue-violet orbits pass in opposite depth planes.
          low(.32*i,'fan',12+i,1)
          open(1.83+.87*i,'ring',21+5*i,i%2,2,-14+7*i,7-i*3.5)
          low(4.03+.3*(4-i),'cross',17-i,2)
          open(6.61+.76*(4-i),'ring',40-4*i,2+i%2,1,14-7*i,-7+i*3.5)
          low(9.18+.37*i,'fan',13+d,0)
          break
        case 3: // Pull the curtains apart for a single five-petalled flower.
          low(.26*d,'cross',14+d,3)
          if(d)open(1.93+(d-1)*.79,'peony',22+6*d,2,1,12-d*10,(i-2)*4)
          else open(5.88,'bauhinia',44,0,1,9)
          if(d===2)low(3.75,'fan',12,2)
          low(5.56+.39*d,'fan',11+d,0)
          if(d===2)open(9.74+.11*side,'bauhinia',34,2,1,-11)
          else if(d)open(9.05,'peony',22,2,2,-6)
          else open(9.42,'ring',40,3,2,11)
          low(10.8-.18*d,'plume',12+d,2)
          break
        default: // An accelerating gold chase leaves one hanging willow.
          low(.31*i,'fan',11+i,0)
          open(1.76+i*(1.32-.14*i),'crown',22+i*5,i%2,2,-10+5*i)
          low(4.03+.27*(4-i),'cross',17-i,1)
          if(d)open(6.42-.37*d,'palm',20+d*5,0,2,-9,(2-i)*4)
          else open(7.87,'willow',44,2,1,11)
          low(9.46+.43*(2-d),'fan',14-d,2)
      }
    }
  }

  // Deal every formation once before reusing one. Phrases have different
  // lengths, alternate direction and change tier, accent and depth. Fit the
  // whole sequence to each act, including a preview ending between beats.
  const formation=formationPicker(rng)
  for(let act=0;act<5;act++){
    const begin=Math.max(12,act*span),end=Math.min(finish,(act+1)*span)
    if(end<=begin)continue
    // Keep the closing gestures at their natural pace. In a short act,
    // fill a partial phrase with a travelling pickup instead of abruptly
    // inserting a full extra formation at a particular duration.
    const available=end-begin,body=available>=12?available-12:available
    const pickup=body<36?body%12:0
    // A partial phrase grows one cue at a time. Offset the five acts
    // so increasing a preview by one second cannot add five full chases.
    for(let j=0;;j++){
      const t=begin+(j+(act+.5)/5)*12/37
      if(t>=begin+pickup)break
      const lane=(j+act)%4,site=5+lane
      if(j%2)reply(t,site,j%4===1?'dahlia':'crossette',act,18+2.3*(j%6),
        j+act,j%3,24*lane-36,110)
      else reply(t,site,j%4?'cross':'fan',act,11+j%5,j,j%3)
    }
    if(pickup>.55){
      until=begin+pickup
      const dir=rng()<.5?1:-1
      for(let j=0;;j++){
        const t=begin+(j+.13*(j%3))*secondsPerFormation[act]/12
        if(t+.55>=until)break
        const site=2+dir*(2-Math.abs(4-(j+act)%8))
        const h=21+5*(4-Math.abs(4-j%8))
        add(t,4-site,j%3===2?'plume':j%2?'cross':'fan',act,11+j%5,j)
        if(t+.88<until)add(t+.21,site,motifs[act][j%3===1?1:0],act,h,j,
          (site-2)*3,undefined,j%3,j%2?10:-10)
        if(j%3===1)add(t+.5,site,'cross',act,14,j+1)
      }
    }
    const count=body<36?Math.floor(body/12):Math.round(body/secondsPerFormation[act])
    const phrases=Array.from({length:count},formation)
    const stretch=(body-pickup)/(phrases.reduce((total,j)=>total+lengths[j],0)||1)
    let time=begin+pickup
    for(let k=0;k<count;k++){
      const shape=phrases[k],size=lengths[shape]*stretch
      until=k===count-1?begin+body:time+size
      const dir=rng()<.5?1:-1
      const tone=Math.floor(rng()*4),form=Math.floor(rng()*3)
      counterpoint(time,size,act,shape,dir)
      const arc=swells[act],phase=(time+size*.5-begin)/body*(arc.length-1)
      const step=Math.floor(phase)
      const swell=arc[step]+(arc[step+1]-arc[step])*(phase-step)
      const lift=(rng()-.5)*2
      // A shape returning to the same slot after twelve phrases gets a new reply.
      const motif=motifs[act],main=motif[0],cycle=Math.floor(k/lengths.length)
      const answer=motif[1+(k+act+cycle)%3]
      const at=(beat:number)=>time+beat*size/12
      const site=(i:number)=>2+(i-2)*dir
      const high=(beat:number,i:number,h:number,type:Pattern=main,part=0,depth=0,shift=0)=>{
        // At the trough let the previous canopy decay above the low fans.
        // Elsewhere bank the shells across the water as the wave passes.
        if(swell<.38&&i!==2&&beat>3.2&&beat<5.1)return
        const drift=(6-beat)*.72+(i-2)*(3.4*swell-1)
        const height=clamp(h*(.76+.32*swell)+1.85+lift,22,45)
        add(at(beat),site(i),type,act,height,tone+part,(shift+drift)*dir,undefined,(form+part)%3,
          clamp(depth*(act===2?1.35:1)+.47*(beat-6),-14,14))
      }
      const low=(beat:number,i:number,type:Pattern='fan',h=14,part=0)=>{
        add(at(beat),site(i),type,act,h*(.82+.2*swell),tone+part,0,undefined,(form+part)%3)
      }
      switch(shape){
        case 0: // Twin outward waves, the second returning over the first.
          for(let i=0;i<5;i++){
            const d=Math.abs(i-2)
            low(d*.51,i,'cross',12+d)
            high(.09+d*.51,i,41-d*7,d===1?answer:main,d,8-d*8)
            low(3.04+d*.31,i,'fan',12,1)
            high(5.55+(2-d)*.54,i,26+d*6,d===2?main:answer,2+d,d*7-7)
            low(7.25+(2-d)*.45,i,'fan',11+d*2,2)
          }
          high(9.24,2,42,'crown',1,4)
          break
        case 1: // Alternating diagonals on two depth planes.
          for(let j=0;j<2;j++)for(let i=0;i<5;i++){
            const b=j*5.07+i*.73,s=j?4-i:i
            low(b,s,i%2?'cross':'fan',11+i,1+j)
            high(b+.06,s,23+i*4,i%2?answer:main,j+i,j?8:-8)
            if(i%2===0)low(b+1.43,4-s,'cross',16,i)
          }
          low(10.08,2,'plume',18,2)
          break
        case 2: // Three high centrepieces with paired lower replies.
          for(let j=0;j<3;j++){
            const b=3.9*j
            high(b,2,41,j===2?'crown':main,j,10)
            for(const s of [-1,1]){
              high(b+.47,2+s,24,answer,j+1,-9,6*s)
              low(b+1.42,2+s,'cross',12+j,2)
              low(b+1.78,2+s*2,'fan',16,1)
              if(j===1)high(b+.23,2+s*2,34,'ring',j,3)
            }
            low(b+2.71,2,j===1?'plume':'fan',13+j,3)
          }
          break
        case 3: // One crossing arch follows a second, lower arch.
          for(let i=0;i<5;i++){
            const d=Math.abs(2-i),b=i*1.07
            high(b,i,42-8*d,main,d,9-i*4)
            low(b+.11,4-i,'fan',17-d*2)
            high(5.49+b,4-i,33-d*5,answer,2+d,i*4-9)
            low(5.61+b,i,'cross',13+d*2,3)
            if(i%2===0)low(b+1.34,i,'plume',13,1)
          }
          break
        case 4: // Contrasting satellite bursts around a taller central group.
          for(let j=0;j<2;j++){
            const b=j*5.93
            high(b,2,43,j?main:'ring',j,10)
            low(b,2,'plume',15,j)
            for(const s of [-1,1]){
              high(b+.76,2+s,24,answer,1,-9,s*8)
              high(b+2.43,2+s*2,34,main,2,6,-s*5)
              low(b+1.6,2+s*2,'cross',17,1)
              low(b+2.9,2+s,'fan',13,2)
              low(b+4.51,2+s*2,'fan',15,3)
            }
          }
          break
        case 5: // A single travelling pulse ricochets between the ends.
          for(let i=0;i<9;i++){
            const s=4-Math.abs(4-i),b=i*1.16
            high(b,s,26+3*s,i%3===1?main:answer,i,i<5?-7:7)
            low(b+.1,s,'fan',13+i%4,i)
            if(i%2===0)low(b+.65,4-s,'cross',17,1)
          }
          break
        case 6: // Three interlocking diagonals, each in a different colour.
          for(let j=0;j<3;j++)for(let i=0;i<3;i++){
            const b=j*3.69+i*.62,s=(j+2*i)%5
            high(b,s,25+7*i,j===1?answer:main,i+j,8*(i-1))
            low(b+.18,s,'cross',16-i*2,i)
            low(b+1.77,4-s,'fan',11+i*3,j)
          }
          high(9.61,2,41,'peony',1,9)
          break
        case 7: // Opposite ends exchange phrases before meeting at centre.
          for(let j=0;j<4;j++){
            const s=j%2?-1:1,b=j*2.64
            high(b,2+s*2,35,main,j,8)
            high(b+.43,2+s,25,answer,j+1,-6)
            low(b+.18,2-s,'fan',13,j)
            low(b+.57,2-s*2,'cross',15,j+1)
            low(b+1.16,2,'plume',13,j)
          }
          high(9.6,2,42,main,1,3)
          break
        case 8: // Two rising staircases punctuate a low ribbon of sparks.
          for(let i=0;i<5;i++){
            high(.24+i*.76,i,21+i*5,i===4?main:answer,i,i*4-8)
            high(5.85+i*.76,4-i,21+i*5,i===4?answer:main,4-i,8-i*4)
            low(i*.4,i,'fan',11+i,1)
            low(4.73+i*.4,4-i,'cross',16-i,3)
            low(8.26+i*.45,i,'fan',17-i,2)
          }
          break
        case 9: // Small paired spheres unfold inside delayed larger crowns.
          for(let j=0;j<3;j++){
            const b=3.84*j
            for(const s of [-1,1]){
              const i=2+s*(j===1?2:1)
              high(b,i,21,answer,2,-8,4*s)
              high(b+1.32,i,37,j===1?main:'crown',1,9,s*2)
              low(b+.25,4-i,'fan',12,2)
              low(b+1.62,2+s*2,'cross',15,1)
            }
            low(b+2.3,2,'plume',14,j)
          }
          break
        case 10: // A high sustained canopy with an accelerating ripple below.
          for(let j=0;j<3;j++){
            high(3.68*j,2,41,j===1?answer:main,j,10)
            for(const s of [-1,1])high(3.68*j+.59,2+s*2,31,main,j+1,-4)
          }
          for(let i=0;i<16;i++){
            const s=i%5,b=.44+i*(.97-i*.021)
            low(b,Math.floor(i/5)%2?4-s:s,i%2?'cross':'fan',12+i%5,i)
          }
          break
        default: // Five flower heads open alternately at near and far depth.
          for(let j=0;j<2;j++)for(let i=0;i<5;i++){
            const s=(i*2+j)%5,b=j*5.45+i*.78,d=i%2
            high(b,s,27+d*12,d?main:answer,i+j,d?9:-9)
            low(b+.13,s,d?'cross':'fan',12+3*d,i)
            if(!d)low(b+1.43,4-s,'cross',14,1)
          }
      }
      time=until
    }
    if(available>=12)signature(end,act)
  }
  // Anchor the last twelve seconds to the end, independently of the
  // phrase grid. Keep the centre lower once the year is overhead.
  until=duration-1.1
  add(finish,2,'bauhinia',3,44,0,0,0xff2457,1,9)
  for(const s of [-1,1]){
    add(finish+.32,2+s,'peony',3,23,2,s*5,undefined,2,-9)
    add(finish+.88,2+2*s,'ring',2,33,s+1,-s*4,undefined,2,10)
    add(finish+2.46,2+2*s,'crown',0,31,0,s*5,undefined,2,-6)
    add(finish+2.75,2+s,'plume',2,15,1)
    add(finish+3.52,2+s,'bloom',1,20,3,s*9,undefined,1,13)
  }
  // First a coloured bow underneath the numerals, then nine gold veils
  // opening together. The outer willows fly farther and leave first.
  const rainbow=[0xff3256,0x27ecde,0xffad33,0xff56aa,0x538fff]
  for(let i=0;i<5;i++){
    const s=i-2,d=Math.abs(s),h=24+4*d
    const shift=d===0?-5:s*(d===1?5:-1)
    add(finish+d*.156,i,'fan',0,13+d,1)
    add(finish+3.91+.16*(2-d),i,'cross',2,14+d,0)
    add(duration-6.2+.165*d,i,'fan',3,13+2*d,i)
    add(duration-5.82+.29*d,i,'peony',3,17+3*d,i,s*(d===1?10:2),rainbow[i],1,13)
    add(duration-3.26-shellAscent(h),i,'willow',4,h,d?2:3,shift,undefined,d===1?2:1,d===2?5:13)
    add(duration-3.7+.14*d,i,'cross',4,15+d,1)
    add(duration-2.52+.26*(2-d),i,'fan',4,14+2*d,3)
  }
  // Alternate the two rows through a rising arc and a saturated reply.
  // The smaller gold chains open under the five lead willows, leaving
  // the central inscription clear on both sides of the harbour.
  for(let j=0;j<4;j++){
    const site=5+j,s=j<2?-1:1,outer=j===0||j===3
    const d=outer?1:0,x=s*(outer?40:14)
    reply(finish+.12+j*.27,site,'cross',3,10+j,2,1)
    reply(finish+.34+d*.36,site,outer?'heart':'dahlia',3,20+9*d,j,1,x,107+5*d)
    reply(finish+1.46+j*.23,site,'fan',1,13+2*d,j,2)
    reply(finish+2.13+(3-j)*.33,site,outer?'star':'crossette',2,22+(3-j)*4,1+j,2,x+s*5,105)
    reply(finish+3.82+.27*d,site,'cross',2,14-d,1,1)
    reply(finish+4.36+.19*d,site,'dahlia',0,18+6*d,2,0,x,113)
    reply(duration-6.27+.31*d,site,'fan',3,11+2*d,2,2)
    reply(duration-5.67+.31*d,site,'crossette',j+1,16+3*d,0,1,x,107)
    const height=19+5*d
    reply(duration-3.26-shellAscent(height),site,'willow',4,height,0,1,x,108+4*d)
    reply(duration-3.82+.21*d,site,'cross',4,11+d,1,1)
    reply(duration-2.39+.26*(1-d),site,'fan',4,15+d,2,2)
  }
  return events.sort((a, b) => a.start - b.start)
}
