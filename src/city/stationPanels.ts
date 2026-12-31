import {BufferAttribute,type BufferGeometry} from 'three'
import {stationPlates} from './stationTurn.ts'
import {subtract} from './terminalShell.ts'

// KF124. The stair tower and lift share a lower passage. Trim the returns
// to the underside of the actual deck and the two flights. Dropping whole
// triangles for headroom upstairs also removed parts of the walls below.
export function stationPanels(g:BufferGeometry,faces:number[]){
  const p=g.getAttribute('position'),st=g.getAttribute('uv')
  const axis=stationPlates[1].axis,xyz:number[]=[],uv:number[]=[]
  // Terrain at the surveyed base corners. The long edges cross several
  // elevation cells, with up to 16 mm of convexity between the ends.
  const bases=[
    [-6.918,-.748,4.551],[1.965,-.990,4.110],[-6.135,-8.944,4.683],
    [-2.049,-8.554,4.511],[2.643,-8.106,4.231],[-1.614,5.650,4.130],[2.008,5.578,4.100],
  ]
  const points=Array.from({length:p.count},(_,id)=>{
    const x=p.getX(id)-axis.x,z=p.getZ(id)-axis.z
    const s=x*axis.u+z*axis.v,w=z*axis.u-x*axis.v
    if(p.getY(id)<4.75)for(const [a,b,y] of bases){
      if(Math.abs(s-a)<.006&&Math.abs(w-b)<.006)p.setY(id,y-.03)
    }
    return {id,xyz:[s,p.getY(id),w],uv:st?[st.getX(id),st.getY(id)]:[]}
  })
  p.needsUpdate=true
  function vertex(q:typeof points[number]){
    if(q.id>=0)return q.id
    q.id=p.count+xyz.length/3
    const [s,y,w]=q.xyz,{x,z}=axis.at(s,w)
    xyz.push(x,y,z)
    uv.push(...q.uv)
    return q.id
  }
  return {
    trim(a:number,b:number,c:number){
      const tri=[points[a],points[b],points[c]]
      const end=tri.every(({xyz:[s,,w]})=>w>=-8.14&&w<=-.98&&Math.abs(s-1.87+.095*w)<.062)
      if(!end&&!tri.every(({xyz:[s,,w]})=>w>=-1.05&&w<=-.74&&s>=-6.93&&s<=1.98)&&
        !tri.every(({xyz:[s,,w]})=>w>=5.57&&w<=5.70&&s>=-1.62&&s<=2.01))return false
      const pieces=end?subtract(tri,[1.8,2.7,6.32,11,-7,-1.94]):[tri]
      // Match the actual upper door reveal, keeping the closed shaft
      // wall continuous from street level to the 11.81 m gallery.
      const lift=tri.every(({xyz:[,,w]})=>w>=5.57&&w<=5.70)
      const sill=lift?11.55:9.55,lintel=lift?14.54:11.94
      for(const part of pieces)for(const poly of subtract(part,[-7,3,sill,lintel,-2,6]))
        for(let i=2;i<poly.length;i++)faces.push(vertex(poly[0]),vertex(poly[i-1]),vertex(poly[i]))
      return true
    },
    finish(){
      if(!xyz.length)return
      g.setAttribute('position',new BufferAttribute(new Float32Array([...p.array,...xyz]),3))
      if(st)g.setAttribute('uv',new BufferAttribute(new Float32Array([...st.array,...uv]),2))
    },
  }
}
