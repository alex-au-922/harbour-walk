import * as T from 'three'
import {random} from '../world.ts'
import type {Atlas} from './atlas.ts'
import type {Light} from './weather.ts'
import {Decorations,frame,winterMaterials,type Point} from './christmasLights.ts'
import {shoreLines} from './shoreRails.ts'
import {taxiRails,piazzaSeats,avenueLamps,docksideLamps,docksideBeds} from './westStreetSite.ts'

// One small indexed mesh per reach. All the joinery, fittings and finishes
// are built here without extra material maps or runtime image requests.
function block(d:Decorations,at:ReturnType<typeof frame>,x:number,y:number,z:number,
  width:number,height:number,depth:number,tone:number,gloss=20){
  const a=x-width/2,b=x+width/2,h=y+height/2,k=y-height/2,u=z-depth/2,v=z+depth/2
  d.quad(at(a,h,u),at(a,h,v),at(b,h,v),at(b,h,u),tone,gloss)
  d.quad(at(a,k,u),at(b,k,u),at(b,k,v),at(a,k,v),tone,gloss)
  for(const j of [a,b])d.quad(at(j,k,u),at(j,h,u),at(j,h,v),at(j,k,v),tone,gloss)
  for(const j of [u,v])d.quad(at(a,k,j),at(b,k,j),at(b,h,j),at(a,h,j),tone,gloss)
}

function interchange(d:Decorations,atlas:Atlas){
  for(const [x,z,a,b] of taxiRails){
    const length=Math.hypot(a-x,b-z),n=Math.ceil(length/1.86)
    const dx=(a-x)/length,dz=(b-z)/length
    const at=(s:number,h:number,v=0):Point=>{
      const u=x+dx*s-dz*v,w=z+dz*s+dx*v
      return [u,atlas.ground(u,w)+h,w]
    }
    for(let i=0;i<=n;i++){
      const s=length*i/n,t=length*(i+1)/n
      d.drum(at(s,-.04),.061,.174,0x536268,59,8)
      d.drum(at(s,.128),.034,.886,0x76898b,94,8)
      d.drum(at(s,.933),.04,.056,0x526062,73,8)
      if(i===n)break
      for(const h of [.209,.795,1.005])
        d.tube([at(s,h),at(t,h)],h<1?.022:.032,0x869393,96,6)
      for(let j=1;j<13;j++){
        const u=s+j*(t-s)/13
        d.tube([at(u,.211),at(u,.791)],.011,0x68777c,61,4)
      }
      // Jointed stone coping with a narrow chamfer above the asphalt.
      for(const u of [s,(s+t)/2]){
        const v=u+(t-s)/2-.009
        d.quad(at(u,.07,-.112),at(v,.07,-.112),at(v,.07,.105),at(u,.07,.105),0xb2aa9d)
        for(const side of [-.112,.105])
          d.quad(at(u,.07,side),at(v,.07,side),at(v,-.02,side),at(u,-.02,side),0x847e75)
      }
    }
  }
}

function piazza(d:Decorations,atlas:Atlas){
  const wood=[0xae7951,0x956849,0xb98862,0xb78250,0xa9784a]
  for(const [i,{x,z,yaw}] of piazzaSeats.entries()){
    const at=frame([x,atlas.ground(x,z),z],yaw)
    for(const side of [-1,1]){
      block(d,at,side*.829,.153,0,.119,.438,.431,0x444c4b,80)
      block(d,at,side*.829,.063,0,.182,.055,.569,0x313938,61)
      block(d,at,0,.343,side*.195,2.378,.083,.072,0x483b30)
    }
    for(let j=0;j<26;j++)
      block(d,at,(j-12.5)*.094,.417,0,.087,.071,.651,wood[(j*7+i+Math.floor(j/7))%wood.length])
  }
  // Grazing ground lights in the existing palm wells. Keep the pools and
  // their sailing lanterns, and the open strip in front of the tower clear.
  for(const [a,b] of [[-9.95,-9.29],[-36.65,-32.31]])for(const side of [-1,1]){
    for(let i=-2;i<=2;i++){
      const x=a+.758*5.22*i-.652*5.31*side,z=b+.652*5.22*i+.758*5.31*side
      const y=atlas.ground(x,z)
      d.drum([x,y+.074,z],.103,.044,0x4c4a3d,65,10)
      d.drum([x,y+.118,z],.081,.011,0xffedbd,244,10)
      d.bulb([x,y+.157,z],.96,0xffd194)
    }
  }
}

function docksideGarden(d:Decorations){
  const rnd=random(3768)
  const stalks=[0x616633,0x788038,0x98a050,0x455632,0x6a823f,0x8c894b]
  for(const {x,y,z,yaw} of docksideBeds){
    const at=frame([x,y,z],yaw)
    block(d,at,0,.019,0,6.23,.16,1.19,0x40403a,62)
    block(d,at,0,.305,0,6.39,.456,1.35,0x8b887b,70)
    block(d,at,0,.538,0,6.4,.024,1.36,0xb9b6a6,86)
    block(d,at,0,.545,0,6.245,.021,1.2,0x483c2d,0)
    for(const side of [-1,1])for(let i=-2;i<=2;i++)
      block(d,at,i*1.064,.309,.676*side,.012,.439,.007,0x555243)
    // Four staggered rows of folded, partly dry ornamental grasses.
    for(let i=0;i<26;i++)for(let j=0;j<4;j++){
      const u=-2.94+i*.231+.079*rnd(),v=-.452+.255*j+.103*rnd()
      const h=.18+.266*rnd()+.084*Math.sin(.53*i+.71*z)
      for(let k=0;k<8;k++){
        const a=2.4*k+rnd()*.65,c=Math.cos(a),s=Math.sin(a)
        const tone=stalks[Math.floor(rnd()*stalks.length)],w=.035+rnd()*.039
        const length=.16+.178*rnd(),lift=h*(.69+.46*rnd())
        const left=at(u-.114*c-w*s,.56+.64*lift,v-.114*s+w*c)
        const right=at(u-.114*c+w*s,.56+.64*lift,v-.114*s-w*c)
        d.tri(at(u,.547,v),left,right,tone)
        d.tri(left,at(u-length*c,.56+lift,v-length*s),right,tone+0x111108)
      }
    }
  }
}

function post(d:Decorations,{x,y,z}:T.Vector3Like){
  const metal=0x393d40
  d.drum([x,y-.041,z],.131,.117,0x626462,86,10)
  d.drum([x,y+.06,z],.098,3.49,metal,68,10)
  d.drum([x,y+3.55,z],.103,.062,0x77796e,101,10)
  d.drum([x,y+3.612,z],.089,.469,0xffedcd,241,10)
  d.drum([x,y+4.081,z],.111,.073,metal,62,10)
  for(let i=0;i<4;i++){
    const u=x+.092*Math.cos(i*Math.PI/2),v=z+.092*Math.sin(i*Math.PI/2)
    d.tube([[u,y+3.604,v],[u,y+4.092,v]],.009,metal,41,4)
  }
  d.bulb([x,y+3.829,z],1.9,0xffeabc)
}

// Fit the existing balustrade rather than installing a second fence.
// Inward is to the right of the west-to-east chain. Keep the Avenue LEDs
// low on the kickboard beneath the garlands and below the handprint cap.
function trims(atlas:Atlas,museum:Decorations,stars:Decorations){
  for(const {points,avenue} of shoreLines(atlas)){
    if(!avenue&&points[0][0]!==55.62)continue
    for(let i=1;i<points.length;i++){
      const [a,b,h]=points[i-1],[c,e,k]=points[i]
      if(avenue?e>27.41:a> -144)continue
      const length=Math.hypot(c-a,e-b),dx=(e-b)/length,dz=(a-c)/length
      const edge=(t:number,y:number,offset=0):Point=>
        [a+(c-a)*t+dx*offset,h+(k-h)*t+y,b+(e-b)*t+dz*offset]
      if(avenue){
        // Two faces of the light ribbon, visible from the promenade and
        // from the ferry. Do not put lights across the K11 landward spur.
        const inset=a> -362?.552:.529
        for(const side of [inset,-.29]){
          stars.quad(edge(0,.111,side),edge(1,.111,side),edge(1,.154,side),edge(0,.154,side),0xf6efd9,232)
          stars.quad(edge(0,.154,side),edge(1,.154,side),edge(1,.162),edge(0,.162),0x605955,61)
        }
      }else{
        // Rounded bronze-coloured handrail capping with the fine,
        // horizontal cables visible outside the Museum of Art.
        museum.tube([edge(0,1.091),edge(1,1.091)],.073,0xa17b60,64,9)
        for(const y of [.286,.501,.719,.938])
          museum.tube([edge(0,y),edge(1,y)],.008,0x617072,67,4)
      }
    }
  }
}

export function westStreet(scene:T.Scene,atlas:Atlas,light:Light){
  const station=new Decorations(),court=new Decorations(),museum=new Decorations()
  const stars=new Decorations(),dock=new Decorations()
  interchange(station,atlas)
  piazza(court,atlas)
  trims(atlas,museum,stars)
  for(const lamp of avenueLamps)post(stars,lamp)
  for(const lamp of docksideLamps)post(dock,lamp)
  docksideGarden(dock)
  const {paint,bulbs}=winterMaterials(light,{value:0},light.noiseTex.value)
  const areas=[
    station.build('Star Ferry taxi kerb',paint,bulbs,0),
    court.build('Cultural Centre Piazza A',paint,bulbs,3),
    museum.build('Museum quay fittings',paint,bulbs,0),
    stars.build('Avenue ribbon and lighting',paint,bulbs,0),
    dock.build('Dockside promenade lighting',paint,bulbs,0)
  ]
  for(const {solid,bulbs} of areas){
    solid.layers.enable(2)
    scene.add(solid)
    if(bulbs.geometry.attributes.position.count)scene.add(bulbs)
  }
  return (eye:T.Vector3)=>{
    for(const {solid,bulbs,bounds} of areas){
      const d=bounds.distanceToPoint(eye)
      solid.visible=d<151
      bulbs.visible=d<100&&light.sun.value<1
    }
  }
}
