import {Color,Vector3} from 'three'
import type {Pattern} from './personShape.ts'

type Guide=[x:number,y:number,z:number,halfWidth:number]
type Binding=2|((x:number,y:number,z:number)=>[number,number,number])
const tau=2*Math.PI

// Portrait strands grow directly from the indexed sections of the haircut.
// Every offset is deterministic; joining a room or changing dye never moves
// a lock. The frame follows the original tangents around a bend.
export function fibres(k:Pattern,base:number,dark:number,light:number,skin:number){
  let seed=34167
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const normal=new Vector3(),along=new Vector3(),across=new Vector3()
  const point=new Vector3(),other=new Vector3()
  const scalp=new Color(skin)
  const root=new Color(dark).lerp(scalp,.126).getHex()
  const shade=new Color(base).lerp(new Color(dark),.56).getHex()
  const sunlit=new Color(base).lerp(new Color(light),.35).getHex()
  // Three seven-bit signed components fit exactly in a float. Passing a
  // smooth tangent avoids seams between the faces of tightly bent locks.
  const pack=(x:number)=>Math.round(x*63)+64
  function tangents(start:number,n:number,reverse=false,edge=false){
    const stride=3*n
    for(let i=start;i<k.p.length;i+=3){
      const first=i-stride<start?i:i-stride
      const last=i+stride>=k.p.length?i:i+stride
      along.fromArray(k.p,last).sub(other.fromArray(k.p,first)).normalize()
      if(reverse)along.negate()
      k.hairFlow[i+2]=pack(along.x)+128*pack(along.y)+16384*pack(along.z)+(edge?2097152:0)
    }
  }
  const flow=(u:number,t:number)=>{
    const i=k.p.length
    k.hairFlow[i]=u
    k.hairFlow[i+1]=t
  }

  // Flow is continuous across a closed section. Deliberately fold at
  // the silhouette so the texture never interpolates over a wrap seam.
  function lay(start:number,n:number,span:number,mode:'lock'|'sweep'|'cap'|'buzz'|'bangs'='lock',reverse=false){
    const m=(k.p.length-start)/(3*n),offset=1120*random()
    for(let col=0;col<n;col++){
      const a=tau*col/n
      const u=mode==='cap'||mode==='buzz'?Math.acos(Math.sin(a))/Math.PI:
        mode==='sweep'?.5-.5*Math.cos(a):mode==='bangs'?col/(n-1):.5+.5*Math.sin(a)
      for(let row=0;row<m;row++){
        const i=start+(row*n+col)*3,t=row/(m-1)
        k.hairFlow[i]=offset+span*u
        k.hairFlow[i+1]=reverse?1-t:t
        if(mode==='buzz'){
          // More scalp shows through the short hairs at the blended edge.
          const fade=(.23+.11*Math.cos(a))*(1-Math.min(1,t*2.7))**2
          k.rgb[i]+=fade*(scalp.r-k.rgb[i])
          k.rgb[i+1]+=fade*(scalp.g-k.rgb[i+1])
          k.rgb[i+2]+=fade*(scalp.b-k.rgb[i+2])
          k.hairFlow[i]*=-1
        }
      }
    }
    tangents(start,n,reverse)
    return m
  }

  // Store coverage at the exposed front edge in the spare high bits.
  // The first millimetres pick up a little light from the forehead.
  function fray(start:number,n:number,m:number,bind:Binding,side:number){
    for(let row=0;row<m;row++)for(let col=0;col<n;col++){
      const i=start+3*(row*n+col),edge=Math.min(col,n-col)
      const inside=side*(col-n/2)>0
      const amount=edge===0||(inside&&edge<4)?5:edge===1?2:0
      k.hairFlow[i+2]+=(2+amount)*2097152
      if(amount&&k.p[i+1]>1.598){
        const bounce=.007*amount*amount
        k.rgb[i]+=bounce*scalp.r
        k.rgb[i+1]+=bounce*scalp.g
        k.rgb[i+2]+=bounce*scalp.b
      }
    }
    // Wisps leave the part at different angles. Each meets the forehead
    // before disappearing into a neighbouring lock.
    const save=seed
    for(let i=0;i<11;i++){
      const row=1+Math.floor(random()*Math.min(10,m-4))
      frame(start,n,0,row)
      if(point.y<1.638)continue
      const x=point.x,y=point.y,z=point.z
      const dir=along.clone().normalize()
      const path:Guide[]=[]
      const length=.005+.008*random(),height=.002+.0023*random()
      for(let j=0;j<=5;j++){
        const t=j/5,bell=Math.sin(Math.PI*t),d=length*(t-.31)
        path.push([x+dir.x*d,y+dir.y*d+.001+.006*t-height*bell,
          z+dir.z*d+.001-.003*bell,.00007+.00027*bell])
      }
      card(bind,path,1)
    }
    seed=save
  }

  function frame(start:number,n:number,column:number,row:number){
    const i=(column%n+n)%n
    const j=Math.floor(i),f=i-j
    const at=start+3*(row*n+j)
    const before=at+(j===0?n-1:-1)*3
    const after=at+(j===n-1?1-n:1)*3
    point.fromArray(k.p,at)
    other.fromArray(k.p,after)
    point.lerp(other,f)
    across.fromArray(k.p,after).sub(other.fromArray(k.p,before)).normalize()
    along.fromArray(k.p,at+3*n).sub(other.fromArray(k.p,at-3*n)).normalize()
    normal.crossVectors(across,along).normalize()
  }

  // Ribbons vary in length, camber and width. Some end in the surrounding
  // mass, while a few hairs rise clear of it and curl back at their tips.
  function layer(start:number,n:number,m:number,bind:Binding,count:number,side=0){
    for(let i=0;i<count;i++){
      const col=side===0?(i+random())*n/count:side*(1.75+(i+random())*(n*.5-2.4)/count)
      const from=1+Math.floor(random()*(m-3)*.26)
      const to=Math.max(from+2,m-2-Math.floor(random()*(m-3)*.31))
      const full=side!==0&&i%4===2
      const stray=i%5===1
      const lift=full?.0015+random()*.002:stray?.002+random()*.0039:.0008+random()*.00175
      const width=full?.003+random()*.004:stray?.00031+random()*.00038:.00044+random()*.00115
      const turn=(random()-.5)*(stray?.008:.005),phase=random()*tau
      const tone=i%4===0?shade:i%3===0?sunlit:base
      const strength=.64+.61*random(),offset=1000*random()
      const seedArc=.16+.67*random()
      if(full){
        const path:Guide[]=[]
        for(let row=from;row<=to;row++){
          const t=(row-from)/(to-from),arch=Math.sin(Math.PI*t)
          frame(start,n,col+seedArc*Math.sin(5*t+phase),row)
          point.addScaledVector(normal,lift*arch-.002*(1-t))
          point.addScaledVector(across,turn*arch*Math.sin(5*t+phase))
          path.push([point.x,point.y,point.z,width*(.04+arch**.62)])
        }
        card(bind,path)
        continue
      }
      const first=k.p.length
      k.patch(bind,1,to-from,(u,t)=>{
        const bell=.032+.968*Math.sin(Math.PI*t)**.67
        if(!u){
          const row=from+Math.round(t*(to-from))
          frame(start,n,col+seedArc*Math.sin(3*t+phase),row)
          point.addScaledVector(normal,lift*bell)
          point.addScaledVector(across,turn*bell*Math.sin(4*t+phase))
        }
        const x=(2*u-1)*width*bell
        flow(offset+u*width*2000,t)
        return [point.x+across.x*x,point.y+across.y*x,point.z+across.z*x,tone,strength]
      },true)
      tangents(first,2)
    }
  }

  // Loose groups can drift away from the groomed silhouette. Reuse
  // one guide for several wisps with different curl and tip lengths.
  function wisps(bind:Binding,path:number[][],count:number){
    for(let i=0;i<count;i++){
      const spread=2*(i+random())/count-1,phase=tau*random()
      const width=.00026+.00046*random(),offset=1000*random()
      const tint=i%5===0?sunlit:i%2?shade:base
      const steps=path.length-1-Math.floor(path.length*.23*random())
      const first=k.p.length
      k.patch(bind,1,steps,(u,t)=>{
        const fall=.036+.964*Math.sin(t*Math.PI)**.7
        if(!u){
          const j=Math.round(t*steps),[x,y,z,r]=path[j]
          const a=path[Math.max(0,j-1)],b=path[Math.min(j+1,path.length-1)]
          along.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
          normal.set(x*.72,Math.max(0,y-1.667),z+.013)
          across.crossVectors(along,normal).normalize()
          normal.crossVectors(across,along)
          point.set(x,y,z)
          point.addScaledVector(normal,r*.56*Math.sin(5*t+phase))
          point.addScaledVector(across,r*(spread+.33*Math.cos(7*t+phase)))
        }
        const x=(u*2-1)*width*fall
        flow(offset+u*width*2e3,t)
        return [point.x+across.x*x,point.y+across.y*x,point.z+across.z*x,tint,.9]
      },true)
      tangents(first,2)
    }
  }

  // The arch of a card gives it volume when seen from the side. Its far
  // edge is clipped strand by strand, without sorting transparent layers.
  function card(bind:Binding,path:Guide[],cols=2,kind:'lock'|'root'|'wisp'|'fringe'='lock'){
    const start=k.p.length,steps=path.length-1
    const fringe=kind==='fringe'
    const offset=fringe?22000+2000*random():kind==='lock'?2000*random():(kind==='wisp'?12000:10000)+1990*random()
    const strength=.64+random()*.63
    const colour=random()<.18?sunlit:random()<.34?shade:base
    // Fine hair strips use a unit span so the fragment shader can
    // measure their projected width even where the tips taper away.
    const span=fringe||kind==='lock'?(fringe?3.5e3:2e3)*Math.max(...path.map(p=>p[3])):1
    k.patch(bind,cols,steps,(u,t)=>{
      const j=Math.round(t*steps),[x,y,z,r]=path[j]
      if(!u){
        const a=path[Math.max(0,j-1)],b=path[Math.min(j+1,steps)]
        along.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
        normal.set(x,.95*Math.max(0,y-1.639),z+.013)
        across.crossVectors(along,normal).normalize()
        normal.crossVectors(across,along)
      }
      const q=2*u-1,w=q*r,d=(fringe?.17:.34)*r*(1-q*q)
      flow(offset+u*span,t)
      return [x+across.x*w+normal.x*d,y+across.y*w+normal.y*d,z+across.z*w+normal.z*d,
        colour,strength*(.87-.21*q*q+.18*t)]
    },true)
    tangents(start,cols+1,false,!fringe)
    if(fringe)for(let j=0;j<=steps;j++)for(let i=0;i<=cols;i++){
      const rim=4.5*Math.abs(2*i/cols-1)**1.48
      const taper=1.23+1.61*Math.max(0,(j/steps-.48)/.52)
      k.hairFlow[start+3*(j*(cols+1)+i)+2]+=(2+Math.min(5,Math.round(rim+taper)))*2097152
    }
  }

  // A broad, curved strip carries the centre of a lock. Split the tip
  // into a second narrower group and finer independent hairs. Their bends,
  // heights and lengths differ so a turn never reveals a single flat fan.
  function bundle(bind:Binding,path:Guide[],fine:boolean,combed=false){
    const count=path.length
    const phase=tau*random(),split=random()>.5?1:-1
    const depth=Math.max(...path.map(p=>p[3]))
    const tone=random()<.39?sunlit:base
    const lift=(.00065+.0013*random())*(combed?.56:1),curl=.0022+.0031*random()
    const stride=.82+.39*random()
    // Swept cuts spend the outer layer on independent, shorter flyaways
    // with a different silhouette instead of duplicating this entire arc.
    const layers=(fine?3:5)-(combed?1:0)
    for(let layer=0;layer<layers;layer++){
      const core=layer===0,secondary=layer===1
      const edge=layer%2?split:-split
      const columns=fine?(core?2:1):core?4:secondary?2:1
      // The upper coordinate range marks these finer portrait edges.
      const offset=(columns===1?5400:3000)+2020*random()
      const first=k.p.length
      const last=count-1-(layer===2?2:layer===1?1:0)
      const width=core?.84:columns===2?.31:.018+.026*random()
      const color=core?tone:layer===3?sunlit:layer===2?shade:base
      k.patch(bind,columns,last,(u,t)=>{
        const j=Math.round(t*last),[x,y,z,r]=path[j]
        const arc=Math.sin(t*Math.PI)
        if(!u){
          const a=path[Math.max(0,j-1)],b=path[Math.min(j+1,count-1)]
          along.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
          normal.set(x*.68,.86*Math.max(0,y-1.633),z+.013)
          across.crossVectors(along,normal).normalize()
          normal.crossVectors(across,along)
          point.set(x,y,z)
          if(!core){
            const drift=Math.sin((4.2+.54*layer)*t+phase+layer*.7)
            point.addScaledVector(across,edge*(r*(.69+.56*drift)+curl*t*t*(.37+layer*.39)))
            point.addScaledVector(normal,arc*(r*.34+lift*layer*(.55+.45*drift)))
            point.addScaledVector(along,(layer-2)*.0027*t*t)
          }
        }
        const q=2*u-1,w=q*width*(columns===1?depth*(.1+.9*arc):r)
        const fold=(1-q*q)*r*width*(combed?.26:core?.42:.34)
        const tilt=(combed?.09:.22)*width*r*q*Math.sin(phase+4*t)
        flow(offset+u*width*2e3*depth,t)
        return [point.x+across.x*w+normal.x*(fold+tilt),
          point.y+across.y*w+normal.y*(fold+tilt),
          point.z+across.z*w+normal.z*(fold+tilt),
          color,stride*(.76+.24*t-(columns===1?0:.19*q*q))]
      },true)
      tangents(first,columns+1)
      if(columns>1){
        // Reuse the hairline coverage to cut individual fibres into both
        // edges and the last quarter of the taper.
        for(let j=0;j<=last;j++)for(let i=0;i<=columns;i++){
          const tip=Math.max(0,j/last-.68)*10
          const rim=5*Math.abs(2*i/columns-1)**2
          k.hairFlow[first+3*(j*(columns+1)+i)+2]+=(2+Math.min(5,Math.round(rim+tip)))*2097152
        }
      }
    }
  }

  // Sweep small tufts down over the lower edge and towards the neck.
  // The roots follow moving rows on the cap, not a second rigid shell.
  function taper(start:number,n:number,short:boolean){
    const count=short?58:39
    for(let i=0;i<count;i++){
      const col=n*(i+.8*random())/count,a=col*tau/n
      const c=Math.cos(a),s=Math.sin(a)
      if(c<-.41)continue
      const phase=tau*random(),width=.0031+.0047*random()
      const fall=(.002+.009*random())*(.48+.63*Math.max(0,c))
      const bias=(random()-.55)*.014
      const path:Guide[]=[]
      for(let j=0;j<9;j++){
        const t=j/8,r=Math.sin(Math.PI*t)
        frame(start,n,col,Math.max(1,7-j))
        const drift=.0017+.0019*Math.cos(t*4+phase)-.004*(1-t)**3
        point.addScaledVector(across,bias*t+.003*Math.sin(3*t+phase))
        point.x+=s*(drift*r-.004*t**3)
        point.z+=c*(drift*r-.006*t**3)
        point.y-=fall*t**3
        path.push([point.x,point.y,point.z,width*(.06+.94*r**.65)])
      }
      card(2,path)
    }
  }

  // Break the crown into overlapping waves in each local tangent plane.
  // The guides alternate direction and cross the rows of the base layer.
  function curls(start:number,n:number,m:number,covered:boolean){
    const rings=covered?[20,21]:[22,24,22,18,12,6]
    const centre=new Vector3(),up=new Vector3(),right=new Vector3(),out=new Vector3()
    for(const [row,count] of rings.entries())for(let i=0;i<count;i++){
      const col=n*(i+.35*row+.72*random())/count
      const band=(row+.42+.32*random())/rings.length
      frame(start,n,col,Math.min(m-2,2+Math.round((m-4)*band)))
      centre.copy(point)
      out.set(point.x,Math.max(-.018,point.y-1.643),point.z+.013).normalize()
      right.set(Math.cos(tau*col/n),0,-Math.sin(tau*col/n)).normalize()
      up.crossVectors(out,right).normalize()
      right.crossVectors(up,out).normalize()
      const phase=tau*random(),turn=(random()>.5?1:-1)*(.62+.48*random())
      const length=.051+.034*random(),width=.005+.007*random()
      const tilt=(random()-.5)*.045
      for(let strand=0;strand<2;strand++){
        const path:Guide[]=[]
        for(let j=0;j<=13;j++){
          const t=j/13,r=.04+.96*Math.sin(Math.PI*t)
          const angle=phase+turn*tau*t+.23*strand
          const x=.01*Math.sin(angle)+tilt*(.5-t)+strand*.005
          const y=length*(.5-t)+.004*Math.cos(angle)
          const z=-.008+.013*r-.003*Math.cos(angle*1.5)-4.4*(x*x+y*y)+.002*strand
          point.copy(centre).addScaledVector(right,x).addScaledVector(up,y).addScaledVector(out,z)
          if(point.z<-.083)point.y=Math.max(point.y,1.636+.003*Math.cos(phase))
          if(covered&&point.y>1.638){
            point.y=1.638+.32*(point.y-1.638)
            point.z*=.94
          }
          path.push([point.x,point.y,point.z,width*(strand?.31:1)*(.11+.89*r**.65)])
        }
        card(2,path,strand?1:2)
      }
    }
  }

  // Broken baby hairs bridge the short distance between the scalp and the
  // thin lower rim. A few are short and pale, others follow the temples.
  function hairline(start:number,n:number,bind:Binding,short:boolean,layered:boolean){
    for(let i=0;i<108;i++){
      const col=(i+.96*random())*n/108
      const a=tau*col/n
      const height=(.0005+random()*(short?.0035:.0055))*(.35+.65*Math.abs(Math.sin(a)))
      const bend=(random()-.5)*.009
      const width=.0003+.00056*random()
      const tint=i%5===1?root:i%3===0?shade:base
      const offset=1000*random()
      // The fringe already conceals this part of the scalp.
      if(layered&&Math.cos(a)<-.46)continue
      const first=k.p.length
      k.patch(bind,1,4,(u,t)=>{
        if(!u){
          frame(start,n,col,1)
          const fall=1-t
          normal.set(Math.sin(a),0,Math.cos(a))
          point.addScaledVector(across,bend*fall*(.34+.66*fall))
          point.addScaledVector(normal,.00155*Math.sin(t*Math.PI)-.0036*fall*fall-.0016*t)
          point.y+=.008*t-height*fall
          if(Math.abs(Math.sin(a))>.7)point.z+=.003*fall
        }
        const x=(2*u-1)*width*(.04+Math.sin(Math.PI*t)**.73)
        flow(offset+u,t)
        return [point.x+across.x*x,point.y+across.y*x,point.z+across.z*x,tint,.71+.24*t]
      },true)
      tangents(first,2)
    }
  }
  // The thin, broken strip at the part exposes skin between shadowed
  // roots. It lies on the same profile as both sides of the part.
  function part(bind:Binding,profile:(t:number)=>number[][]){
    k.patch(bind,2,24,(u,t)=>{
      const q=.014+.93*t
      const [x,y,z]=profile(q)[0]
      const width=(.00086+.00022*Math.sin(49*t))*(.04+Math.sin(t*Math.PI)**.68)
      const theta=q*1.48
      return [x+(2*u-1)*width+.00024*Math.sin(t*27),y+.00049*Math.sin(theta),
        z-.00049*Math.cos(theta),u===.5?root:shade,.96+.15*Math.sin(t*39)]
    })
  }
  // The fitted scalp has a second UV chart. Its meridians run over the
  // crown and down behind the ears, unlike the rings of the base mesh.
  function meridian(i:number,u:number,t:number,x:number,y:number,z:number,edge:number){
    along.set(x,y,z).normalize()
    k.hairFlow[i]=u+8000
    k.hairFlow[i+1]=t
    k.hairFlow[i+2]=pack(along.x)+128*pack(along.y)+16384*pack(along.z)+(2+edge)*2097152
  }
  return {lay,layer,hairline,part,wisps,card,taper,curls,fray,bundle,meridian}
}
