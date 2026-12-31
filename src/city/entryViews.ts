import {PerspectiveCamera,WebGLRenderTarget,type WebGLRenderer,type Scene} from 'three'

// Submit tiny, offscreen draws behind the loading panel. Unlike shader
// compilation alone this uploads visible geometry, instance buffers and maps.
// The player's lens, controls, room clocks and display buffer never rotate.
export function entryViews(renderer:WebGLRenderer,scene:Scene,phone:boolean){
  const camera=new PerspectiveCamera(101,1.5)
  const target=new WebGLRenderTarget(phone?60:96,phone?40:64,{stencilBuffer:false})
  const turns=[Math.PI,Math.PI/2,-Math.PI/2,0]
  let next=0
  function dispose(){
    if(next<=turns.length){target.dispose();next=turns.length+1}
  }
  function advance(eye:PerspectiveCamera){
    if(next>=turns.length)return true
    camera.near=eye.near
    camera.far=eye.far
    camera.layers.mask=eye.layers.mask
    camera.position.copy(eye.position)
    camera.rotation.set(0,turns[next],0,'YXZ')
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const old=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(old)
    }
    if(++next<turns.length)return false
    dispose()
    return true
  }
  return {advance,dispose}
}
