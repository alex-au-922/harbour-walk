import * as T from 'three'

// Keep the capture camera fixed until the next render. Between renders the
// current eye moves relative to that capture, even when the camera only bobs.
export function harbourMirror(level:number){
  const camera=new T.PerspectiveCamera()
  camera.layers.set(1)
  camera.near=.4
  const projection=new T.Matrix4(),shift=new T.Vector4()
  const inverseDepth=new T.Vector2()
  const origin=new T.Vector3(),forward=new T.Vector3(),bearing=new T.Vector3()
  let captured=-Infinity,previousSun=-1

  function update(view:T.PerspectiveCamera,now:number,sun:number,flash:number,force:boolean){
    view.getWorldDirection(forward)
    if(forward.y>Math.sin(view.fov*Math.PI/360)+.02)return false
    origin.copy(view.position)
    origin.y=2*level-view.position.y
    forward.y=-forward.y
    const fov=Math.min(144,view.fov*1.12+5)
    const cos=forward.dot(bearing),travel=origin.distanceToSquared(camera.position)
    const still=travel<.5&&cos>.99983
    const interval=still&&flash<=.001?280:55
    // A fast pan can use up the overscan before the next timed refresh.
    if(!force&&Math.abs(previousSun-sun)<.045&&view.aspect===camera.aspect&&view.far===camera.far&&
       fov===camera.fov&&cos>.997&&travel<4&&now-captured<interval){
      shift.set(origin.x-camera.position.x,origin.y-camera.position.y,origin.z-camera.position.z,0)
        .applyMatrix4(projection)
      return false
    }
    captured=now;previousSun=sun;bearing.copy(forward)
    camera.fov=fov
    camera.aspect=view.aspect
    camera.far=view.far
    camera.updateProjectionMatrix()
    camera.position.copy(origin)
    camera.lookAt(forward.add(origin))
    camera.updateMatrixWorld()
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    inverseDepth.set(1/camera.near,1/camera.far)
    shift.set(0,0,0,0)
    return true
  }
  return {camera,projection,shift,inverseDepth,update}
}
