import * as T from 'three'
import { foodVans } from './avenueSite.ts'
import type { Point } from './christmasLights.ts'

const foil='#f2c274',ivory='#fff0cf',bronze='#6d3e27',ink='#152b35'
const font='"PingFang HK","Microsoft JhengHei",sans-serif'
const crafts=['導演','攝影','編劇','演員','配樂','剪接','美術','武術指導']
const menus=['原味　朱古力','熱奶茶　凍鴛鴦','小辣　中辣','牛油　奶醬','芒果　士多啤梨',
  '豉油　辣油','原味　鮮奶','少甜　少冰','花生醬　煉奶']
const hex=(rgb:number)=>'#'+rgb.toString(16).padStart(6,'0')
type Cell=[number,number,number,number]

// One local atlas for nine bilingual lightboxes, price-free menus, the
// promenade name and eight original impressions honouring film crafts.
export function avenueSigns(){
  const sheet=document.createElement('canvas')
  sheet.width=2048;sheet.height=1024
  const c=sheet.getContext('2d')!
  c.textAlign='center';c.textBaseline='middle'
  function text(value:string,x:number,y:number,size:number,width:number,tone:string){
    c.font='850 '+size+'px '+font;c.fillStyle=tone;c.fillText(value,x,y,width)
  }
  function border([x,y,w,h]:Cell,back:string,edge:string){
    c.fillStyle=back;c.fillRect(x,y,w,h)
    c.lineWidth=4;c.strokeStyle=edge;c.strokeRect(x+8,y+8,w-16,h-16)
  }
  function star(x:number,y:number,r:number,tone:string){
    c.beginPath()
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,k=i%2?r*.43:r
      const u=x+k*Math.sin(a),v=y-k*Math.cos(a)
      if(i)c.lineTo(u,v)
      else c.moveTo(u,v)
    }
    c.fillStyle=tone;c.fill()
  }
  const boards=foodVans.map(({title,sub,paint},i)=>{
    const x=(i%3)*512,y=Math.floor(i/3)*256
    const front:Cell=[x,y,512,172],menu:Cell=[x,y+172,512,84]
    border(front,hex(paint),foil)
    text(title,x+256,y+69,87,384,bronze)
    text(title,x+256,y+65,87,384,ivory)
    text(sub,x+256,y+132,29,421,ivory)
    for(const s of [-1,1])star(x+256+s*216,y+65,15,foil)
    border(menu,ivory,hex(paint))
    // The secondary panel is much squarer than the storage slot.
    // Compensate here so its two lines stay upright at the hatch.
    c.save();c.translate(x+256,y+215);c.scale(2.87,1)
    const [first,second]=menus[i].split('　')
    text(first,0,-14,25,149,ink);text(second,0,15,25,149,hex(paint))
    c.restore()
    return {front,menu}
  })
  const avenue:Cell=[0,768,1536,256]
  border(avenue,ink,foil)
  text('星 光 大 道',768,768+97,135,914,ivory)
  text('A V E N U E   O F   S T A R S',768,768+204,48,1041,foil)
  for(const s of [-1,1]){
    star(768+612*s,768+129,88,foil)
    star(768+612*s,768+129,53,ink)
  }
  // Vary finger spread, thumb angle and palm creases. Offset the light
  // return a few pixels to make each impression read as a casting.
  const prints=crafts.map((role,i):Cell=>{
    const x=1536+(i%2)*256,y=Math.floor(i/2)*256,side=i%2?1:-1
    border([x,y,256,256],i%3?'#be8753':'#b88051',foil)
    for(const j of [0,1]){
      const v=y+(j?0:4),tone=j?'#603921':'#f8cb8c'
      c.strokeStyle=tone;c.fillStyle=tone;c.lineCap='round'
      const palm=x+128+side*7
      c.beginPath();c.ellipse(palm,v+136,45,47,.09*side,0,Math.PI*2);c.fill()
      for(let f=0;f<5;f++){
        const a=side*(f<4?(f-1.32)*(.14+.018*i):-.85)
        const u=palm+side*(f<4?(f-1.51)*21:-36),h=v+(f<4?109:147)
        const length=[60,78,69,51,54][f]+3*Math.sin(i+f)
        c.lineWidth=f<4?17:23
        c.beginPath();c.moveTo(u,h);c.lineTo(u+length*Math.sin(a),h-length*Math.cos(a));c.stroke()
      }
    }
    c.strokeStyle='#9c6b48';c.lineWidth=3
    for(const h of [122,142]){
      c.beginPath();c.moveTo(x+102,y+h+7);c.quadraticCurveTo(x+124,y+h-12,x+159,y+h);c.stroke()
    }
    star(x+37,y+40,15,ivory)
    text(role,x+128,y+215,32,198,'#402b20')
    return [x,y,256,256]
  })
  const position:number[]=[],index:number[]=[],uv:number[]=[]
  function place(cell:Cell,center:Point,right:Point,up:Point){
    const [x,y,w,h]=cell,base=position.length/3
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      for(let i=0;i<3;i++)position.push(center[i]+(u*right[i]+v*up[i])*.5)
      uv.push((x+w/2+u*(w/2-2))/sheet.width,1-(y+h/2-v*(h/2-2))/sheet.height)
    }
    index.push(base,base+1,base+2,base,base+2,base+3)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
    const map=new T.CanvasTexture(sheet)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map}))
    mesh.name='Avenue of Stars signs and cast handprints'
    return mesh
  }
  return {boards,avenue,prints,place,finish}
}
export type AvenueSigns=ReturnType<typeof avenueSigns>
