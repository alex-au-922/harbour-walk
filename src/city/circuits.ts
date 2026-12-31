import { Journey,mix } from './atlas.ts'

type TrackPoint=[number,number,number]
const wrap=(t:number,len:number)=>(t%len+len)%len
const ease=(x:number)=>{const q=Math.min(1,Math.max(0,x));return q*q*(3-2*q)}

// Offset the two Nathan Road circuits into separate lanes before rounding
// corners. Positive is the driver's left in the harbour's west/north grid.
function shift(name:string,[x,z,dual]:TrackPoint){
  if(name==='robinson'&&x>1808&&x<1813&&z< -1583&&z> -1585&&!dual)return 2.68
  if(name==='robinson'&&dual&&x>1806&&x<1828&&z< -1581&&z> -1593)return 2.042
  if(name==='kowloon'&&dual){
    // Keep the long bodies clear of both Mody Road pedestrian refuges.
    const garden=ease((34-Math.hypot(x+703.55,z-404.1))/24)
    const square=ease((42-Math.hypot(x+808.05,z-492.2))/25)
    return 1.54+1.99*garden+3.02*square
  }
  if(dual)return 1.54
  const d=Math.abs(x+267-.065*(z-334))
  const left=ease((30-d)/15)*ease((z-118)/18)
  if(name==='terminal'){
    const queue=ease((x-17)/15)*ease((73-z)/20)
    return -(1.67+.68*ease((z-1263)/42))*left+1.27*queue
  }
  if(name==='kowloon')return (1.846+.61*ease((z-1263)/42))*left
  return 0
}
function circuit(name:string,points:TrackPoint[]){
  const n=points.length
  const path=points.map(([x,z,s],i)=>{
    const [a,b]=points[(i+n-1)%n],[c,d]=points[(i+1)%n]
    const m=shift(name,[x,z,s])
    const l=Math.hypot(x-a,z-b)||1,r=Math.hypot(c-x,d-z)||1
    const u=(x-a)/l+(c-x)/r,v=(z-b)/l+(d-z)/r
    const length=Math.hypot(u,v)
    if(length<.013)return {x,z,y:0}
    return {x:x+v*m/length,z:z-u*m/length,y:0}
  })
  // Quadratic corner cuts, bounded on short links. Extending each bend
  // over both approaches keeps the derivative continuous at a junction.
  const final=[]
  for(let i=0;i<n;i++){
    const p=path[i],a=path[(i+n-1)%n],b=path[(i+1)%n]
    const len=(q:typeof p)=>Math.hypot(p.x-q.x,p.z-q.z)
    const r=Math.min(name==='market'?5.2:9.3,.454*len(a),.454*len(b))
    if(r<.11){final.push(p);continue}
    const x0=mix(p.x,a.x,r/len(a)),z0=mix(p.z,a.z,r/len(a))
    const x1=mix(p.x,b.x,r/len(b)),z1=mix(p.z,b.z,r/len(b))
    const count=Math.max(3,Math.ceil(r))
    for(let j=0;j<=count;j++){
      const u=j/count,v=1-u
      final.push({x:x0*v*v+2*p.x*v*u+x1*u*u,y:0,z:z0*v*v+2*p.z*v*u+z1*u*u})
    }
  }
  return new Journey([...final,final[0]])
}
export function carriageway(name:string,points:TrackPoint[],cruise:number){
  const road=circuit(name,points)
  const sample=(t:number)=>road.at(wrap(t,road.length))
  const size=Math.max(24,Math.ceil(road.length/1.26)),ds=road.length/size
  const speed=new Float64Array(size)
  const clock=new Float64Array(size+1)
  for(let i=0;i<size;i++){
    const a=sample(ds*i-4),p=sample(ds*i),b=sample(ds*i+4)
    const curve=Math.hypot(a.x+b.x-2*p.x,a.z+b.z-2*p.z)/16
    const nearStop=(name==='terminal'&&p.x>12&&p.z<91)||(name==='piers'&&p.x<830)
    const limit=nearStop?4.17:cruise
    const rate=.956+.034*Math.sin(ds*i/38)+.028*Math.sin(ds*i/21)
    speed[i]=Math.max(3.16,Math.min(limit*rate,Math.sqrt(2.45/(curve+.001))))
  }
  // Bound longitudinal acceleration on both sides of a corner.
  for(const step of [-1,1]){
    for(let j=0;j<2*size;j++){
      const i=wrap(step*j,size),prev=speed[wrap(i-step,size)]
      speed[i]=Math.min(speed[i],Math.sqrt(prev*prev+2*ds*(step>0?1.817:2.37)))
    }
  }
  for(let i=0;i<size;i++)clock[i+1]=clock[i]+2*ds/(speed[i]+speed[(i+1)%size])
  const period=clock[size]
  return {length:road.length,sample,period,at(t:number){
    const s=wrap(t,period)
    let i=0,j=size
    while(j-i>1){
      const mid=(i+j)>>1
      if(clock[mid]>s)j=mid;else i=mid
    }
    const fraction=(s-clock[i])/(clock[j]-clock[i])
    const distance=(i+fraction)*ds
    const brakes=ease((speed[i]-speed[(i+5)%size])*.55)
    return {distance,brakes,...sample(distance)}
  }}
}


// Stagger arrivals at Mody Road and both turns at Salisbury Road. The two
// Kowloon loops are phase-locked so a longer session doesn't drift through
// the opposing traffic. Local seconds keep the speed profile of each bend.
export function timetable(name:string,seconds:number,headway:number){
  const batches=name==='kowloon'?16:name==='terminal'?14:0
  if(!batches)return {
    rate:1,count:Math.floor(seconds/headway),
    offset:(i:number,phase:number,jitter:number)=>(i+phase+(jitter-.5)*.343)*seconds/Math.floor(seconds/headway),
  }
  const slot=27.25
  const rate=seconds/(batches*slot)
  return {rate,count:batches*4,offset:(i:number,_phase:number,jitter:number)=>{
    const group=Math.floor(i/4)*slot
    const gap=name==='kowloon'?3.957:2.496
    return (group+(name==='kowloon'?0:-2.47)+(i%4-1.5)*gap+(jitter-.5)*.276)*rate
  }}
}
