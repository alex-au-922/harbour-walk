import * as T from 'three'
import { wheel, wheelCar, wheelPoint, wheelSeats } from './wheelTrip.ts'

// Match the individual pads and tilted backs in wheelCar.interior. A single
// horizontal plane would miss the backs and could select the row behind.
const box=(x:number,y:number,z:number)=>new T.Box3(
  new T.Vector3(-x/2,-y/2,-z/2),new T.Vector3(x/2,y/2,z/2))
const cushion=box(.5,.108,.89),back=box(.072,.387,.877)
const places=wheelSeats.map(({x,z},id)=>{
  const side=Math.sign(x)
  const pad=new T.Matrix4().makeTranslation(x,.406,z)
  const rest=new T.Matrix4().makeRotationZ(-side*.09).setPosition(side*.996,.677,z)
  return {id,pieces:[[pad.invert(),cushion],[rest.invert(),back]] as const}
})

export class WheelPointer {
  readonly group=new T.Group()
  private ray=new T.Raycaster()
  private local=new T.Ray()
  private at=new T.Vector2()
  private hit=new T.Vector3()
  private transform=new T.Matrix4()
  private stop=-1
  private frameTime=0
  pointed=-1
  walking=-1
  occupied=false
  constructor(){
    const group=this.group
    group.name='Wheel • pointed seat'
    group.visible=false
    const gold=new T.MeshBasicMaterial({color:0xffbd32,transparent:true,opacity:.68,toneMapped:false,depthWrite:false})
    const line=new T.MeshBasicMaterial({color:0xffecaa,toneMapped:false,depthWrite:false})
    const stripe=(material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0)=>{
      const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material)
      mesh.position.set(x,y,z);mesh.rotation.z=tilt;mesh.renderOrder=4
      group.add(mesh)
    }
    // The local +x edge points towards the window on either bench.
    stripe(gold,-.043,.465,0,.39,.009,.84)
    stripe(gold,.16,.677,0,.014,.38,.849,-.09)
    stripe(line,.176,.864,0,.019,.016,.86,-.09)
    stripe(line,-.238,.469,0,.018,.014,.86)
    for(const s of [-1,1])stripe(line,-.044,.469,s*.42,.404,.014,.016)
  }
  clear(){
    this.pointed=this.walking=-1
    this.occupied=this.group.visible=false
  }
  get target(){return this.walking>=0?this.walking:this.pointed}
  frame(stop:number,now:number,busy:boolean){
    this.stop=stop
    this.frameTime=now
    this.update(stop,now,busy)
  }
  update(stop:number,now:number,busy:boolean){
    const seat=wheelSeats[this.target]
    this.occupied=!!seat&&busy
    this.group.visible=!!seat&&!busy
    if(!this.group.visible)return
    const car=wheelCar(stop,stop===this.stop?this.frameTime:now),p=wheelPoint(car.x+seat.x,seat.z)
    this.group.position.set(p.x,car.y,p.z)
    this.group.rotation.y=wheel.yaw+(seat.x<0?Math.PI:0)
  }
  point(stop:number,now:number,camera:T.PerspectiveCamera,x:number,y:number){
    // Locate the moving car at the same time as the last camera frame.
    const car=wheelCar(stop,stop===this.stop?this.frameTime:now),centre=wheelPoint(car.x,0)
    this.transform.makeRotationY(wheel.yaw).setPosition(centre.x,car.y,centre.z).invert()
    this.at.set(2*x/innerWidth-1,1-2*y/innerHeight)
    camera.updateMatrixWorld()
    this.ray.setFromCamera(this.at,camera)
    const ray=this.ray.ray.applyMatrix4(this.transform)
    let distance=Infinity,seat=-1
    for(const {id,pieces} of places)for(const [inverse,bounds] of pieces){
      this.local.copy(ray).applyMatrix4(inverse)
      if(!this.local.intersectBox(bounds,this.hit))continue
      const d=this.hit.distanceTo(this.local.origin)
      if(d<distance&&d>=camera.near){distance=d;seat=id}
    }
    this.pointed=seat
    return seat
  }
}
