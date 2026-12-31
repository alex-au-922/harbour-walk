import type {Look,Pattern} from './personShape.ts'
import type {cut} from './garmentCut.ts'

type Point=[number,number,number]
type Binding=(x:number,y:number,z:number)=>number|[number,number,number]
type Layer=ReturnType<typeof cut>&{
  k:Pattern,bind:Binding,coat:number,trim:number,dark:number,
  style:Look,tailoring:number,hem:number,detail:number
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const pi=Math.PI,tau=2*pi
const curve=(x:number)=>Math.sign(x)*Math.abs(x)**.68

// Tailoring is independent of the wearer's build, hair and face. A
// different cloth changes the cut, underlayer, openings and fastenings.
export function layers(l:Layer){
  const {k,bind,coat,trim,dark,style,tailoring,detail,at}=l
  if(tailoring===3){
    if(style==='jacket')return fisherman(l)
    if(style==='coat')return duffle(l)
    return fieldJacket(l)
  }
  const long=style==='coat',varsity=style==='jacket'&&tailoring===1
  const puff=style==='parka'&&tailoring!==1
  k.fabric=long||varsity?2:1
  for(const s of [-1,1]){
    k.patch(bind,4,detail?7:4,(u,v)=>{
      const x=s*((long?.093:.084)+.039*v+(varsity?.022:.017)*(u-.5))
      const y=(long?.865:.919)+.117*v
      const d=[.002,.004,.008,.007,.002][u*4]
      return [...at(x,y,d),u<=.25?dark:varsity?trim:coat,[.62,.41,1.08,.94,.64][u*4]]
    },s<0)
  }
  if(long)overcoat(l)
  else if(puff||varsity)openFront(l,varsity)
  else if(style==='parka')quilt(l)
  else zipUp(l)
  if(style==='parka')scarf(l,puff)
}

function button(l:Layer,x:number,y:number,colour:number,r:number,offset=.005){
  const {k,bind,at,detail}=l
  const [,,z]=at(x,y,offset)
  const cloth=k.fabric
  k.fabric=0
  const n=l.style==='coat'?10:detail?9:7
  // The turned edge catches light while the inset face stays matt.
  k.surface(bind,colour,n,detail||l.style==='coat'?4:r<.008?2:3,(t,v)=>{
    const edge=v===1?.76:1
    return [x+r*edge*Math.sin(t),y+r*edge*Math.cos(t),z+.002-v*.006,
      v===0?.42:v===1?.84:1.54]
  },true)
  if(l.style==='coat'&&r>.009){
    for(const dx of [-.003,.003])k.patch(bind,1,1,(u,v)=>
      [x+dx+.0026*(u-.5),y+.0026*(v-.5),z-.0044,0x171315,.6])
  }
  k.fabric=cloth
}

function overcoat(l:Layer){
  const {k,bind,coat,dark,tailoring,detail,at,hem}=l
  const straight=tailoring===1,tied=tailoring===2
  const knit=straight?0x6d686e:tied?0xe5dace:0x32292c
  const point=straight?1.199:tied?1.207:1.174
  k.fabric=3
  // Tuck the bib behind the lapel's roll line. End it under the
  // turned-back knit so its square corners can't break the silhouette.
  const bib=detail?10:7
  k.patch(1,detail?8:4,bib,(u,v)=>{
    const a=2*u-1,j=Math.round(v*bib),below=clamp(j/(bib-3))
    const y=j<=bib-3?point+(1.376-point)*below:[1.393,1.403,1.422][j-bib+2]
    const x=a*(j===bib?.06:.003+.065*below)
    const d=.006+.009*clamp((y-1.366)/.052)+.0015*Math.sin(5*a+v)*v+.002*a*a*below
    return [...at(x,y,d),knit,(1.06-.56*Math.abs(a)**3)*(1-.78*v**6)]
  })
  rollNeck(l,knit)
  // Trace both edges from the button to the nape. Keep the two leaves
  // of the notch independent in height. The upper leaf turns down over
  // the lower one and its padded lip casts a shadow into the gorge.
  // Rows above the shoulder have their own front and back depths.
  const profile=[
    [.0005,point,.003,point+.001],[.007,point+.019,.032,point+.018],
    [.022,1.254,.081,1.245],[.033,1.295,.118,1.292],[.043,1.324,.128,1.306],
    [.049,1.342,.128,1.311],[.055,1.351,.082,1.344],
    [.056,1.354,.129,1.333,-.124,-.093],[.057,1.357,.133,1.334,-.127,-.097],
    [.058,1.361,.133,1.339,-.128,-.099],[.058,1.381,.124,1.365,-.119,-.09],
    [.058,1.408,.117,1.39,-.105,-.078],[.059,1.444,.114,1.409,-.083,-.057],
    [.06,1.465,.113,1.421,-.053,-.022],[.065,1.491,.11,1.424,-.013,.008],
    [.06,1.501,.096,1.42,.032,.061],[.036,1.504,.065,1.414,.057,.094],
    [0,1.504,0,1.408,.069,.104]
  ]
  k.fabric=2
  const fastener=tailoring===0?0x563a2b:0x40383a
  for(const s of [-1,1]){
    const across=detail?[0,.044,.135,.32,.69,.908,.971,1]:[0,.102,.32,.84,.968,1]
    k.patch(1,across.length-1,profile.length-1,(step,v)=>{
      const j=Math.round(v*(profile.length-1)),[xi,yi,xo,yo,zi,zo]=profile[j]
      const u=across[Math.round(step*(across.length-1))]
      const x=s*(xi+(xo-xi)*u),y=yi+(yo-yi)*u
      const turn=Math.sin(pi*u)**.64,lip=Math.min(1,16*u,24*(1-u))
      const bevel=(.0045*lip+(.008+.002*clamp((j-9)/3))*turn)*Math.min(1,j*.45)
      const shadow=j===6?.52:j===7?.39:j===8?.86:1
      const light=(.59+.49*lip+.05*turn-(u===.908?.12:0))*shadow
      if(zi===undefined)return [...at(x,y,.006+.008*(1-u)+bevel),coat,light]
      const angle=pi*clamp((j-10)/7)
      // Return the edge under the collar and into the shoulder.
      // The rear panel runs further down the sloping back than the sides.
      if(u===1&&j>=11){
        const fold=clamp((j-10)/3),back=clamp((zo+.021)/.125)
        return [x*(1-.09*fold),y-fold*(.019+.006*back),zo-.024*back,coat,.39]
      }
      if(u===0){
        const fold=Math.min(1,(j-6)*.5)
        return [x-s*.018*fold*Math.sin(angle),y-.012*fold,
          zi+.029*fold*Math.cos(angle),coat,.34]
      }
      return [x+s*Math.sin(angle)*bevel,y+.4*bevel,zi+(zo-zi)*u-Math.cos(angle)*bevel,coat,light]
    },s<0)
    // A narrow worked buttonhole just below the gorge.
    k.patch(1,3,2,(u,v)=>{
      const x=s*(.077+.021*u),y=1.31-.012*u+.0036*v
      return [...at(x,y,.026-.004*u),coat,v===.5?.31:v===1?.74:1.16]
    },s<0)
    for(let j=0;j<3;j++){
      const y=straight?.914+j*.111:[.882,.979,1.11][j]
      button(l,s*(straight?.073:.064),y,fastener,.011)
    }
    if(tied){
      k.patch(1,2,4,(u,v)=>{
        const x=s*(.088+.06*v),y=1.4-.012*v+.014*u
        return [...at(x,y,.003+.006*Math.sin(u*pi)),coat,u===0?.64:1.11]
      },s<0)
      button(l,s*.096,1.405,fastener,.007,.012)
    }
  }
  // Stitch the overlap to the same rows as the coat. Uniform subdivisions
  // bridge the crease at the hip and lift the trim away from the lap.
  const placket=[hem+.009,...l.heights.filter(y=>y>hem+.01&&y<point),point]
  k.patch(bind,3,placket.length-1,(u,v)=>{
    const y=placket[Math.round(v*(placket.length-1))]
    const x=-.055*clamp((point-y)/.127)+(.008+.012*(1-v)**3)*(u-.5)
    return [...at(x,y,[.002,.003,.007,.005][Math.round(3*u)]),coat,[.36,.22,.85,1.04][Math.round(3*u)]]
  })
  if(straight)return
  k.fabric=tied?2:4
  const belt=tied?coat:dark
  k.surface(bind,belt,24,4,(t,v)=>{
    const r=.002*Math.sin(v*pi)
    return [(.147+r)*curve(Math.sin(t)),1.019+(tied?.049:.039)*v+.005*Math.sin(t+.6),
      (.119+r)*curve(Math.cos(t)),v===0?.47:v===1?.81:1]
  })
  // Two coat-cloth keepers turn in behind the belt. The ends follow the
  // moving back panel while the arch follows the belt's own cross-section.
  k.fabric=2
  for(const s of [-1,1])k.patch(bind,3,5,(u,v)=>{
    const t=s*.562+(u-.5)*.151,j=Math.round(5*v)
    const y=1.019+(tied?.049:.039)*[-.32,-.11,.09,.91,1.11,1.32][j]+.005*Math.sin(t+.6)
    const x=.147*curve(Math.sin(t))
    const edge=Math.min(u,1-u)*3
    const z=(.121+.003*edge)*curve(Math.cos(t))
    const depth=j===0||j===5?at(x,y,-.001,true)[2]:z
    return [x,y,depth,coat,(.66+.41*edge)*(j===0||j===5?.58:1)]
  },true)
  k.fabric=tied?2:4
  if(tied){
    // Slightly offset knot with a broad folded tail and a shorter
    // return. Bind both ends to the coat so a raised thigh carries them.
    for(const side of [-1,1]){
      k.patch(bind,4,8,(u,v)=>{
        const x=-.04+(u-.5)*.044+side*(.032+.022*(1-v))*(1-v)
        const y=1.051-(side===1?.288:.175)*(1-v)+.01*u*(1-v)
        const fold=Math.sin(u*pi)
        return [...at(x,y,.011+.011*v+.006*fold),belt,.68+.31*fold-.19*v**3]
      })
    }
    k.surface(bind,belt,12,7,(t,v)=>{
      const fold=Math.sin(pi*v),f=(.53+.44*fold**.56)*(1+.08*Math.sin(2*t+v*5))
      return [-.047+.025*v+.035*f*Math.sin(t),1.009+.069*v+.009*Math.sin(t),
        -.13-.014*fold+.021*f*Math.cos(t),v===0?.41:v===1?.7:1.14+.16*Math.cos(3*t+v)]
    },true)
  }else{
    k.patch(bind,3,6,(u,v)=>{
      const x=.048+.023*u+.019*v,y=.82+.221*v
      return [...at(x,y,.014+.008*v),dark,u===0||u===1?.77:1]
    })
    k.fabric=0
    k.cord(bind,0xd8a560,[[.036,1.061,-.127],[.096,1.064,-.108],[.096,1.02,-.108],
      [.036,1.017,-.128],[.036,1.061,-.127]],.0031,5)
    k.cord(bind,0xd8a560,[[.094,1.042,-.111],[.066,1.041,-.122]],.0026,5)
  }
}

function openFront(l:Layer,varsity:boolean){
  const {k,bind,coat,dark,trim,detail,at,heights,hem}=l
  const top=varsity?1.36:1.34
  const width=(v:number)=>varsity?.026+.008*v+.012*v**5:.024+.012*v+.023*v**4
  const yRows=[...heights.filter((y,i)=>y>hem&&y<top&&(varsity||i<3||i%4!==0)),top]
  // Keep the knit and both plackets on the same moving folds where
  // the waist bends on a bench or during a sprint.
  k.fabric=3
  const chest=[...yRows,1.378,1.402,1.42]
  k.patch(bind,2,chest.length-1,(u,v)=>{
    const y=chest[Math.round(v*(chest.length-1))]
    const x=(2*u-1)*width(clamp((y-hem)/(top-hem)))
    const knit=varsity?0xf3efec:0x373134
    return [...at(x,y,.006),varsity&&y<.917?0x221f25:knit,.98-.27*Math.abs(2*u-1)**3-.19*v**6]
  })
  k.fabric=1
  for(const s of [-1,1]){
    k.patch(bind,3,yRows.length-1,(u,v)=>{
      const y=yRows[Math.round(v*(yRows.length-1))]
      const x=s*(width((y-hem)/(top-hem))-.004+.034*u)
      const off=[.008,.013,.011,.002][Math.round(3*u)]
      const edge=u===0?(varsity?dark:0xb5a691):coat
      return [...at(x,y,off),edge,[.91,.88,1.13,.68][Math.round(3*u)]]
    },s<0)
    if(varsity)for(let i=0;i<6;i++){
      const y=.883+i*.089,x=s*(width((y-hem)/(top-hem))+.011)
      button(l,x,y,s<0?0xbfb3a8:0x8c817b,.0079,.016)
    }
  }
  if(varsity){
    k.fabric=3
    crewNeck(l,0xe8e4dc)
    // The two bands run all the way around a sloping baseball collar
    // and turn down at both ends to meet the snap placket.
    const rises=[0,.16,.18,.33,.35,.51,.53,.68,.7,.9,1]
    k.patch(1,detail?22:16,rises.length-1,(u,v)=>{
      const j=Math.round((rises.length-1)*v),rise=rises[j],gap=.302+.156*rise
      const t=pi+gap+(tau-2*gap)*u,front=clamp(-Math.cos(t))
      const r=.116-.028*rise+.007*Math.sin(rise*pi)
      const y=1.407+.066*rise-.067*front**2
      const band=j===2||j===3||j===6||j===7
      return [r*Math.sin(t),y,-.006+Math.cos(t)*(r+.032),band?trim:coat,j===0?.59:j===10?.74:1]
    },true)
  }else{
    k.fabric=1
    // A high stand collar, open at the front, cradles the scarf.
    k.patch(1,detail?21:14,4,(u,v)=>{
      const j=Math.round(v*4),gap=1.015+.138*v,t=pi+gap+(tau-2*gap)*u
      const r=[.118,.14,.144,.127,.109][j]+.003*Math.cos(t*5+v),tip=clamp(-Math.cos(t)*2.4)
      const y=[1.344,1.401,1.444,1.452,1.379][j]-.061*tip+.004*Math.sin(t*3+.7*v)
      return [Math.sin(t)*(r-.025*tip),y,.015+Math.cos(t)*r,j>2?dark:coat,[.48,1.03,1.29,.84,.46][j]]
    },true)
    k.fabric=0
    const [x,y,z]=at(-.036,hem+.057,.02)
    k.cord(bind,0x91847b,[[x-.004,y,z],[x-.004,y-.028,z-.004],[x+.004,y-.028,z-.004],[x+.004,y,z]],.0023,5)
  }
}

function quilt(l:Layer){
  const {k,bind,coat,at,detail}=l
  k.fabric=1
  k.patch(bind,4,detail?14:9,(u,v)=>{
    const x=(u-.5)*.042+.011,y=.854+.547*v
    return [...at(x,y,.003+.008*Math.sin(u*pi)),coat,[.54,.98,1.08,1,.61][Math.round(4*u)]]
  })
  for(let i=0;i<5;i++)button(l,.011,.889+i*.105,0xb99d8c,.009,.013)
  for(const s of [-1,1]){
    k.patch(1,4,6,(u,v)=>{
      const x=s*(.028+.049*v+(.121-.097*v)*u),y=1.31+.104*v+.023*(1-v)*(1-u)
      return [...at(x,y,.004+.014*Math.sin(pi*u)),coat,u===0||u===1?.71:1.1]
    },s<0)
  }
}

function scarf(l:Layer,puff:boolean){
  const {k,detail,bind}=l
  const yarn=puff?0xd8c5b3:0xf2e5d7
  k.fabric=3
  // Two loops cross beneath the chin. The top edge dips in front and
  // the lower fold opens at one side to receive the hanging end.
  for(const lower of [false,true])k.surface(1,yarn,detail?24:16,detail?12:9,(t,v)=>{
    const x=Math.sin(t),z=Math.cos(t),front=clamp(-z)
    const q=tau*v-pi,span=Math.cos(q),rise=Math.sin(q)
    const r=(lower?.099:.088)+.03*span+.003*Math.cos(3*t+q)
    const lift=(lower?.027:.012)*(1-front**2)
    const cross=(lower?-.056:.034)*x*front
    const y=(lower?1.373:1.424)+lift+cross+(lower?.043:.049)*rise
    const value=.63+.31*clamp(span+.5)+.106*rise
    // Behind the neck both loops are tucked inside the upturned collar.
    const depth=(lower?.044:.027)-(puff?(lower?.049:.024)*clamp(z):0)
    return [r*x,y,-.018+(r+depth)*z,value]
  })
  for(const edge of puff?[-1]:[-1,1]){
    const x0=puff?-.074:edge<0?-.086:-.042,y0=puff?1.086:edge<0?1.04:.962
    const half=puff?.051:.04
    const point=(dx:number,v:number):Point=>{
      const x=x0+dx*(half-.018*v)+.026*v+.006*Math.sin(5*v)
      const z=-.156+.064*v**9-.013*Math.sin(pi*v)+(edge>0?-.018:0)
      return [x,y0+(1.402-y0)*v-.006*dx*(1-v),z+.004*Math.sin(dx*6+1.3*v)]
    }
    k.surface(bind,yarn,detail?12:8,detail?10:7,(t,v)=>{
      const [x,y,z]=point(curve(Math.sin(t)),v)
      return [x,y,z+.009*curve(Math.cos(t)),.965-.25*v**4+.062*Math.sin(4*t)]
    },true)
    const n=detail?12:9
    for(let i=0;i<n;i++){
      const [x,y,z]=point((2*i/(n-1)-1)*.956,0)
      k.cord(bind,yarn,[[x,y+.003,z],[x-.004+.003*Math.sin(i),y-.052-.005*(i%3),z-.007]],.0034,4)
    }
  }
}

function crewNeck({k,detail}:Layer,knit:number){
  // The rolled top sits above the shoulder panel even at the lowest
  // point of the scoop. Turn it back inside to close the neckline.
  k.surface((_,y)=>[1,2,.18*clamp((y-1.407)/.057)],knit,detail?22:16,7,(t,v)=>{
    const j=Math.round(v*6),r=[.065,.073,.072,.078,.072,.066,.042][j]
    const y=[1.391,1.418,1.433,1.438,1.465,1.475,1.45][j]
    const d=[.071,.082,.09,.101,.079,.058,.029][j]
    const z=Math.cos(t),rise=clamp(-z)**1.71
    const fold=.0018*Math.sin(4*t+v*4)+.0009*Math.sin(8*t-v)
    return [Math.sin(t)*(r+fold),y-(.019+.011*v)*rise+.002*Math.sin(3*t),
      -.004+z*(d+fold),[.64,.89,.59,1.15,1.04,.79,.35][j]]
  })
}

function zipUp(l:Layer){
  const {k,bind,coat,dark,tailoring,detail,at,heights,hem}=l
  const hood=tailoring===0,pull=hood?1.306:1.302
  const knit=hood?0x36363d:0x22222b
  const zip=[...heights.filter(y=>y>hem&&y<pull),pull]
  k.fabric=1
  k.patch(bind,4,zip.length-1,(u,v)=>{
    const y=zip[Math.round(v*(zip.length-1))],x=(u-.5)*.019
    return [...at(x,y,u===.5?.008:.006),u===.5?0xb4ab9e:dark,u===.5?1.13:u===0||u===1?.86:.45]
  })
  const [,y,z]=at(0,pull,.014)
  k.fabric=0
  k.oval(1,0x8e8472,0,y,z,.006,.008,.004,7,3)
  k.cord(1,0xb7aaa2,[[-.003,y-.003,z-.002],[-.004,y-.027,z-.01],
    [.003,y-.027,z-.01],[.003,y-.004,z-.002]],.0017,5)
  k.fabric=3
  k.patch(1,6,7,(u,v)=>{
    const a=2*u-1,x=a*(.003+.06*v-.02*v**9),y=pull-.002+(1.428-pull)*v
    const tuck=.016*v**9*a*a
    return [...at(x,y,.005+.008*v*v-tuck),knit,.99-.3*Math.abs(a)**3-.29*v**5]
  })
  crewNeck(l,knit)
  k.fabric=1
  // Roll the zipper tape into the stand collar. Its width grows from
  // a few millimetres at the slider to the folded facing under the hood.
  for(const s of [-1,1]){
    const offsets=detail?[0,.09,.19,.36,.54,.82,1]:[0,.09,.21,.79,1]
    k.patch(1,offsets.length-1,detail?10:7,(u,v)=>{
      const j=Math.round(u*(offsets.length-1)),offset=offsets[j]
      const span=.014+.016*v
      const dx=j<2?j*.0025:j===2?.0046:offset*span
      const x=s*(.0004+.042*v+.026*v**3+dx)
      const y=pull+(1.412-pull)*v+.006*u-.008*u*v*v
      const d=.012+(hood?.024:.023)*v**2+.008*Math.sin(pi*u)-.009*u**4-.028*(u*v)**3
      const dye=j===0?dark:j===1?0x94867c:u<.5?dark:coat
      const tooth=Math.round(v*(detail?10:7))%2
      const shade=j===0?.42:j===1?(tooth?.41:1.42):u===1?.55:.98
      const turn=j===0?(hood?.003:.005)*clamp(5*v):0
      const point=at(x,y,d-turn)
      if(hood){
        // Turn the tape on to the hood above the shoulder panel.
        const top=clamp((v-.51)/.49)**2
        point[0]+=s*.009*top
        point[1]+=top*(.017-.019*u*u-.004*(1-u)**4)
        point[2]+=top*(-.105+.024*u*u-point[2])
      }
      return [...point,dye,shade]
    },s<0)
    if(!hood){
      k.patch(1,2,6,(u,v)=>{
        const x=s*(.124-.057*v+.004*(u-.5))
        return [...at(x,1.299+.115*v,.004),coat,u===.5?1.12:.68]
      },s<0)
    }
  }
  // Turn the stand collar back into the lining. Its ends run inside
  // the plackets, with the softer ribbed neck visible in between.
  k.patch(1,detail?17:12,5,(u,v)=>{
    const j=Math.round(v*5),gap=.52+.086*v,t=pi+gap+(tau-2*gap)*u
    const r=[.099,.112,.106,.098,.087,.067][j]
    const y=[1.381,1.413,1.455,1.464,1.449,1.406][j]+(hood?.024*Math.sin(pi*v):0)
    const dip=clamp(-Math.cos(t))**2*(.014+(hood?.083:.069)*clamp(v*2))
    return [r*Math.sin(t),y-dip+.003*Math.sin(3*t+.45*v),.002+Math.cos(t)*(r+.012),
      j<=2&&hood?coat:hood?dark:knit,[.58,.97,1.05,1.19,.79,.38][j]]
  },true)
  if(hood){
    foldedHood(l)
    for(const s of [-1,1]){
      const x=s*.081,z=-.121
      // The eyelet and ferrule are metal. The cord itself retains the
      // darker dye of the shell and follows the curve of the chest.
      k.fabric=0
      k.surface(1,0x8e8782,detail?10:8,3,(t,v)=>{
        const r=v===0?.0075:v===.5?.0065:.0035
        const depth=z+r*(s*.29*Math.sin(t)+.38*Math.cos(t))-(v===.5?.003:v===0?-.002:0)
        return [x+r*Math.sin(t),1.386+r*Math.cos(t),depth,v===1?.21:v===0?.56:1.27]
      })
      k.fabric=1
      const q=at(x+s*.012,1.286+.007*s,.018)
      k.cord(1,dark,[[x,1.386,z-.002],[x+.004*s,1.374,z-.012],
        [x+.009*s,1.333,-.131],q],.0031,5)
      k.fabric=0
      k.cord(1,0x817874,[q,[q[0],q[1]-.014,q[2]]],.0037,6)
      k.fabric=1
    }
  }
  k.patch(1,8,2,(u,v)=>{
    const side=2*u-1,x=side*(hood?.146:.136)
    const y=(hood?1.219:1.302)+.033*side**2+.009*v
    const depth=(v===.5?.0034:.001)-.004*Math.abs(side)**8
    return [...at(x,y,depth,true),coat,v===0?.53:v===.5?1.16:.82]
  },true)
}

function rollNeck({k,detail}:Layer,knit:number){
  // The turtleneck slouches forward at the throat. The double layer
  // rounds under, swells again, then turns into the neck at the top.
  const roll=[
    [1.404,.061,.071,.69],[1.42,.073,.082,.81],[1.43,.072,.086,.4],
    [1.426,.08,.102,.56],[1.433,.084,.106,1.18],[1.443,.082,.098,1.02],
    [1.459,.073,.083,.75],[1.477,.067,.066,.97],[1.49,.066,.061,1.12],
    [1.498,.063,.055,1.17],[1.496,.054,.044,.72],[1.468,.036,.025,.32]
  ]
  // Let the rim follow a small part of the tilt at the neck.
  // The lower fold stays sewn to the bib.
  k.surface((_,y)=>[1,2,.24*clamp((y-1.426)/.063)],knit,detail?26:20,roll.length,(t,v)=>{
    const [y,w,d,value]=roll[Math.round((roll.length-1)*v)]
    const x=Math.sin(t),z=Math.cos(t),front=clamp(-z)
    const wave=.0016*Math.sin(3*t+3*v)+.0012*Math.cos(5*t+7*v)
    const slack=.0027*Math.sin(t*4+3*v)+.0016*Math.sin(8*t-2*v)
    // Inside the rear collar the loose fold is pressed flat.
    const tuck=.026*clamp(z)*clamp((1.455-y)/.025)
    return [x*(w+slack),y-(.012+.009*v)*front**1.75+wave,
      -.006+z*(d+slack-tuck),value*(1+26*slack)]
  })
}

function foldedHood({k,coat,detail}:Layer){
  // The aperture of a collapsed hood is corded. A second, looser
  // fold rests on the shoulders and the centre falls down the back.
  // Cross-section from the lining over the cord, then down the shell.
  const section=[
    [.093,-.024,.3],[.106,.048,.53],[.118,.064,1.25],
    [.127,.057,1.05],[.136,.033,.88],[.144,.023,1.13],[.14,.017,.52],
    [.148,.011,1.06],[.16,-.013,1.12],[.146,-.038,.82],[.12,-.049,.48]
  ]
  const steps=detail?30:20
  k.surface(1,coat,section.length,steps+1,(q,v)=>{
    const j=Math.round(section.length*q/tau),[radius,h,light]=section[j]
    // Turn the hood's centre seam inwards. Its two raised lips share
    // vertices with the cord casing, so they wrap over the rim and lining.
    const stitch=Math.round((v-.5)*steps)
    const distance=Math.abs(stitch)
    const angle=distance?.035+(pi-.345)*(distance-1)/(steps/2-1):0
    const t=tau+Math.sign(stitch)*angle,back=Math.cos(t),side=Math.sin(t)
    const end=Math.sin(pi*.5*clamp(6.4*Math.min(v,1-v))),front=clamp(-back)
    const sag=clamp(back)**2,fold=Math.sin(5*t+q+.4)
    const ease=.31+.69*end
    const seam=distance===0?-.0032:distance===1?.0014:0
    const r=.126+(radius-.126)*ease+.003*fold+.0015*Math.cos(9*t+q)+seam
    const drop=.126*sag*clamp((.036-h)/.086)
    // The rim rises at the nape. Leave the lower fold on the shoulders.
    const lift=.024*clamp(back)*clamp((h+.019)/.07)+.01*front*clamp((h+.008)/.056)*end
    const y=1.424-.062*front**2+.009*sag*Math.sin(4*t+q)*clamp((.051-h)/.06)+.005*back+.012*(1-end)+ease*h-drop+.004*fold-.008*sag+lift
    const z=.009+back*(r+.021+.016*front-.018*sag)+.014*clamp(back)+.044*(1-end)**2
    return [r*side,y+seam,z,light*(.94+.11*fold-.23*(1-end)+72*seam)]
  },true)
}

// The raglan seam runs diagonally under the roll neck, front and back.
// The cuff and lower rib are knitted directly into the moving sleeve.
function fisherman(l:Layer){
  const {k,bind,coat,at,detail}=l
  k.fabric=3
  rollNeck(l,coat)
  for(const back of [false,true])for(const s of [-1,1]){
    k.patch(1,4,detail?10:6,(u,v)=>{
      const taper=clamp(v*5)*clamp((1-v)*8)
      const x=s*(.137-.072*v+(.004+.007*taper)*(u-.5))
      const y=1.238+.18*v
      return [...at(x,y,(.0016+.002*Math.sin(pi*u))*taper,back),coat,[.76,.89,1.12,1.02,.69][u*4]]
    },(s<0)!==back)
  }
  // A small saddle-stitched leather tab straddles the rib on one hip.
  k.fabric=4
  k.patch(bind,4,3,(u,v)=>{
    const x=-.131+.048*u,y=.85+.024*v
    return [...at(x,y,.005),0x995833,v===0||v===1?.62:u===0||u===1?.74:1.24]
  })
  k.fabric=0
  for(const x of [-.124,-.09]){
    const [,y,z]=at(x,.862,.006)
    k.oval(bind,0xe6b272,x,y,z,.0027,.0027,.0018,5,2)
  }
}

// Bind each patch to the same waist and leg weights as the shell. The
// top flap has its own shadow line, inset corners and rolled upper edge.
function patchPocket(l:Layer,s:number,low:number,high:number){
  const {k,bind,at,coat,detail}=l
  const flap=high-.036
  const rows=[low,low+.01,...l.heights.filter(y=>y>low+.012&&y<flap-.01),flap,high]
  const wide=detail?8:5
  k.patch(bind,wide,rows.length-1,(u,v)=>{
    const y=rows[Math.round(v*(rows.length-1))]
    const x=s*(.093+(u-.5)*(.112-.028*clamp((low+.013-y)/.013)))
    const edge=Math.min(1,wide*u,wide*(1-u))
    return [...at(x,y,.005+.005*edge),coat,(.67+.38*edge)*(v===0?.56:v===1?.48:1)]
  },s<0)
  k.patch(bind,wide,4,(u,v)=>{
    const x=s*(.093+(u-.5)*(.115-.012*(1-v)**4))
    const y=flap+.042*v-.008*Math.sin(pi*u)*(1-v)
    const edge=Math.min(1,wide*u,wide*(1-u))
    return [...at(x,y,.01+.008*edge+.002*Math.sin(pi*v)),coat,
      [.58,1.02,1.06,1.16,.76][v*4]*(.73+.27*edge)]
  },s<0)
}

// A straight wool duffle coat. Each horn fastener sits inside a pair
// of rope loops stitched into teardrop leather tabs on the two fronts.
function duffle(l:Layer){
  const {k,coat,dark,bind,at,detail,heights,hem}=l
  k.fabric=3
  crewNeck(l,0x54413a)
  k.fabric=2
  foldedHood(l)
  for(const s of [-1,1])patchPocket(l,s,.791,.968)
  const rows=[hem+.009,...heights.filter(y=>y>hem+.01&&y<1.4),1.405]
  // Keep the placket on one side of the split below the waist.
  k.patch(bind,4,rows.length-1,(u,v)=>{
    const y=rows[Math.round(v*(rows.length-1))],x=.001+.043*u
    return [...at(x,y,[.003,.009,.011,.009,.004][4*u]),u===0?dark:coat,[.44,.93,1.07,1,.76][4*u]]
  })
  for(const back of [false,true]){
    k.patch(1,detail?18:12,3,(u,v)=>{
      const x=(2*u-1)*.138,y=1.329+.017*v+.012*Math.abs(x/.138)
      return [...at(x,y,[.002,.007,.006,.002][Math.round(3*v)],back),coat,[.56,1.08,1,.82][Math.round(3*v)]]
    },back)
  }
  for(const y of [1.047,1.166,1.285]){
    for(const s of [-1,1]){
      k.fabric=4
      k.patch(bind,3,4,(u,v)=>{
        const x=s*(.066+.04*u)
        const h=y+(v-.5)*(.012+.027*Math.sin(2.51*u))
        return [...at(x,h,.006+.004*Math.sin(pi*v)),0x56372e,v===0||v===1?.62:1.05]
      },s<0)
      k.fabric=0
      const end=s<0?-.023:-.027
      k.cord(bind,0xead3a4,[at(s*.069,y-.004,.011),at(s*.042,y-.006,.016),
        at(end,y,.023),at(s*.042,y+.006,.016),at(s*.069,y+.004,.011)],.0032,detail?6:4)
    }
    k.cord(bind,0xbe7e45,[at(-.034,y-.032,.018),at(-.033,y-.023,.022),
      at(-.025,y,.023),at(-.019,y+.023,.021),at(-.018,y+.032,.017)],
      [.0031,.0079,.0057,.0087,.0037],detail?9:6)
  }
}

// Corduroy lined with shearling. The collar turns from a broad point
// on the chest over each shoulder into a continuous raised back collar.
function fieldJacket(l:Layer){
  const {k,bind,at,coat,dark,heights,hem,detail}=l
  const fleece=0xf4e7d1,brass=0xd7aa72,knit=0x494148
  k.fabric=3
  crewNeck(l,knit)
  k.patch(1,5,8,(u,v)=>{
    const x=(2*u-1)*(.004+.066*v),y=1.254+.171*v
    return [...at(x,y,.007+.011*v*v),knit,1-.43*Math.abs(2*u-1)**3]
  })
  k.fabric=1
  const rows=[hem+.009,...heights.filter(y=>y>hem+.01&&y<1.25),1.254]
  k.patch(bind,5,rows.length-1,(u,v)=>{
    const y=rows[Math.round(v*(rows.length-1))],x=(u-.5)*.049
    const lip=[.003,.01,.012,.013,.012,.005][Math.round(u*5)]
    return [...at(x,y,lip),u===1?dark:coat,u===0||u===1?.52:1.13]
  })
  for(const y of [.885,.981,1.078,1.175,1.247])button(l,0,y,brass,.0082,.016)
  const profile=[
    [.005,1.251,.027,1.248],[.007,1.259,.056,1.263],
    [.026,1.316,.136,1.29],[.047,1.368,.138,1.338],
    [.052,1.386,.139,1.366,-.116,-.091],
    [.057,1.409,.136,1.39,-.112,-.079],
    [.06,1.442,.13,1.412,-.096,-.056],
    [.068,1.472,.125,1.418,-.056,-.024],
    [.074,1.481,.12,1.422,.003,.016],
    [.066,1.484,.108,1.414,.046,.063],
    [.043,1.482,.071,1.403,.065,.101],
    [0,1.48,0,1.398,.078,.12],
  ]
  for(const s of [-1,1]){
    k.fabric=1
    patchPocket(l,s,.916,1.073)
    button(l,s*.093,1.052,brass,.0075,.02)
    // A narrow twin-needle seam above the pocket continues onto the yoke.
    k.patch(1,detail?8:5,3,(u,v)=>{
      const x=s*(.022+.114*u),y=1.211+.041*u+.012*v
      return [...at(x,y,.004+.003*Math.sin(pi*v)),coat,v===0?.49:v===1?.86:1.17]
    },s<0)
    k.fabric=2
    k.patch(1,detail?10:7,profile.length-1,(u,v)=>{
      const j=Math.round(v*(profile.length-1)),[xi,yi,xo,yo,zi,zo]=profile[j]
      const x=s*(xi+(xo-xi)*u),y=yi+(yo-yi)*u
      const loft=Math.sin(pi*u)**.43,tuft=.0012*Math.sin(29*u+57*v)
      const r=.019*loft+tuft,light=(.58+.49*loft)*(1+32*tuft)
      if(zi===undefined)return [...at(x,y,.009+.005*(1-u)+r),fleece,light]
      const turn=pi*(j-4)/7,tuck=(1-loft)*clamp((j-4)*.5)
      return [x+s*Math.sin(turn)*r,y+r*.52-tuck*.017,zi+(zo-zi)*u-Math.cos(turn)*(r-.015*tuck),fleece,light]
    },s<0)
  }
}
