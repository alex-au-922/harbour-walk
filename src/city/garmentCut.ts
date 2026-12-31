import type {Appearance} from '../avatar.ts'
import type {Pattern,Look} from './personShape.ts'

type Skin=number|[number,number,number]
type Bind=(x:number,y:number,z:number)=>Skin
type Row=[height:number,width:number,depth:number,shade?:number,shift?:number]
type Point=[number,number,number]
const tau=2*Math.PI
const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const bell=(u:number)=>Math.exp(-u*u)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const curve=(x:number)=>Math.sign(x)*Math.abs(x)**.86

export function joinRings(k:Pattern,a:number[],b:number[]){
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length
    if(a[i]<0||a[j]<0||b[i]<0||b[j]<0)continue
    k.ix.push(a[i],a[j],b[i],b[i],a[j],b[j])
  }
}

// A single piece of cloth from one wrist to the other. Cut a four-by-four
// opening in each side of the torso. Its sixteen boundary vertices are the
// last ring of the sleeve, so even an overhead pose cannot pull it apart.
export function cut(k:Pattern,look:Look,a:Appearance,colour:number,contrast:number,hem:number,bind:Bind,
                    arm:(side:number)=>number,shoulder:number,elbow:number,wrist:number,detail:number){
  const quilt=look==='parka'&&a.tailoring===1,varsity=look==='jacket'&&a.tailoring===1
  const winter=a.tailoring===3,knit=winter&&look==='jacket'
  const long=look==='coat',puff=look==='parka'&&!quilt&&!winter,fine=detail>0
  const cloth=long||varsity?2:1,bag=look==='jacket'&&!a.tailoring
  const width=long?(winter?.179:.17):puff?.19:.183
  const sweep=a.tailoring===1||winter?.21:.198
  const rows:Row[]=long?[
    [hem,sweep,.161,.71,.006],[hem+.009,sweep,.164,.96,.006],
    [.775,.191,.154,1,.007],[.892,.174,.139,1,.005],[.962,.156,.124,.93],
    [1.019,.14,.111,.71],[1.045,.14,.111,.8],[1.066,.14,.111,.73],
    [1.081,.146,.118,.98],[1.129,.15,.121],[1.188,.158,.128,1,-.004],
  ]:puff?[
    [hem,.185,.143,.62,.005],[hem+.016,.19,.148,.84,.005],[.844,.194,.152,.89,.005],
    [.92,.191,.15],[1,.18,.137],[1.08,.17,.131],[1.158,.176,.139],
  ]:[
    [hem,.173,.128,.55,.005],[hem+.008,.181,.135,.8,.005],[hem+.034,.18,.134,.92,.005],
    [.881,.18,.134,.65,.005],[.893,.185,.14,1.04,.005],[.929,.179,.136,.95,.003],
    [.985,.162,.122],[1.047,.151,.111],[1.116,.158,.118],[1.179,.169,.127,1,-.002],
  ]
  if(long&&(a.tailoring===1||winter)){
    // A straight overcoat falls from the chest without drawing in at a belt.
    for(const row of rows){
      const ease=bell((row[0]-1.045)/.1)
      row[1]+=.018*ease
      row[2]+=.011*ease
      row[3]=1
    }
  }
  rows.push([1.228,width-.007,puff?.145:long?.13:.129,1,-.003])
  if(puff){
    // Recess the stitch lines between lofted down channels.
    for(let i=rows.length-1;i>=3;i--){
      const [y,w,d]=rows[i],half=(y+rows[i-1][0])*.5
      const radius=(w+rows[i-1][1])*.5,depth=(d+rows[i-1][2])*.5
      rows.splice(i,1,[half,radius+.007,depth+.009,1.055],[y-.011,w+.004,d+.004,1],
        [y,w-.003,d-.005,.5],[y+.008,w+.003,d+.003,.94])
    }
  }else if(fine){
    const insert=(y:number,w:number,d:number,light:number)=>rows.splice(rows.findIndex(r=>r[0]>y),0,[y,w,d,light])
    if(long){
      insert(.695,(.191+sweep)*.5,.159,1)
      insert(.847,.186,.148,1)
      insert(.995,.147,.117,.98)
      insert(1.102,.148,.12,.94)
    }else{
      insert(.917,.184,.141,1)
      insert(.944,.173,.129,.93)
      insert(.96,.171,.128,1)
      insert(1.013,.155,.116,.94)
      insert(1.08,.154,.116,1.02)
      insert(1.133,.16,.119,.95)
    }
    insert(1.207,width-.01,.13,1)
  }
  if(winter&&!long){
    // Ease at the waist and a folded hem. Keep the rib below the folds.
    for(const row of rows){
      const ease=bell((row[0]-1.032)/.122)
      row[1]+=(knit?.012:.016)*ease
      row[2]+=(knit?.008:.011)*ease
    }
    if(knit)rows.splice(1,3,[hem+.01,.175,.13,.89,.005],[.886,.177,.13,.93,.005],
      [.887,.177,.13,.73,.005],[.89,.182,.137,.82,.005])
  }
  // Knit the stripes directly into the rib. A separate band would
  // float away from the waistband as the leg lifts.
  if(varsity){
    rows.splice(2,1,...[.009,.016,.017,.024,.025,.032,.033]
      .map((rise):Row=>[hem+rise,.181,.135,.91,.005]))
  }else if(puff&&a.tailoring===2){
    const [y,w,d,,z]=rows[1]
    rows.splice(2,0,[y+.003,w,d,.88,z])
  }
  // The elastic hem pulls the windbreaker into soft diagonal gathers.
  // Even the walking mesh has a tucked row and a folded lip above it.
  if(bag&&!fine)rows.splice(6,0,[.951,.176,.131,1.06],[.964,.168,.124,.81])
  const base=rows.length-1
  rows.push([1.272,width,puff?.15:.128,1,-.004],[1.324,width+.001,puff?.141:.121,puff?.9:1,-.001],
    [1.371,width-.003,puff?.123:.109],[1.399,width-.012,puff?.103:.097,.94,.002],
    [1.42,.117,.083,.83,.004],[1.435,.075,.067,.61,.005])
  const n=(detail>=2?40:fine?28:20)+(long?4:0),q=n/4
  const rings:number[][]=[],positions=k.p
  const bands:{low:number,high:number,start:number,end:number}[]=[]
  let prevLow=0,prevHigh=0
  const centreBack=long&&!winter
  for(let j=0;j<rows.length;j++){
    const welt=varsity?(j===2||j===3||j===6||j===7):puff&&a.tailoring===2&&j<2
    k.fabric=welt||varsity&&j<=9||quilt&&j<=3||knit&&j<=3?3:cloth
    const [y,w,d,light=1,shift=0]=rows[j],v=j-base,ring:number[]=[]
    let low=Infinity,high=-Infinity
    for(let i=0;i<n;i++){
      const s=i<2*q?1:-1,offset=(i-(s===1?q:3*q))*s,edge=Math.abs(offset)
      if(v>0&&v<4&&edge<2){ring.push(-1);continue}
      const arc=v>=0&&v<=4?[.516,.59,.658,.64,.495][v]:.58
      // A kick pulls the two front panels in opposite directions. Keep
      // a narrow pleat over the centre instead of stretching one large
      // triangle from a raised thigh to the opposite leg.
      const line=offset>0&&edge>2?clamp((.985-y)/(long?.177:.074)):0
      const fraction=(edge-2)/(q-2)
      const foldLine=edge===q?1:(edge-2)*(long?.919:.976)/(q-3)
      const angle=edge<=2?arc*edge*.5:mix(arc,tau*.25,mix(fraction,foldLine,line))
      const side=curve(Math.cos(angle)),face=-curve(Math.sin(angle))*Math.sign(offset||1)
      const phase=angle*s+Math.sign(offset)*.66
      const gather=Math.sin(13*phase+9*y+.72*Math.sin(28*y))
      const pull=bell((y-(long?1.04:.917))/(long?.143:.123))
      const crease=bell((side-.67)/.26)*Math.sin(59*y+9*phase+.6*s)
      // Cut the waist on the bias. Leave a flat grain down the zipper,
      // with gentle vertical pleats released below the belted coat.
      const pleat=long?.74*clamp((.993-y)/.31)*Math.cos(11*angle-.38):0
      const fold=(puff?.002:long?.0021:.0045)*(gather*(.31+pull)+.98*crease)+.0065*pleat
      let x=s*(w+fold)*side,z=shift+(d+fold)*face
      let h=y+.003*side*Math.sin(4*phase+8*y)*clamp((1.4-y)*9)
      let value=light*(1+.035*gather+.045*crease+.05*pull*gather+.125*pleat)
      const rear=clamp(face*1.8)
      if(bag&&rear){
        // Tension spreads diagonally from the strap and the elasticated
        // seam. Keep the chest unchanged where the hand closes on the sling.
        const waist=bell((y-.967)/.086)*rear
        const bias=x-.012+.674*(y-1.17)
        const strap=bell(bias/.032)*rear*bell((y-1.196)/.18)
        const drape=bell((bias+.05)/.058)*bell((y-1.196)/.13)*rear
        const tuck=bell((y-.964)/.008)-.68*bell((y-.95)/.01)
        h+=waist*(.16*x+.013*Math.sin(18*x+.4))+.006*drape
        z+=waist*(.004*gather-.006*tuck)+.006*drape-.003*strap
        value*=1+waist*(.094*gather-.114*tuck)+.069*drape-.23*strap
      }
      if(long){
        // A wool skirt hangs in broad flutes, gathered by the belt.
        // Darts run towards the shoulder blades and die into the yoke.
        const pleats=rear*clamp((1.01-y)/.31)
        const dart=bell((Math.abs(x)-.069-(y-1.08)*.197)/.026)
        const belt=rear*bell((y-1.054)/.168)*(a.tailoring===1||winter?.31:1)
        const relief=pleats*(.0065*Math.cos(13*angle+.36*s)+.004*pleat)-.0055*dart*belt
        z+=relief
        value*=1+18*relief-.081*dart*belt
        if(j===1){z+=face*.0018;value*=1.08}
      }
      if(puff&&v<=0){
        const channel=clamp((y-hem)/.082)
        h+=channel*clamp((1.228-y)/.081)*side**2*(.031-.006*Math.sin(y*39))
        // A loaded baffle droops between the side seams. Puckering
        // concentrates at the stitches instead of crossing the whole panel.
        const stitch=light<.6?1:.22
        const pucker=Math.sin(26*x+9*y)+.42*Math.cos(38*x-19*y)
        h+=rear*channel*(.0026*pucker-.005*face*face)
        z+=rear*channel*(.0025*pucker*stitch+.0018*crease)
        value*=1+.071*stitch*pucker
        if(face<0)z=mix(z,-.142+.008*bell((y-1.067)/.086),bell(x/.042)*channel)
      }
      if(v>=0&&v<=4&&edge<=2){
        // The upper shoulder falls away from the collar while the lower
        // edge follows the armpit. Keep the crown broad and softly sloped.
        const seam=[.801,.77,.789,.833,.9][v]*width
        x=s*(seam+(v===0?.017:.009)*(1-edge*.5))
        h=y+(v===0?.008*edge*edge-.015:v===4?.001-.005*edge:0)
        value*=v===0?.58:v===1?.72:v===2?.83:.92
      }else if(v<0){
        x-=s*.013*clamp((side-.63)/.37)*bell((y-1.214)/.044)
      }
      const underarm=clamp((side-.57)/.4)*bell((y-1.182)/.182)
      const neck=bell((y-1.423)/.047)*bell(x/.105)
      value*=1-.3*underarm-.28*neck
      if(bag){
        const strap=.019-(y-1.17)*.787
        value*=1-.32*bell((x-strap-.005)/.036)
      }
      if(long&&!winter&&z<0&&y>1.13){
        const lapel=(y-1.125)*.51
        value*=1-.35*bell((Math.abs(x)-lapel)/.021)
      }
      if((puff||quilt)&&z<0&&y>1.04)value*=1-.31*bell((x+.06)/.057)-.23*bell((y-1.36)/.055)
      if((puff||varsity)&&z<0)value*=1-.31*bell((Math.abs(x)-.034)/.018)
      // Light tension in the side panels follows a raised arm. The front
      // centre and neck stay on the spine, keeping fasteners undistorted.
      const tension=clamp((y-1.1)/.15)*clamp((1.413-y)/.085)*clamp((Math.abs(x)-.092)/.068)
      const gusset=bell((y-1.231)/.052)*clamp((side-.787)/.213)
      const joint:Skin=tension>.005?[1,arm(s>0?1:0),(.103+.24*gusset)*tension]:bind(x,h,z)
      low=Math.min(low,h)
      high=Math.max(high,h)
      ring.push(k.v(joint,welt?contrast:colour,x,h,z,value))
    }
    if(centreBack){
      // Stitch a real inverted centre seam into every ring, widening the
      // overlap towards the vent. A separate strip bridged the moving
      // folds and disappeared into the coat below the waist.
      const id=ring[0],p=id*3,vent=clamp((.889-y)/.3)
      const lip=(s:number)=>{
        const next=ring[s>0?1:n-1]*3
        const x=s*(.0036+.008*vent)
        const t=x/positions[next]
        const z=mix(positions[p+2],positions[next+2],t)+(s>0?.0019:.0006)*(1+.62*vent)
        const h=mix(positions[p+1],positions[next+1],t)
        return k.v(bind(x,h,z),colour,x,h,z,light*(s>0?1.105:.915))
      }
      const left=lip(-1),right=lip(1)
      ring.splice(1,0,right)
      ring.push(left)
      positions[p+2]-=.0012+.004*vent
      for(let i=0;i<3;i++)k.rgb[p+i]*=.58-.23*vent
    }
    if(j){
      const start=k.ix.length
      joinRings(k,rings[j-1],ring)
      bands.push({low:Math.min(low,prevLow),high:Math.max(high,prevHigh),start,end:k.ix.length})
    }
    prevLow=low
    prevHigh=high
    rings.push(ring)
  }
  for(let i=1;i<rings[0].length-1;i++){
    const bottom=rings[0],top=rings[rings.length-1]
    k.ix.push(bottom[0],bottom[i+1],bottom[i],top[0],top[i],top[i+1])
  }

  for(const s of [-1,1]){
    const centre=(s===1?q:3*q)+(centreBack?1:0),upper=arm(s>0?1:0)
    const seam=Array.from({length:16},(_,i)=>{
      const t=(16+i*s)%16
      const row=Math.max(0,Math.min(4,t<=6?2+t:t<=14?10-t:t-14))
      const side=Math.max(-2,Math.min(2,t<8?t-4:12-t))
      return rings[base+row][centre+s*side]
    })
    sleeve(k,seam,s,shoulder,elbow,wrist,upper,look,a,colour,contrast,detail)
  }

  // Sample the actual triangles, including folds, to set pocket welts,
  // turnbacks and leather straps on the cloth. Test only the bands of
  // triangles crossing this height, including any overlapping folds.
  function at(x:number,y:number,offset=0,back=false):Point{
    let depth=0
    for(const band of bands)if(y>=band.low&&y<=band.high)for(let i=band.start;i<band.end;i+=3){
      const a=3*k.ix[i],b=3*k.ix[i+1],c=3*k.ix[i+2]
      const h=positions[a+1],j=positions[b+1],l=positions[c+1]
      if(y<Math.min(h,j,l)||y>Math.max(h,j,l))continue
      const u=positions[a],v=positions[b],w=positions[c]
      if(x<Math.min(u,v,w)||x>Math.max(u,v,w))continue
      const det=(v-u)*(l-h)-(w-u)*(j-h)
      if(Math.abs(det)<1e-9)continue
      const f=((x-u)*(l-h)-(w-u)*(y-h))/det,g=((v-u)*(y-h)-(x-u)*(j-h))/det
      if(f<-.00001||g<-.00001||f+g>1.00001)continue
      const z=positions[a+2]*(1-f-g)+positions[b+2]*f+positions[c+2]*g
      depth=back?Math.max(depth,z):Math.min(depth,z)
    }
    return [x,y,depth+(back?offset:-offset)]
  }
  return {at,heights:rows.slice(0,-2).map(row=>row[0])}
}

function sleeve(k:Pattern,seam:number[],s:number,shoulder:number,elbow:number,wrist:number,upper:number,
                look:Look,a:Appearance,colour:number,contrast:number,detail:number){
  const varsity=look==='jacket'&&a.tailoring===1,track=look==='jacket'&&a.tailoring===2
  const winter=a.tailoring===3,shearling=winter&&look==='parka'
  const puff=look==='parka'&&a.tailoring!==1&&!winter,long=look==='coat',fine=detail>0
  // Leave room for the knit beneath the wool. The folded cuff still
  // tapers to the wrist independently of the broad upper sleeve.
  const r=long?(winter?.053:.051):winter?.052:puff?.055:varsity?.05:.047
  const x=s*shoulder,lower=upper+1
  const fabric=varsity?contrast:colour
  const cuff=shearling?0xf4e7d1:puff&&a.tailoring===2?contrast:colour
  // Radius, value and bias of the cross-grain folds. The elbow has one
  // continuous skin with a few tight rows at the inside of the bend.
  const rows:Row[]=[
    [wrist+.018,.45,.43,.31],[wrist+.004,.69,.70,.52],[wrist+.006,.785,.805,.83],
    [wrist+(long?.029:.023),.84,.86,.83],[wrist+(long?.033:.027),.825,.855,.6],
    [.866,.94,.971,.99,.003],[.905,.931,1,.96,-.005],[.959,.95,1.03,.99,.007],
    [1.009,1,1.058,1,.008],[1.044,.999,1.032,.978,-.001],
    [elbow-.019,1.018,1.064,1,.008],[elbow,1.025,1.078,.99,.011],
    [elbow+.025,1.021,1.068,.985,.004],[1.141,1.023,1.105,1,.009],
    [1.19,1.046,1.117,1,.006],
  ]
  if(fine){
    rows.splice(6,0,[.877,.958,.997,1.03,.006],[.889,.933,.965,.91,.001])
    rows.splice(10,0,[.977,.994,1.063,1.03,.005],[.992,.979,1.037,.936,.006])
    rows.splice(13,0,[1.029,1.011,1.056,1.021,-.005])
    rows.splice(16,0,[elbow-.01,1.015,1.059,.985,.009])
    rows.splice(rows.length-2,0,[1.123,1.017,1.075,.984,.006])
  }
  if(!fine&&puff)rows.splice(9,1)
  if(puff){
    // Carry the down channels around the forearm. Pinch the shell at the
    // seam and leave enough fill either side to round over the triceps.
    if(fine)rows.splice(rows.findIndex(row=>row[0]===1.029),2)
    for(const y of [.935,1.033,1.177]){
      const j=rows.findIndex(row=>row[0]>y)
      rows.splice(j,0,[y-.009,1.028,1.105,1.03],[y,.945,.982,.52],[y+.009,1.029,1.104,.98])
    }
  }
  if(varsity){
    rows.splice(3,3,...[.011,.012,.02,.021,.03,.031,.039,.04,.048,.049]
      .map((rise):Row=>[wrist+rise,.823,.849,.88]))
  }
  if(winter&&!long){
    const size=shearling?1.04:.77
    rows.splice(2,4,[wrist+.007,size-.04,size,.8],[wrist+.013,size,size+.04,1.1],
      [wrist+.049,size,size+.04,1],[wrist+.052,size-.01,size+.02,.75],
      [wrist+.054,.87,.91,.64])
  }
  if(track){
    // Two parallel bands high on the sleeve, with a fine change of
    // colour across one millimetre of cloth at each edge.
    rows.pop()
    for(const y of [1.144,1.145,1.166,1.167,1.188,1.189,1.21,1.211])
      rows.push([y,1.04,1.114,1,-.005])
  }
  let last:number[]=[]
  const start=k.p.length
  for(let j=0;j<rows.length;j++){
    const [y,w,d,l=1,skew=0]=rows[j],ring:number[]=[]
    const cuffRow=j<=(varsity?11:winter&&!long?5:4)
    const band=varsity&&(j===4||j===5||j===8||j===9)||track&&(y===1.145||y===1.166||y===1.189||y===1.21)
    const dye=band?contrast:cuffRow?cuff:fabric
    const tab=long&&a.tailoring===2&&j>=2&&j<=3
    k.fabric=cuffRow&&!long?(shearling?2:3):long?2:varsity?4:1
    for(let i=0;i<16;i++){
      const angle=tau*i/16,side=s*Math.sin(angle),back=Math.cos(angle)
      const inside=clamp(-back-.15),pinch=bell((y-elbow)/.057)
      const h=y+skew*(.64*side-.35*back)+.0017*side*Math.sin(7*y)+pinch*(.022*s*side+.009*back)
      const fold=Math.sin(4*angle+12*h+s)*.55+Math.sin(7*angle-9*h)*.45
      const gathers=.0034*inside*pinch*Math.sin(142*y+4*side+.9*s)
      // Press a fold into the crook, let it splay toward the outside
      // elbow and soften it on the heavier wool. Cuffs turn back under.
      const outside=clamp(side+.35)*bell((y-1.018)/.137)
      const elbowFold=Math.sin(69*y+2.3*s*back+.4)*outside
      const tension=(long?.48:puff?.32:.64)*elbowFold
      const wrinkle=cuffRow?0:fold*.0035*(1+inside*pinch)+gathers+.0057*tension
      const turn=bell((y-.889)/.042),taper=.91+.11*ease(.908,1.196,y)
      // Extra ease on the outside of a bent elbow compensates for the
      // volume lost where the upper and lower sleeve weights overlap.
      const easeAtElbow=long?.097-.049*inside:-.072*inside
      const radius=(1+easeAtElbow*pinch)*(1+(long?.035:.085)*turn)*taper*(tab?1.126:1)
      const dx=(r*w*radius+wrinkle)*Math.sin(angle)-s*(long?.005:.008)*bell((y-1.136)/.156)
      const dz=(r*d*radius+wrinkle)*back+.003*pinch-.002*inside
      const turned=!varsity&&(!winter||long)
      const lip=turned&&j===2?1.13:turned&&j===4?.76:1
      const ao=lip*(1-.21*clamp(-side)*clamp((y-.904)*3.35)-.1*inside*pinch+18*gathers+.13*tension)
      const blend=clamp(.5+(h-elbow)/(.087-.036*inside))
      const bind:Skin=blend===0?lower:blend===1?upper:[lower,upper,blend*blend*(3-2*blend)]
      const cuffBind:Skin=j<3?[lower,lower+1,j===0?.39:.18]:bind
      ring.push(k.v(cuffBind,dye,x+dx,h,dz,l*ao*(1+(cuffRow?.013:.051)*fold)*(tab?1.34:1)))
    }
    if(last.length)joinRings(k,last,ring)
    else for(let i=1;i<15;i++)k.ix.push(ring[0],ring[i+1],ring[i])
    last=ring
  }
  // Shape the sleeve head around the deltoid. The inside seam descends
  // much further than the crown, with room to unfold when reaching up.
  const head=fine?[.21,.42,.586,.7,.803,.91]:long?[.28,.536,.718,.89]:[.29,.59,.829]
  if(varsity)head.push(.992)
  for(const t of head){
    const ring:number[]=[]
    for(let i=0;i<16;i++){
      const angle=tau*i/16,side=s*Math.sin(angle),back=Math.cos(angle)
      const p=3*seam[i],crown=clamp(side),inner=clamp(-side)
      const bow=Math.sin(Math.PI*t),arc=t**(1.6+2.53*crown)
      const dx=s*(shoulder-(long?.005:.007)+r*1.086*side)
      const h=mix(track?1.211:1.19,k.p[p+1],t)+.022*bow*crown
      const xx=mix(dx,k.p[p],arc)-s*bow*(.004*crown+.003*inner)
      const z=mix(back*r*1.125,k.p[p+2],t)+(.01+.002*s*side)*bow*back
      const spine=mix(clamp((t-.262)/.791)**1.285,.675*t**1.31,inner)
      // A set-in sleeve rounds over the shoulder. Gather the cloth
      // below the cap, fading the diagonal fold into the armhole.
      const pinch=.004*bow*Math.sin(10*t+3*angle*s)*clamp(-back)
      const value=(1-.49*inner)*(1-.185*t**5)*(1+28*pinch+.023*Math.sin(4*angle+7*t))
      ring.push(k.v([upper,1,spine],fabric,xx,h,z-pinch,value))
    }
    joinRings(k,last,ring)
    last=ring
  }
  joinRings(k,last,seam)
  if(long){
    // Sample the cuff itself. Share its skin weights so the button stays
    // sewn on when the wrist turns out to make a peace sign.
    k.fabric=0
    const id=start+3*(32+(s>0?5:11))
    const centre=(axis:number)=>(k.p[id+axis]+k.p[id+48+axis])*.5
    k.oval([lower,lower+1,.09],a.tailoring===0?0x50322a:0x373337,centre(0)+s*.001,centre(1),centre(2)-.001,.004,.006,.006,7,3)
  }
}

function ease(low:number,high:number,v:number){
  const t=clamp((v-low)/(high-low))
  return t*t*(3-2*t)
}

// Fit the completed pattern in bind space. Applying the same continuous
// adjustment to the shell, lining, belt and fasteners keeps them together.
// The original fitted coat and the padded parka have different ease.
export function fitBody(k:Pattern,look:Look,body:1|2,face:number,head:number,dressed:number,
                        shoulder:number,fitted:number,hip:number,arm:(i:number)=>number){
  const male=body===1,long=look==='coat',puff=look==='parka'
  const waist=male?(long?1.108:1.023):(long?.918:puff?.897:.874)
  const rib=male?(long?1.104:puff?1.031:1.049):(long?.942:puff?.901:.894)
  const collar=male?1.074:.942
  const offset=fitted-shoulder,p=k.p
  // Only the neck vertices influenced by the spine change. Leave jaw,
  // facial features, hair, headwear and their control attributes alone.
  for(let i=0;i<face;i++){
    const j=i*3,y=p[j+1]
    if(y>1.515||!(k.ids[i*4]===1||k.ids[i*4+1]===1))continue
    const w=1-ease(1.457,1.515,y)
    p[j]*=1+(male?.102:-.081)*w
    p[j+2]*=1+(male?.066:-.048)*w
  }
  for(let i=head;i<p.length/3;i++){
    const j=3*i,x=p[j],y=p[j+1],z=p[j+2],side=x<0?-1:1
    const bone=k.ids[4*i],joint=bone-arm(bone>=arm(1)?1:0)
    const sleeve=joint>=0&&joint<2
    if(joint>=2&&joint<12){
      // Move the complete hand and all finger joints with their new pivot.
      p[j]+=side*offset
      continue
    }
    if(i>=dressed){
      // Relax over the calf, tuck behind the knee and blend up to the
      // seat. Keep the bones and the shoe and boot geometry fixed.
      if(y<.236)continue
      const taper=ease(.236,.315,y)*(1-ease(.54,.736,y))
      const knee=bell((y-.458)/.072),seat=ease(.56,.814,y)
      const fit=male?.006-.041*knee:-.088-.066*knee
      p[j]=x+(x-side*hip)*fit*taper+x*(male?-.013:.074)*seat
      p[j+2]=z*(1+fit*.78*taper+seat*(male?.014:.061))+(male?0:.005)*seat+.003*knee
      continue
    }
    const belt=ease(.89,1.056,y),chest=ease(1.066,1.264,y),top=ease(1.277,1.384,y)
    const neck=ease(1.372,1.446,y)*(1-ease(.074,.147,Math.abs(x)))
    const hips=male?mix(.942,.989,ease(.68,.865,y)):mix(1.049,1.073,ease(.68,.865,y))
    const upper=mix(rib,fitted/shoulder,top)
    const width=mix(mix(mix(hips,waist,belt),upper,chest),collar,neck)
    const front=ease(.015,.112,-z)
    const seat=male?1.016:mix(1.085,.985,front)
    const depth=mix(mix(mix(seat,male?1.059:.907,belt),male?1.071:.946,chest),collar,neck)
    // Winter fabrics bridge the sternum, with a single soft front curve.
    // Give the heavier down shell less change in its surface relief.
    const drape=male?.009*bell((y-1.267)/.083):
      (puff?.027:.034)*bell((y-1.225)/.086)*(.82+.18*bell((Math.abs(x)-.068)/.061))
    const rise=(male?.008:-.009)*bell((y-1.374)/.068)*ease(.072,.166,Math.abs(x))
    const tx=x*width,tz=z*depth-front*drape
    if(sleeve){
      // Blend along the same boundary used to skin the sleeve head.
      const spine=k.ids[4*i+1]===1?k.weights[4*i+1]/255:0
      const muscle=ease(.843,1.228,y)
      const size=male?1.031+.063*muscle:long?.989+.013*muscle:.956-.061*muscle
      p[j]=mix(side*fitted+(x-side*shoulder)*size,tx,spine)
      p[j+2]=mix(z*size,tz,spine)
    }else{
      p[j]=tx
      p[j+2]=tz
    }
    p[j+1]=y+rise
  }
}
