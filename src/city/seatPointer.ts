import * as T from 'three'
import {berthCount,ferrySeat,ferryLengthUnit as L,ferryBeamUnit as B,deckFloor,ferryHeightUnit,type FerryDeck} from './ferryDeck.ts'
import {levelOf,type Foot} from './cabinWalk.ts'
import type {P} from './atlas.ts'
import {citySeats,seatBank,seatHeight} from './city.ts'

type Frame=P&{yaw:number}
type Busy=(sail:number,deck:FerryDeck,id:number)=>boolean

// The pitch varies from the close-spaced ferry hall chairs to the broad
// timber terrace. Work in each individual board's frame, including on
// the curved promenade seats, so an angled view cannot swap neighbours.
const benches=citySeats.map((s,id)=>{
  let pitch=.83
  for(const i of [id-1,id+1]){
    const q=citySeats[i]
    if(q&&seatBank(i)===seatBank(id))pitch=Math.min(pitch,Math.hypot(q.x-s.x,q.z-s.z))
  }
  const h=seatHeight(id),width=pitch/2
  // The terrace seats are offset toward the front of the curved slats.
  // The three-place piazza benches share a rise with the four-place
  // timber ferry seats but have no vertical back to aim at.
  const terrace=id<18,piazza=h===.4525&&pitch>.75&&pitch<.77
  const depth=terrace?.35:piazza?.326:.29
  const board=new T.Box3(new T.Vector3(-width,-.08,-depth),new T.Vector3(width,.018,depth))
  const back=terrace?new T.Box3(new T.Vector3(-width,.08,.43),new T.Vector3(width,.675,.68)):
    !piazza&&[.4835,.4525,.4935,.444].includes(h)?
      new T.Box3(new T.Vector3(-width,0,.18),new T.Vector3(width,.42,.338)):undefined
  return {pitch,y:s.y+h,board,back}
})

export class BenchPointer{
  readonly group=new T.Group()
  private ray=new T.Raycaster()
  private at=new T.Vector2()
  private local=new T.Ray()
  private hit=new T.Vector3()
  private frame=new T.Matrix4()
  private end=new T.Vector3()
  private view=new T.Matrix4()
  private lens=new T.Matrix4()
  private fill=new T.MeshBasicMaterial({color:0xffc547,transparent:true,opacity:.64,depthWrite:false,toneMapped:false})
  private rim=new T.MeshBasicMaterial({color:0xffebad,depthWrite:false,toneMapped:false})
  pointed=-1
  occupied=false
  get current(){return this.occupied?-1:this.pointed}
  constructor(){
    this.group.name='City • pointed place'
    this.group.visible=false
    const box=new T.BoxGeometry()
    const stripe=(x:number,z:number,w:number,d:number,m:T.Material)=>{
      const pad=new T.Mesh(box,m)
      pad.position.set(x,m===this.fill?.021:.029,z)
      pad.scale.set(w,.012,d)
      pad.renderOrder=4
      this.group.add(pad)
    }
    stripe(0,-.025,1,.45,this.fill)
    for(const side of [-1,1]){
      stripe(side*.49,-.025,.028,.45,this.rim)
      stripe(0,-.025+side*.22,1,.016,this.rim)
    }
  }
  clear(){
    this.pointed=-1
    this.occupied=false
    this.group.visible=false
  }
  update(ids:readonly number[],busy:(id:number)=>boolean,camera?:T.PerspectiveCamera,
         obstruction?:(from:T.Vector3,to:T.Vector3)=>number){
    const id=this.pointed
    if(id<0||!ids.includes(id)){this.clear();return}
    if(camera){
      camera.updateMatrixWorld()
      if(!this.view.equals(camera.matrixWorld)||!this.lens.equals(camera.projectionMatrix)){
        this.point(ids,camera,(this.at.x+1)*innerWidth/2,(1-this.at.y)*innerHeight/2,busy,obstruction)
        return
      }
    }
    const s=citySeats[id],b=benches[id]
    this.occupied=busy(id)
    this.fill.color.setHex(this.occupied?0xe75b49:0xffc547)
    this.rim.color.setHex(this.occupied?0xffcbbe:0xffebad)
    this.group.position.set(s.x,b.y,s.z)
    this.group.rotation.y=s.a
    this.group.scale.x=b.pitch*.94
    this.group.visible=true
  }
  point(ids:readonly number[],camera:T.PerspectiveCamera,x:number,y:number,busy:(id:number)=>boolean,
        obstruction?:(from:T.Vector3,to:T.Vector3)=>number){
    this.clear()
    if(!ids.length)return -1
    camera.updateMatrixWorld()
    this.view.copy(camera.matrixWorld)
    this.lens.copy(camera.projectionMatrix)
    this.at.set(x*2/innerWidth-1,1-y*2/innerHeight)
    if(Math.abs(this.at.x)>1||Math.abs(this.at.y)>1)return -1
    this.ray.setFromCamera(this.at,camera)
    let best=Infinity,choice=-1
    for(const id of ids){
      const s=citySeats[id],b=benches[id]
      this.frame.makeRotationY(-s.a)
      this.local.copy(this.ray.ray)
      this.local.origin.sub(this.end.set(s.x,b.y,s.z))
      this.local.applyMatrix4(this.frame)
      for(const box of [b.board,b.back]){
        if(!box||!this.local.intersectBox(box,this.hit))continue
        const d=this.local.origin.distanceTo(this.hit)
        if(d>camera.near&&d<best){best=d;choice=id}
      }
    }
    if(choice>=0&&obstruction&&obstruction(this.ray.ray.origin,this.ray.ray.at(best,this.end))<best-.12)return -1
    this.pointed=choice
    this.update(ids,busy)
    return choice
  }
}
const spots=Array.from({length:berthCount},(_,id)=>{
  const seat=ferrySeat(id),end=Math.sign(seat.x)
  const x=seat.x*L,z=seat.z*B
  const cushion=new T.Box3(new T.Vector3(x-.27,.41,z-.395),new T.Vector3(x+.27,.51,z+.395))
  const back=new T.Box3(new T.Vector3(x-end*.1*L-.06,.63,z-.395),new T.Vector3(x-end*.1*L+.06,.9,z+.395))
  return {id,x,z,end,cushion,back}
})
export class SeatPointer{
  readonly group=new T.Group()
  private ray=new T.Raycaster()
  private at=new T.Vector2()
  private hit=new T.Vector3()
  private view=new T.Matrix4()
  private mesh=new T.Group()
  private selected=-1
  private pinned=false
  private pointed=-1
  constructor(){
    this.group.visible=false
    this.group.name='Ferry • pointed place'
    const light=new T.MeshBasicMaterial({color:0xffc547,transparent:true,opacity:.64,depthWrite:false,toneMapped:false})
    const trim=new T.MeshBasicMaterial({color:0xffebad,depthWrite:false,toneMapped:false})
    const stripe=(x:number,y:number,z:number,w:number,h:number,d:number,material:T.Material)=>{
      const m=new T.Mesh(new T.BoxGeometry(w,h,d),material)
      m.position.set(x,y,z)
      m.renderOrder=4
      this.mesh.add(m)
    }
    stripe(.052,.48,0,.506,.018,.76,light)
    for(const s of [-1,1]){
      stripe(.052+s*.253,.496,0,.022,.014,.78,trim)
      stripe(.052,.496,s*.38,.51,.014,.022,trim)
    }
    stripe(-.275,.772,0,.095,.186,.765,light)
    stripe(-.275,.88,0,.095,.014,.775,trim)
    this.group.add(this.mesh)
  }
  clear(){
    this.group.visible=false
    this.selected=-1
    this.pointed=-1
    this.pinned=false
  }
  get current(){return this.selected}
  get occupied(){return this.pointed>=0&&this.selected<0}
  private frame(b:Frame,q:Foot){
    this.group.position.set(b.x,b.y+deckFloor[levelOf(q)]*ferryHeightUnit,b.z)
    this.group.rotation.y=b.yaw
    this.group.updateMatrixWorld()
  }
  private show(id:number){
    this.selected=id
    if(id<0){this.group.visible=false;return}
    this.group.visible=true
    const s=spots[id]
    this.mesh.position.set(s.x,0,s.z)
    this.mesh.rotation.y=s.end>0?0:Math.PI
  }
  // Intersect the physical cushion and its reversible back. Reject taps
  // through the opposite bulkhead, on another deck or on occupied places.
  point(b:Frame,q:Foot,camera:T.PerspectiveCamera,clientX:number,clientY:number,busy:Busy,pin:boolean){
    this.frame(b,q)
    camera.updateMatrixWorld()
    this.at.set(clientX*2/innerWidth-1,1-clientY*2/innerHeight)
    this.ray.setFromCamera(this.at,camera)
    const ray=this.ray.ray.applyMatrix4(this.view.copy(this.group.matrixWorld).invert())
    let best=11,id=-1
    for(const s of spots){
      if(q[2]*s.end<1.91*L||Math.abs(s.x-q[2])>9.3)continue
      for(const box of [s.cushion,s.back]){
        if(!ray.intersectBox(box,this.hit))continue
        if(q[1]===0&&ray.origin.x*s.end<3.05*L){
          const atDoor=(3.05*L*s.end-ray.origin.x)/ray.direction.x
          if(Math.abs(ray.origin.z+atDoor*ray.direction.z)>1.56)continue
        }
        const d=ray.origin.distanceTo(this.hit)
        if(d<best){best=d;id=s.id}
      }
    }
    const allowed=id>=0&&!busy(q[0],levelOf(q),id)
    // A tap/click fixes the choice while the pointer travels to the
    // action button, even if it passes over a neighbouring cushion.
    if(pin||!this.pinned||this.occupied&&allowed){
      this.pinned=pin&&id>=0
      this.pointed=id
      this.show(allowed?id:-1)
    }
    return id
  }
  update(b:Frame,q:Foot,busy:Busy){
    this.frame(b,q)
    const s=spots[this.pointed]
    if(!s)return
    if(s.end*q[2]<1.91*L||Math.abs(s.x-q[2])>9.3)this.clear()
    else this.show(busy(q[0],levelOf(q),s.id)?-1:s.id)
  }
  nearest(q:Foot,busy:Busy){
    let distance=2.25,id=-1
    for(const s of spots){
      const d=Math.hypot(s.x-q[2],s.z-q[3])
      if(d<distance&&!busy(q[0],levelOf(q),s.id)){distance=d;id=s.id}
    }
    return id
  }
}
