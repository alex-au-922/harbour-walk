import * as T from 'three'
import {box,Kit,metal,type V,type Surface} from '../model.ts'
import {chathamFace,p1,p1Cheeks,stationFlight as flight,stationLanding,stationEnd} from './subway.ts'

// All pieces share the alignment of the measured wall. Looking forward,
// right is positive across the path. Y is absolute, in survey metres.
function trim(k:Kit,f:typeof flight){
  const yaw=-Math.atan2(f.v,f.u)
  const point=(s:number,w:number,y:number):V=>{
    const p=f.at(s,y,w)
    return [p.x,y,p.z]
  }
  function panel(m:Surface,s:number,w:number,y:number,length:number,width:number,height:number,tint=0xffffff){
    k.form(box,m,point(s,w,y),[length,height,width],[0,yaw,0],tint)
  }
  return {panel,point,yaw}
}

// Six folded leaves form one instanced tuft. The raised midribs catch
// the sun from either side of the terrace without a transparent cutout.
function shrub(){
  const vertices:number[]=[],index:number[]=[]
  for(let i=0;i<6;i++){
    const t=i*2.4,r=.45+.17*(i%3),h=1-.09*i
    const u=Math.cos(t),v=Math.sin(t),a=vertices.length/3
    vertices.push(0,0,0,r*u*.43-.16*v,h*.69,r*v*.43+.16*u,
      r*u*.43,h*.82,r*v*.43,r*u*.43+.16*v,h*.69,r*v*.43-.16*u,r*u,h,r*v)
    for(const [b,c,d] of [[0,1,2],[0,2,3],[1,4,2],[2,4,3]])index.push(a+b,a+c,a+d)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
export const stationTuft=shrub()
const stud=new T.CylinderGeometry(.012,.016,.006,7)

// Chatham Road South, LandsD 352732. Both the survey and the view
// up the stair show a planter on the right and a solid wall on the left.
// The turn still ends outside the building, with no inferred doorway.
export function stationTerrace(k:Kit,stone:T.Material){
  const {point,panel}=trim(k,flight),start=flight.length,end=stationEnd+.66
  const len=end-start,mid=(start+end)*.5,y=stationLanding
  panel(stone,mid,0,y-.108,len+.01,2.37,.216)
  // The transverse wall is visible from the stair. Dress its return
  // as a continuous stone screen. The station's sliding doors belong
  // to the paid area below, not to this upper landing.
  panel(0x68716f,end,0,y+1.33,.148,2.48,2.77)
  panel(0x616966,end-.084,0,y+.119,.032,2.29,.26)
  for(let j=0;j<4;j++)for(let i=0;i<3;i++)
    panel((i+2*j)%4?0xbdbeb6:0xb4b7b1,end-.083,(i-1)*.777,y+.55+.61*j,.031,.769,.603)
  panel(0x5b635f,end,-.007,y+2.71,.226,2.55,.057)
  panel(0xcdd0c9,end,-.007,y+2.765,.25,2.57,.064)
  // A narrow recessed louvre above eye level and its folded side trims.
  panel(0x2e3c3e,end-.11,.065,y+2.28,.04,1.533,.442)
  for(let j=0;j<7;j++)
    panel(j%2?0x7e8b88:0x73817d,end-.138,.065,y+2.106+.058*j,.05,1.486,.031)
  for(const t of [-.701,.064,.831])panel(0x9ba8a3,end-.136,t,y+2.28,.067,.034,.445)
  for(const h of [2.054,2.506])panel(0xacb4af,end-.132,.065,y+h,.079,1.574,.027)
  // A low plinth and offset joints on the station wall. The handrail
  // returns into the wall instead of closing off the left turn.
  panel(0x616966,mid,-1.136,y+.119,len,.084,.26)
  panel(0x707875,mid,-1.164,y+1.46,len,.09,2.49)
  for(let i=0;i<9;i++)for(let j=0;j<4;j++)
    panel((i+j)%3?0xc5c4b9:0xbabcb7,start+(i+.5)*len/9,-1.123,y+.55+.61*j,len/9-.009,.044,.603)
  for(const h of [.62,.94]){
    const endRail=stationEnd-1.03
    k.line(metal,point(start,-1.025,y+h),point(endRail,-1.025,y+h),.024)
    k.line(metal,point(endRail,-1.025,y+h),point(endRail,-1.121,y+h),.024)
    for(let i=0;i<=6;i++){
      const s=start+(endRail-start)*i/6
      k.line(0x5c6567,point(s,-1.12,y+h-.038),point(s,-1.025,y+h),.016)
    }
  }

  // The top of the existing planter is at 6.85 m. Keep the soil and
  // both stone caps on that ledge, clear of the pedestrian surface.
  const from=3.24,length=end-from,centre=(from+end)/2
  panel(0x98968c,centre,1.273,6.62,length,.18,.60)
  panel(0xd3cabc,centre,1.27,6.937,length,.235,.079)
  panel(0x564937,centre,2.33,6.851,length,1.94,.074)
  panel(0xb8b5a8,centre,3.32,6.955,length,.21,.33)
  for(const edge of [from,end])panel(0xb9b5a7,edge,2.30,6.91,.135,2.15,.177)
  for(let i=0;i<47;i++)for(let j=0;j<4;j++){
    const a=i*7.43+j*123.78,r=.305+.066*Math.sin(a)
    const s=from+.24+(length-.48)*(i+.21*Math.cos(a))/46
    const w=1.626+.48*j+.09*Math.sin(a)
    k.form(stationTuft,[0x405e39,0x74854b,0x536d3b,0x667d42,0x395b3e][(i*7+j)%5],
      point(s,w,6.851),[r,.31+.065*j+.12*Math.sin(2*a),r],[0,a,0])
  }
  panel(0x848b89,mid,1.118,y+.07,len,.125,.14)
  for(const h of [.605,1.022])k.line(metal,point(start,1.103,y+h),point(end,1.103,y+h),.025)
  for(let j=0;j<=7;j++)panel(0x697675,start+j*len/7,1.103,y+.52,.052,.049,1.035)
  // Dark slotted drain beside the planter and the transverse warning
  // tiles. The stud tops sit below the contact datum at y + 14 mm.
  for(const w of [.892,1.027])panel(0x4e5656,mid,w,y+.001,len,.016,.007)
  for(let i=0;i<6;i++)panel(0x515856,start+.32,(i-2.5)*.30,y+.002,.568,.297,.006)
  for(let i=-15;i<=15;i++)for(let j=0;j<9;j++)
    k.form(stud,0xb1b7b2,point(start+.084+j*.058,.058*i,y+.008))
}

// Stainless door and brushed cladding. The reflection varies slowly as
// the observer moves, with grain fading out at distance.
const stainless=new T.MeshStandardMaterial({roughness:.44,metalness:.12,emissive:0x444241})
stainless.onBeforeCompile=program=>{
  program.vertexShader='varying vec3 coatP;\n'+program.vertexShader.replace('#include <project_vertex>',`
    coatP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    #include <project_vertex>`)
  program.fragmentShader='varying vec3 coatP;\n'+program.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 v=normalize(cameraPosition-coatP);
    float grain=sin(1388.*coatP.y+.8*coatP.x)+sin(1863.*coatP.y+coatP.z);
    float reflection=sin(14.*v.y+.87*coatP.z)+.38*sin(29.*v.y+coatP.x*.7);
    diffuseColor.rgb*=1.+.12*reflection+.028*grain*(1.-smoothstep(.001,.005,fwidth(coatP.y)));
  `)
}
const callButton=new T.CylinderGeometry(1,1,1,16)

// The lift is static. The main doors face the street approach, and the
// other face has an advance marker pointing back round the corner.
export function p1Lift(k:Kit){
  const {panel,point}=trim(k,p1)
  const seam=0x2e373d,indigo=0x213c54,warm=0xe4e4d9
  const back=(s:number,t:number,y:number,w:number,d:number,h:number,c:number)=>
    panel(stainless,s,t,y,w,d,h,c)
  panel(0x626d70,-.13,-.04,4.424,4.21,4.00,.58)
  back(-2.212,-.042,6.56,.036,3.99,3.87,0xb5babd)
  back(-.127,1.921,6.56,4.176,.066,3.87,0xb8bfbd)
  for(const s of [-1.68,-.65,.38,1.41])panel(0x697479,s,1.954,6.56,.012,.008,3.87)
  for(const y of [4.89,5.29,6.28,7.25]){
    panel(0x687478,-.127,1.954,y,4.176,.008,.012)
    panel(0x687478,-2.231,-.042,y,.006,3.983,.012)
  }
  panel(indigo,-.127,1.955,5.30,4.176,.01,.104)
  panel(indigo,-2.235,-.042,5.30,.016,3.983,.104)

  const mark=(side:boolean)=>{
    const x=side?.064:.43,y=side?5.84:6.706
    function ink(c:number,dx:number,dy:number,width:number,height:number,base=false){
      if(side)panel(c,x+dx,base?1.961:1.968,y+dy,width,base?.012:.005,height)
      else panel(c,base?-2.273:-2.288,x+dx,y+dy,base?.026:.01,width,height)
    }
    ink(indigo,side?-.08:0,0,side?.68:1.51,.298,true)
    for(const [u,v,w,h] of [[-.132,0,.031,.19],[-.076,.081,.086,.028],[-.076,0,.086,.028],
      [-.023,.041,.029,.085],[.079,0,.032,.19],[.048,.069,.035,.03],[.079,-.082,.095,.027]])
      ink(warm,u,v,w,h)
    if(side){
      ink(warm,-.297,0,.141,.023)
      for(const d of [-1,1])k.line(warm,point(x-.361,1.968,y),point(x-.305,1.968,y+.057*d),.012)
    }
  }
  mark(true)
  mark(false)
  panel(seam,-2.248,.43,5.444,.036,1.48,2.226)
  for(const d of [-1,1]){
    back(-2.268,.43+.308*d,5.407,.022,.596,2.138,d<0?0x989493:0xa3a29f)
    back(-2.288,.43+.687*d,5.437,.068,.116,2.226,0xbebdb6)
    panel(seam,-2.283,.43+.008*d,5.408,.009,.011,2.137)
    // Kept inside the jamb, clear of the central rubber strip.
    back(-2.282,.43+.591*d,5.407,.012,.012,2.128,0x777978)
  }
  panel(seam,-2.28,.43,6.51,.026,.84,.063)
  for(const d of [-1,1])k.line(0xdbbd72,point(-2.303,.43,6.525),point(-2.303,.43+.026*d,6.496),.005)
  // Button plate, emergency grille, recessed ring and the opposite
  // face's information panel are independent of game interactions.
  back(-2.255,1.39,5.48,.032,.23,.594,0x898f90)
  for(let i=0;i<5;i++)panel(seam,-2.276,1.39,5.642+.012*i,.012,.126,.006)
  for(const [s,r,c] of [[-2.284,.064,0x3b4040],[-2.295,.052,0xc1bdb4],[-2.302,.039,0x535958]])
    k.line(c,point(s,1.39,5.383),point(s-.012,1.39,5.383),r,callButton)
  for(const d of [-1,1])k.line(warm,point(-2.316,1.39,5.393),point(-2.316,1.39+.019*d,5.374),.004)
  panel(indigo,-2.254,-.63,5.665,.028,.413,.493)
  for(let j=0;j<3;j++){
    panel([0xeed462,0xf5eee3,0xc16b5f][j],-2.271,-.764,5.785-.12*j,.011,.064,.065)
    for(const dy of [0,.035])panel(warm,-2.271,-.571,5.766-.12*j+dy,.012,.225,.012)
  }

  // Both cheek walls and their steel returns share the collision extents.
  // The north one stops short of the narrow side passage into 353138.
  for(const [a,t] of p1Cheeks){
    const L=-2.23-a,s=a+L/2,w=t+(t<0?.16:-.16)
    panel(0xb6afa4,s,t,4.813,L,.218,1.125)
    panel(0xd4cbc0,s,t,5.394,L+.024,.24,.049)
    k.line(metal,point(a+.042,w,5.209),point(-2.285,w,5.209),.025)
    for(const x of [a+.042,-2.285])k.line(0x6b7679,point(x,w,5.209),point(x,t,5.209),.017)
  }
  // Levelled to the very shallow threshold. Keep the tops within 12 mm
  // of the paved height across the width of the doorway.
  for(let i=-3;i<=3;i++){
    const t=.43+i*.207,y=4.3338-.0029*t
    panel(0x535b60,-2.55,t,y,.352,.205,.006)
    for(let j=-1;j<=1;j++)for(let b=-2;b<=2;b++)
      k.form(stud,0x88908e,point(-2.55+b*.063,t+j*.061,y+.005+.00126*b))
  }
}

// Surveyed tangent at Chatham Road South. Silver double service doors
// between two banks of horizontal louvres. These are not public exits.
export function chathamVent(k:Kit){
  const {panel}=trim(k,chathamFace)
  panel(0x898b87,0,-.032,5.873,12.22,.13,3.895)
  for(let i=-5;i<=5;i++)panel(0xb5b3ac,1.107*i,-.092,7.582,1.099,.052,.421)
  for(const [s,width,y] of [[-2.02,7.66,5.79],[4.99,1.755,6.02]]){
    panel(0x273338,s,-.118,y,width,.047,2.58)
    for(let j=0;j<26;j++)panel(j%3===1?0x828e91:0x95a1a4,s,-.14,y-1.21+.096*j,width-.072,.05,.056)
    const n=Math.ceil(width/1.4)
    for(let j=0;j<=n;j++)panel(0xaeb2b1,s-width/2+width*j/n,-.132,y,.044,.086,2.64)
  }
  panel(0x343c41,2.96,-.121,5.598,2.096,.044,2.626)
  for(const sign of [-1,1]){
    panel(stainless,2.96+sign*.494,-.15,5.585,.977,.025,2.524,0xb3b8b8)
    panel(0x414546,2.96+sign*.112,-.169,5.424,.029,.018,.255)
    panel(0x989d9f,2.96+sign*.494,-.163,4.53,.964,.011,.16)
  }
}
