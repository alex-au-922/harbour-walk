import * as T from 'three'
import type { Atlas } from './atlas.ts'
import type { Light } from './weather'
import { barriers } from './barriers.ts'
import { deckRails, upper } from './deck.ts'
import { gangway, pierEnd, pierPosts, pierWorld, pierYaw } from './pierPassage.ts'
import { shoreLines } from './shoreRails.ts'
import { arc, Decorations, frame, turn, winterMaterials, type Point } from './christmasLights.ts'
import { bow, christmasTree, platformSides, star } from './christmasTree.ts'

const gold=0xf6ab44,cream=0xffe09a,pine=0x173d2d,red=0xd52139

// Fold a narrow gilded hem around the loops and down each forked tail.
function ribbon(d:Decorations,p:Point,yaw:number,size:number){
  bow(d,p,yaw,size)
  const at=frame(p,yaw,size)
  for(const s of [-1,1]){
    const hem=(x:number,y:number,z:number)=>at(s*x,y,z+.008)
    const a=hem(.82,-.085,.17),b=hem(.79,.21,.25),c=hem(.624,.335,.147)
    const l=hem(.77,-.078,.179),m=hem(.74,.196,.253),n=hem(.584,.31,.16)
    d.quad(a,b,m,l,gold,172)
    d.quad(b,c,n,m,cream,194)
    d.quad(c,hem(.05,.07,.02),hem(.064,.056,.059),n,gold,171)
    d.quad(hem(.225,-.026,.022),hem(.639,-.58,.11),hem(.596,-.565,.11),hem(.2,-.032,.022),gold,172)
  }
}

// Tilt a pair of flared brass bells away from the knot. The dark mouth
// and the clapper are visible from the lower promenade as well.
function bells(d:Decorations,p:Point,yaw:number,size:number){
  const at=frame(p,yaw,size)
  for(const s of [-1,1]){
    const ring=(a:number,r:number,h:number)=>{
      const x=Math.sin(a)*r
      return at(s*(.24+x*.93+h*.37),x*.37-h*.93,Math.cos(a)*r)
    }
    const lip=ring(0,0,.39)
    for(let j=0;j<7;j++){
      const a=j*turn/7,b=(j+1)*turn/7
      d.tri(ring(0,0,0),ring(a,.161,.127),ring(b,.161,.127),cream,166)
      d.quad(ring(a,.161,.127),ring(b,.161,.127),ring(b,.174,.31),ring(a,.174,.31),gold,151)
      d.quad(ring(a,.174,.31),ring(b,.174,.31),ring(b,.239,.39),ring(a,.239,.39),cream,204)
      d.tri(lip,ring(a,.239,.39),ring(b,.239,.39),0x743716,92)
    }
    d.orb(ring(0,0,.428),size*.067,gold,5)
    d.bulb(ring(0,.202,.35),size*.38,cream)
  }
}

function wreath(d:Decorations,p:Point,r:number,yaw:number){
  const at=frame(p,yaw,r)
  const ring=(a:number,w:number,z:number)=>at(Math.sin(a)*w,Math.cos(a)*w,z)
  d.tube(arc(32,t=>ring(t*turn,1,0)),r*.123,pine,0,6)
  // Tuck each stem under its neighbour. Alternate the lean and roll so
  // the ring keeps a broken edge when seen from either end of the rail.
  for(let j=0;j<68;j++){
    const a=turn*j/68,s=j%2?1:-1
    const tip=a+.34+.041*Math.cos(j*1.3)
    const z=.168+.051*Math.sin(j*1.72)
    const lift=.075*s+.049*Math.sin(j*2.3)
    d.sprig(ring(a-.216,.805,.094),ring(a-.216,1.195,.112),
      ring(tip,1.212+lift,z-.068*s),ring(tip,.788+lift,z+.068*s),j,187+(j*47)%68)
    if(j%2)d.sprig(ring(a,.794,-.024),ring(a,1.199,-.054),
      ring(tip+.116,1.274,-.083),ring(tip+.116,.776,-.138),j+1,168+(j*13)%61)
  }
  for(let j=0;j<40;j++){
    const a=j*turn/40
    d.bulb(ring(a,1+.1*Math.cos(a*8),.235),r*.4,j%3?gold:cream)
    if(j%5===2)d.bauble(ring(a,1,.242),r*(j%2?.136:.117),j%2?red:gold)
  }
  d.tube([at(0,.86),at(0,.562)],.017*r,gold)
  star(d,at(0,0,.01),r*.609,yaw)
  if(r<1){
    ribbon(d,at(0,-.845,.23),yaw,r*.972)
    bells(d,at(0,-1.109,.37),yaw,r*.889)
  }else bow(d,at(0,-.845,.23),yaw,r*.879)
}

// Different end depths twist each spray above or below the binding.
function pineTips(d:Decorations,path:(t:number)=>Point,yaw:number,n:number,r:number){
  for(let j=0;j<n;j++){
    const t=(j+.5)/n,at=frame(path(t),yaw,r)
    const s=t<.5?-1:1,h=j%2?1:-1
    const reach=2.03+.19*Math.sin(j*4.1),slope=h*(.79+.28*Math.sin(j*2.05))
    const tip=1.11+.247*Math.cos(j*1.67)
    d.sprig(at(-1.82*s,-1.38,.64),at(-1.82*s,1.38,.82),
      at((reach-slope*.48)*s,1.44+slope,tip-.41*h),at((reach+slope*.48)*s,-1.44+slope,tip+.41*h),
      j,194+(j*19)%60)
  }
}

// Mount on the sea-facing rail posts, leaving the centre of the spawn view
// empty for the skyline. Swags stop either side of the four rescue rings.
function lookout(atlas:Atlas,add:(name:string,d:Decorations,reach:number)=>void){
  let d=new Decorations()
  const {a:[x,z],b:[u,v]}=deckRails[0]
  const span=Math.hypot(x-u,z-v),count=Math.ceil(span/1.85)
  const yaw=Math.atan2(v-z,x-u)
  const edge=frame([x,upper,z],yaw)
  const post=(i:number,h:number,off=0)=>edge(-span*i/count,h,off)
  const rings=[-10,-39,-73,-115]
  const mounts=barriers(atlas)
  for(let i=0;i<count;i++){
    if(i===24||i===46){
      add('Lookout Christmas wreaths',d,84)
      d=new Decorations()
    }
    if([2,8,14,19,25,32,37,43,49,56,61,66].includes(i)){
      d.tube([post(i,1.055),post(i,1.686)],.042,0x76512b,137,7)
      d.tube([post(i,1.11),post(i,1.19)],.065,gold,196,7)
      wreath(d,post(i,2.189),.542,yaw)
      const [a,,b]=post(i-.35,0),[c,,e]=post(i+.35,0)
      // Limit the extra camera and body collider to the actual top deck.
      mounts.span(a,b,upper,c,e,upper,.108,1.08,2.86)
    }
    if(rings.some(x=>Math.abs(post(i+.5,0)[0]-x)<span/(2*count)+.67))continue
    const swag=(t:number,offset=0)=>post(i+t,.999-1.15*t*(1-t),.084+offset)
    d.tube(arc(8,t=>swag(t)),.052,pine,0,4)
    pineTips(d,swag,yaw,20,.072)
    for(let j=0;j<16;j++){
      const t=j/16
      if(j%8===4){
        const p=swag(t,.109)
        p[1]-=.056
        d.bauble(p,j===4?.072:.064,j===4?red:gold)
      }
      else d.bulb(swag(t,.092),j%4?.225:.281,j%3?cream:gold)
    }
    if(i%2===0)ribbon(d,swag(0,.076),yaw,.293)
    else star(d,post(i+.5,.542,.151),.126,yaw)
  }
  add('Lookout Christmas wreaths',d,84)
}

// Miniature illuminated red-sail junks float along the margins of the two
// Clock Tower pools. Keep the long centre line clear for the clock reflection.
function harbourLanterns(){
  const d=new Decorations()
  for(const [x,z] of [[-9.95,-9.29],[-36.65,-32.31]]){
    const row=frame([x,4.3,z],-.71)
    for(const side of [-1,1]){
      const at=frame(row(side*7.3,0,side*2.39),-.71+(side===1?0:Math.PI),side===1?1:.76)
      const edge=(t:number,s:number)=>at((t-.5)*4.5,.37+.28*(2*t-1)**2,s*(.31+.045*Math.sin(t*Math.PI)))
      for(const s of [-1,1]){
        const lip=arc(18,t=>edge(t,s))
        d.tube(lip,.039,cream,233)
        lip.forEach((p,i)=>d.bulb(p,i%3?.235:.319))
        for(let i=0;i<18;i++){
          const keel=(j:number)=>at((j/18-.5)*3.12,-.046,s*.237)
          d.quad(keel(i),lip[i],lip[i+1],keel(i+1),0x8f182c,82)
        }
        d.quad(at(1.56*s,-.047,-.237),edge((s+1)/2,-1),edge((s+1)/2,1),at(1.56*s,-.047,.237),0xbe3728)
      }
      for(let i=0;i<18;i++){
        const t=i/18,u=(i+1)/18
        d.quad(edge(t,-1),edge(t,1),edge(u,1),edge(u,-1),i%2?0xba5532:0x97422a)
      }
      for(const [u,h,w] of [[-.99,1.62,.819],[.46,2.32,1.203],[1.58,1.5,.826]]){
        d.tube([at(u,.23),at(u,h+.149)],.031,gold,192)
        star(d,at(u,h+.207),.136,-.71)
        const sail=(t:number,s:number)=>at(u-s*w*(.571+.378*Math.sin(t*2.95)),
          h-(h-.553)*t-s*(.209-.14*t),.19*Math.sin(s*Math.PI)+.027*Math.sin(t*turn))
        for(let i=0;i<6;i++){
          const t=i/6,next=(i+1)/6
          for(let k=0;k<4;k++){
            d.quad(sail(t,k/4),sail(t,(k+1)/4),sail(next,(k+1)/4),sail(next,k/4),
              [0xbc1435,0xfa302d,0xfe4732,0xca1535][k],223)
          }
          d.tube(arc(4,s=>sail(t,s)),.016,cream,239,4)
          d.bulb(sail(t,1),.296)
        }
        d.tube(arc(6,t=>sail(t,1)),.011,gold,240,4)
      }
    }
    for(const s of [-1,1])for(let j=0;j<=66;j++){
      const u=(j-33)*.399
      const p=row(u,.045,s*(2.96+.135*Math.sin(j*.39)))
      d.bulb(p,j%4?.249:.495,j%4?0x70d9ff:gold)
      if(j%4===0)d.orb(p,.078,cream,6)
      else d.orb(p,.046,0x89ddea,4)
    }
  }
  return d
}

// Miniature red-sail junks on the outer eaves, echoing the lanterns in
// the clock tower pool. Keep a keel, a pair of gunwales and billowed sails
// so the pendant also reads edge-on when walking along the arcade.
function junkPendant(d:Decorations,p:Point,yaw:number){
  const at=frame(p,yaw)
  const rim=(i:number,s:number)=>{
    const u=i/2-1
    return at(u*.658,-.711+.118*u*u,s*.091*(1-u*u))
  }
  for(let i=0;i<4;i++){
    const keel=(j:number)=>at((j/2-1)*.51,-.807)
    for(const s of [-1,1])d.quad(keel(i),keel(i+1),rim(i+1,s),rim(i,s),s<0?0xac202e:0x95243a,142)
    if(i===0)d.tri(rim(0,1),rim(1,-1),rim(1,1),gold,148)
    else if(i===3)d.tri(rim(3,1),rim(3,-1),rim(4,1),gold,148)
    else d.quad(rim(i,1),rim(i,-1),rim(i+1,-1),rim(i+1,1),gold,148)
  }
  for(const s of [-1,1]){
    const rail=arc(4,t=>rim(t*4,s))
    d.tube(rail,.018,cream,220,3)
    for(const q of rail)d.bulb(q,.132,gold)
  }
  for(const [x,h,w] of [[-.31,.348,.239],[0,.56,.327],[.334,.387,.238]]){
    d.tube([at(x,-.72),at(x,x===0?0:h-.596)],.014,gold,149,3)
    const silk=(t:number,u:number)=>at(x+w*(u*(.692+.263*Math.sin(2.75*t))-.064),
      -.658+h*t-u*.055*t,.041*Math.sin(u*Math.PI)+.023*Math.sin(t*turn))
    for(let j=0;j<4;j++){
      const a=j/4,b=(j+1)/4,batten=b-.031
      for(const u of [0,.5]){
        d.quad(silk(a,u),silk(a,u+.5),silk(batten,u+.5),silk(batten,u),u?0xff3f39:0xcb1132,224)
        d.quad(silk(batten,u),silk(batten,u+.5),silk(b,u+.5),silk(b,u),0xffb249,201)
      }
    }
    d.bulb(silk(1,1),.17,gold)
  }
}

function pierDress(central:boolean){
  const d=new Decorations()
  const at=frame([847.4,0,-797.36],Math.PI-.397)
  const bay=(u:number,y:number,z:number):Point=>{
    const p=pierWorld(u,z)
    return [p.x,y,p.z]
  }
  function line(curve:Point[],r:number,tint=gold){
    d.tube(curve,r,tint,tint===pine?0:218,central?5:r<.026?3:4)
    curve.forEach((p,i)=>d.bulb([p[0],p[1]-r,p[2]],r*5+.214,i%4?cream:gold))
  }
  if(central){
    // The fanlight, lintels and clock match the measured pier in central.ts.
    const yaw=Math.PI-.397
    line(arc(80,t=>at(Math.cos(Math.PI*t)*4.21,12.21+Math.sin(Math.PI*t)*4.21,11.876)),.063)
    for(const side of [-1,1]){
      wreath(d,at(side*9.04,14.36,11.92),1.51,yaw)
      for(let j=0;j<4;j++){
        const u=side*(13.5+j*6.18)
        line(arc(27,t=>at(u+side*6.18*t,14.17-3.75*t*(1-t),10.62)),.104,pine)
        star(d,at(u+side*3.09,12.87,10.62),.527,yaw)
      }
    }
    line(arc(127,t=>at(26.91*t-13.455,17.583,11.854)),.049)
    for(let i=0;i<4;i++){
      const face=frame([847.4,25.28,-797.36],yaw+i*turn/4)
      line(arc(47,t=>face(1.628*Math.cos(turn*t),1.628*Math.sin(turn*t),2.195)),.044)
    }
  }else{
    // Swags follow the front edge of the awning above the arcade.
    const lip=(u:number,h:number)=>bay(u,h,14.064-(u+55.407)*1.6193/67.1096)
    for(let j=0;j<11;j++){
      const u=-55.407+j*6.1
      const swag=(t:number)=>lip(u+t*6.1,7.28-1.754*t*(1-t))
      line(arc(24,swag),.095,pine)
      pineTips(d,swag,pierYaw,32,.105)
      ribbon(d,swag(0),pierYaw,.497)
      for(const t of [.176,.824])d.bauble(frame(swag(t),pierYaw)(0,-.084,.129),.101,t<.5?gold:red)
      if(j%2===0)junkPendant(d,swag(.5),pierYaw)
      else star(d,lip(u+3.05,6.539),.337,pierYaw)
    }
    ribbon(d,lip(11.693,7.28),pierYaw,.497)
    for(const [u,v] of pierPosts){
      if(u===-3.77||u===8.25)wreath(d,bay(u,6.115,v+.297),.55,pierYaw)
    }
    // Keep the bilingual departure boards readable at standing height.
    for(const u of [-3.317,3.28]){
      wreath(d,bay(u,5.481,.176),.29,pierYaw)
      line(arc(9,t=>bay(u,5.784+.95*t,.181)),.019)
    }
    for(let j=-2;j<2;j++){
      const lintel=(t:number)=>bay((j+t)*3.05,7.025-.755*t*(1-t),.239)
      line(arc(16,lintel),.049,pine)
      pineTips(d,lintel,pierYaw,22,.058)
      ribbon(d,bay((j+.5)*3.05,6.885,.294),pierYaw,.286)
    }
    // Each span between existing gallery posts has its own shallow catenary.
    for(const side of [-1,1])for(let j=0;j<10;j++){
      const v=-8.8+(pierEnd+8.8)*j/10
      const pole=(t:number)=>v+(pierEnd+8.8)*t/10
      const string=arc(8,t=>bay(gangway(pole(t))+side*2.488,6.354-1.02*t*(1-t),pole(t)))
      line(string,.018)
      if(j%2===0)star(d,string[4],.138,pierYaw+Math.PI/2)
    }
    const eaves=[[35.03,15.08],[36.92,16.88],[37.88,17.33],[38.97,17.33],[43.7,14.96],
      [48.26,13.46],[53.14,12.72],[55.65,12.67],[60.65,13.22],[63.08,13.81],
      [65.43,14.61],[69.82,16.75],[73.65,19.48],[76.98,22.88]]
    for(let j=1;j<eaves.length;j++){
      const [x,z]=eaves[j-1],[u,v]=eaves[j]
      const yaw=Math.atan2(z-v,u-x)
      const swag=(t:number):Point=>[x+t*(u-x),7.18-1.14*t*(1-t),z+t*(v-z)+.138]
      const n=Math.ceil(Math.hypot(u-x,v-z)*4)
      line(arc(n,swag),.072,pine)
      pineTips(d,swag,yaw,n+3,.093)
      if(j>3){
        if(j%3===0)junkPendant(d,swag(.5),yaw)
        if(j%2===0)ribbon(d,[x,7.118,z+.202],yaw,.479)
        else star(d,[x,7.022,z+.192],.328,yaw)
      }
    }
  }
  return d
}

function quaySwag(d:Decorations,strand:(t:number)=>Point,yaw:number,i:number,size:number){
  const at=(t:number,h:number,front:number)=>frame(strand(t),yaw)(0,h,front)
  d.tube(arc(5,strand),.051,pine,0,4)
  for(let j=0;j<12;j++)if(j!==2&&j!==9){
    d.bulb(at((j+.5)/12,-.006,.077),j%3?.226:.283,j%3?cream:gold)
  }
  if(i%3===0&&size>1.05){
    ribbon(d,at(.5,.017,.076),yaw,.311)
    star(d,at(.5,-.218,.074),.179,yaw)
  }
  // Keep the silhouette, gilded bows and stars at a distance. Add the
  // smaller needles and ornaments to the near-only end of the same batch.
  return ()=>{
    pineTips(d,strand,yaw,19,.065)
    d.bauble(at(2.5/12,-.069,.089),.066,i%2?gold:red,7)
    d.bauble(at(9.5/12,-.062,.092),.059,i%2?red:gold,7)
    if(i%3===1&&size>1.05){
      d.bauble(at(.5,-.093,.089),.088,red)
      d.bulb(at(.5,-.107,.146),.129,0xff614b)
    }
  }
}

// Trace the survey handrails on both banks, including the rises of the
// Avenue of Stars deck. Nothing projects above the cap or covers an inset.
function promenade(atlas:Atlas,add:(name:string,d:Decorations,reach:number,reflect?:number,detail?:number)=>void){
  const guards=barriers(atlas)
  for(const {points,avenue,bridge} of shoreLines(atlas)){
    const [x,z]=points[0]
    const central=z< -500
    if(bridge&&!avenue||central&&x>1190)continue
    // Skip the inner rails behind the Avenue and the pier approaches.
    if(!central&&!avenue&&x<0&&x> -718)continue
    let run=new Decorations(),length=0,along=0,nextRing=32
    const fittings:(()=>void)[]=[]
    for(let i=1;i<points.length;i++){
      const [a,b,h]=points[i-1],[c,v,k]=points[i]
      const size=Math.hypot(c-a,v-b)
      // Count the full shore line, including undecorated approaches,
      // exactly as shoreRails does when it installs the rescue rings.
      along+=size
      if(!central&&along>nextRing&&!(avenue&&(b+v)/2<27.41)&&points.length-i>5&&Math.abs((a+c)/2)>132){
        nextRing+=58
        continue
      }
      if(central?a<515:!avenue&&a> -133)continue
      // I358461710903063A0 has a solid panel behind the timber cap.
      // Its land-facing skin sits 0.40–0.51 m inland of the survey edge.
      const solid=avenue&&v<=27.41
      const panel=a> -362?.54:.49
      const off=solid?-panel-(a> -362?.01:.026):-.095
      const strand=(t:number):Point=>[a+t*(c-a)-(v-b)*off/size,
        h+t*(k-h)+.933-.729*t*(1-t),b+t*(v-b)+(c-a)*off/size]
      if(solid){
        // Small return brackets meet the procedural posts even before
        // the survey mesh streams in. Keep feet clear of the actual panel.
        const [sx,sy,sz]=strand(0)
        run.tube([[a,h+.93,b],[sx,sy,sz]],.018,0xab7b44,99,4)
        guards.span(a,b,h,c,v,k,panel,.14,1.14)
      }
      const yaw=Math.atan2(v-b,a-c)
      if(central){
        const wire=arc(5,strand)
        for(let j=1;j<wire.length;j++){
          const [p,y,q]=wire[j-1],[r,w,s]=wire[j]
          run.quad([p,y-.014,q],[p,y+.014,q],[r,w+.014,s],[r,w-.014,s],gold,213)
        }
        for(let j=0;j<9;j++)run.bulb(strand(j/9),.265,j%4?cream:gold)
        if(i%3===0&&size>1.05){
          const [p,y,q]=strand(.5)
          star(run,[p,y-.126,q],.152,yaw)
        }
      }else fittings.push(quaySwag(run,strand,yaw,i,size))
      length+=size
      if((length>93&&(central||points.length-i>3))||i===points.length-1){
        if(central)add('Central quay garland',run,87)
        else{
          run.endSilhouette()
          for(const finish of fittings)finish()
          fittings.length=0
          add('Kowloon quay garland',run,87,0,72)
        }
        run=new Decorations();length=0
      }
    }
  }
}

// Amber light on the paving immediately outside the tree base. Follow the
// same terrain samples as foot contact. No new light or shadow-map pass.
function treeSpill(atlas:Atlas,x:number,z:number,r:number){
  const pos:number[]=[],rgb:number[]=[],indices:number[]=[]
  const n=platformSides*2
  for(let j=0;j<=8;j++)for(let i=0;i<n;i++){
    const a=turn*i/n,t=j/8,radius=r-.015+t*3.51
    const u=x+Math.sin(a)*radius,v=z+Math.cos(a)*radius
    const level=(1-t)**5*(.63+.35*Math.cos(a*24))
    pos.push(u,atlas.ground(u,v)+.019,v)
    rgb.push(level,level*.33,level*.073)
    const l=j*n+i,m=j*n+(i+1)%n
    if(j>0)indices.push(l-n,m-n,l,l,m-n,m)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setIndex(indices)
  const material=new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,
    side:T.DoubleSide,blending:T.AdditiveBlending})
  material.forceSinglePass=true
  const glow=new T.Mesh(geometry,material)
  glow.name='Central tree light on paving'
  return glow
}

export function christmasHarbour(scene:T.Scene,atlas:Atlas,light:Light,winterPhase:{value:number},fir:T.Texture){
  const material=winterMaterials(light,winterPhase,fir)
  const chunks:(ReturnType<Decorations['build']>&{reach:number,detail:number})[]=[]
  function add(name:string,d:Decorations,reach:number,reflect=0,detail=161){
    const piece=d.build(name,material.paint,material.bulbs,reflect)
    scene.add(piece.solid,piece.bulbs)
    chunks.push({...piece,reach,detail})
  }
  lookout(atlas,add)
  add('Clock Tower sailing lanterns',harbourLanterns(),122,3)
  add('Tsim Sha Tsui Star Ferry canopy',pierDress(false),109)
  add('Central pier fanlight',pierDress(true),201,1)
  add('Star Ferry garden tree',christmasTree([50.23,4.3,39.817],3.26,12.7,-1.88,false),520,3)
  // A waterfront interpretation of the WinterFest tree, inside the playable
  // harbour district. The level plaza is clear of every route and forecourt post.
  const x=775,z=-911,r=5.47
  // The 48 segments give contact while walking around the rim. Their
  // interior must also reject direct arrivals and one-metre friend joins.
  const ground=atlas.ground(x,z)
  barriers(atlas).span(x,z,ground,x,z,ground,r-.04,-.1,22)
  const edge=arc(platformSides,t=>[x+r*Math.sin(t*turn),0,z+r*Math.cos(t*turn)])
  for(let i=1;i<edge.length;i++)atlas.walls.add(edge[i-1][0],edge[i-1][2],edge[i][0],edge[i][2])
  add('Central harbour tree',christmasTree([x,ground,z],r,22,-2.32,true),1580,1)
  const glow=treeSpill(atlas,x,z,r)
  scene.add(glow)
  promenade(atlas,add)
  return (eye:T.Vector3)=>{
    glow.material.opacity=.267*(1-light.sun.value)
    glow.visible=glow.material.opacity>0&&(eye.x-x)**2+(eye.z-z)**2<120**2
    for(const {solid,bulbs,bounds,distant,reach,detail} of chunks){
      const d2=eye.distanceToSquared(bounds.center)
      solid.visible=d2<(reach+bounds.radius)**2
      bulbs.visible=solid.visible&&light.sun.value<1&&d2<470**2
      if(distant)solid.geometry.setDrawRange(0,d2>detail**2?distant:Infinity)
    }
  }
}
