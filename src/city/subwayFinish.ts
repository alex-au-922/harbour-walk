import * as T from 'three'
import type {Kit} from '../model.ts'

// The Film Promotion and Facilitation Section's KS61 location survey
// describes a yellow/blue tiled station end and a cultural gallery.
// Generate the two glazes locally. One 8 by 8 repeat includes real grout,
// eased edges and slight differences between firings. Mipmaps filter the
// joints in a long view down the passage.
function ceramic(station:boolean){
  const n=256,pixels=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i>>5,y=j>>5,d=Math.min(i&31,j&31,31-(i&31),31-(j&31))
    const glaze=station?((x>>1)+(y>>1))%2?[60,121,159]:[226,186,91]:
      y===0&&x%2?[193,207,204]:[215,220,211]
    const tint=Math.sin(17*x+9*y)*3+Math.cos(i*3+j*7)*1.3
    const bevel=d===1?((i&31)===1||(j&31)===30?12:-14):0
    const k=(i+j*n)*4
    for(let c=0;c<3;c++)pixels[k+c]=d===0?151+c*2:glaze[c]+tint+bevel
    pixels[k+3]=255
  }
  const map=new T.DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return new T.MeshStandardMaterial({map,roughness:.51,metalness:.018})
}
const finishes=[ceramic(false),ceramic(true)]
const panels=new Map<string,T.BoxGeometry>()
export function subwayWall(k:Kit,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,station=false){
  const cols=Math.round(d/.19),key=cols+'/'+h.toFixed(3)
  let panel=panels.get(key)
  if(!panel){
    panel=new T.BoxGeometry()
    const {uv,position:p,normal}=panel.attributes
    for(let i=0;i<uv.count;i++){
      if(Math.abs(normal.getX(i))<.5)continue
      uv.setXY(i,(p.getZ(i)+.5)*cols/8,(p.getY(i)*h+y)/1.52)
    }
    panels.set(key,panel)
  }
  k.form(panel,finishes[station?1:0],[x,y,z],[w,h,d],[0,yaw,0])
}

const frame=new T.PlaneGeometry(),prints:T.MeshBasicMaterial[]=[]
function exhibition(index:number){
  if(prints[index])return prints[index]
  const canvas=document.createElement('canvas')
  canvas.width=768
  canvas.height=384
  const c=canvas.getContext('2d')!
  const [title,subtitle,base,paper]=[
    ['香港藝術館','HONG KONG MUSEUM OF ART','#21555f','#fef1cf'],
    ['香港太空館','HONG KONG SPACE MUSEUM','#1a2947','#f4e0bd'],
    ['香港文化中心','HONG KONG CULTURAL CENTRE','#a8362c','#fff0c7']
  ][index]
  c.fillStyle=base
  c.fillRect(0,0,768,384)
  const circle=(x:number,y:number,r:number,colour:string)=>{
    c.fillStyle=colour;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  if(index===0){
    circle(558,126,91,'#ed9e62')
    for(let j=0;j<5;j++){
      c.fillStyle=['#90b4a3','#558675','#315b5c','#e9d7ad','#40858b'][j]
      c.beginPath();c.moveTo(0,384)
      for(let x=0;x<=770;x+=5){
        const wave=Math.sin(x*.009+1.7*j)*35+Math.cos(.032*x+j)*9
        c.lineTo(x,248+j*26+wave*(j<3?1:.13)-119*Math.exp(-(((x-702)/107)**2)))
      }
      c.lineTo(770,384);c.fill()
    }
  }else if(index===1){
    for(let j=0;j<90;j++)circle(56+j*431%690,18+j*37%358,1+j%3*.46,paper)
    circle(572,175,114,'#dbae71')
    circle(602,151,104,'#b95a42')
    c.strokeStyle=paper;c.lineWidth=7;c.beginPath()
    c.ellipse(572,175,196,36,-.42,0,Math.PI*2);c.stroke()
  }else{
    for(let i=0;i<12;i++){
      c.fillStyle=i%2?'#d96842':'#781f37'
      c.beginPath();c.moveTo(435+i*26,0);c.lineTo(476+i*26,0)
      c.lineTo(648-i*18,384);c.lineTo(620-i*18,384);c.fill()
    }
    circle(594,208,84,paper);circle(575,193,76,'#cc593b')
  }
  c.fillStyle=base;c.fillRect(21,84,387,107)
  c.fillStyle=paper;c.font='bold 49px "PingFang HK",sans-serif';c.fillText(title,37,142)
  c.font='bold 19px Arial,sans-serif';c.fillText(subtitle,39,177)
  c.fillRect(38,61,52,7)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return prints[index]=new T.MeshBasicMaterial({map})
}

// The cases are thinner than the setback of the handrail. Their glazed
// fronts face the aisle, with a narrow cap concealing the strip light.
export function subwayGallery(k:Kit,x:number,z:number,y:number,ux:number,uz:number){
  for(const side of [-1,1])for(const s of [2.05,5.92]){
    const px=x+ux*s,pz=z+uz*s,yaw=Math.atan2(side*uz,-side*ux)
    const panel=(offset:number)=>[px-side*uz*offset,y,pz+side*ux*offset] as const
    k.block(0x415766,...panel(1.37),2.49,1.275,.062,[0,yaw,0])
    const [a,,b]=panel(1.334)
    k.lit(0xffedcf,a,y+.614,b,2.372,.019,.036,[0,yaw,0])
    const [u,,v]=panel(1.335)
    if(typeof document!=='undefined')
      k.form(frame,exhibition((side>0?1:0)+(s>3?1:0)),[u,y,v],[2.362,1.181,1],[0,yaw,0])
  }
}
