import type {Edge,P,Walls} from './atlas.ts'

const at=(q:P|undefined,x:number,z:number)=>q&&Math.abs(q.x-x)<.01&&Math.abs(q.z-z)<.01

// Decimetre graph points. Move the shared piazza junction once on each
// of its three incident edges, leaving the rest of the graph connected.
export function fitDomeWalk(line:P[]){
  for(let i=line.length-1;i>=0;i--){
    const p=line[i]
    if(p.x< -223||p.x> -161||p.z<66||p.z>83||p.y<4.39||p.y>4.51)continue
    if(at(p,-173.3,67.3)){
      p.x=-172.5;p.z=67.38
      // Stay to the north of the return at (-165.5,66.9).
      if(at(line[i-1],-161.7,66.6))line.splice(i,0,{x:-165.5,y:p.y,z:67.85})
    }else if(at(p,-189.1,78.4)&&at(line[i-1],-185.9,80.9)&&at(line[i+1],-212,80.9)){
      // Follow the pavement outside the west wing, clear of the corner.
      p.z=80.65
    }else if(at(p,-222.2,82)&&at(line[i-1],-212,80.9)&&at(line[i+1],-223.6,98.6)){
      // Round the recessed entrance. The straight survey chord grazes
      // the masonry at (-214.45,81.00) before it reaches the ramp.
      p.z=82.6
      line.splice(i,0,
        {x:-213.15,y:p.y,z:81.03},{x:-214.7,y:p.y,z:81.9})
    }
  }
}

// B357271725101063A1. The 2D footprint closes the mouth of the ramp.
// The actual metre-high rails run alongside it. Keep both sides solid,
// including the return connecting the west rail to the existing wall.
export function fitDomeWall(walls:Walls,x:number,z:number,u:number,v:number){
  if(Math.abs(x+223.2)>.01||Math.abs(z-83.5)>.01||Math.abs(u+218.3)>.01||Math.abs(v-83.4)>.01)return false
  walls.add(u,v,-218.69,83.94)
  walls.add(-218.69,83.94,-222.69,98.13)
  walls.add(-223.75,81.75,-226.25,102.25)
  return true
}

// B357271725101063A1. Keep the 5 m soil triangles below the fan,
// including the inner corners. The approach remains at platform level.
export function fitDomePaving(grid:Uint16Array,index:(i:number,j:number)=>number){
  for(const x of [-225,-220])for(let z=80;z<=105;z+=5)grid[index(x/5,z/5)]=z===105?42:45
  grid[index(-215/5,105/5)]=38
}

export function domeFlight(e:Edge){
  return e.kind===12&&e.name==='香港太空館樓梯'&&at(e.line[0],-218.5,108.2)
}

// Outer edge, turn and return of the six risers, followed by the back
// of the landing. Wrap the surveyed chamfers with a thin stone finish.
// Geometry and walking use the same corners, even before tile streaming.
const rows=[
  [3.949,-226.58,108.76,-218.36,108.01,-212.82,103.03],
  [4.050,-226.40,108.07,-218.61,107.57,-213.78,102.54],
  [4.146,-226.34,107.45,-219.06,106.88,-215.15,101.88],
  [4.275,-226.25,106.70,-219.55,106.26,-216.30,101.27],
  [4.406,-226.15,106.01,-219.99,105.57,-217.52,100.69],
  [4.525,-226.09,105.26,-220.46,105.01,-218.68,100.08],
  [4.525,-225.57,98.81,-221.88,98.50,-218.88,100.00]
].map(([y,x,z,u,v,r,s])=>[{x,y,z},{x:u,y,z:v},{x:r,y,z:s}])
// The two actual side rails in the streamed survey. The far ends
// meet the same walls as fitDomeWall. No divider crosses the stair.
export const domeRails=[
  [-226.438,108.687,3.782,-225.938,105.25,4.448],
  [-225.938,105.25,4.448,-225.625,102.312,4.448],
  [-225.625,102.312,4.448,-226.25,102.25,4.448],
  [-212.875,103,3.871,-218.875,100,4.411],
  [-218.875,100,4.411,-222.688,98.125,4.411]
] as const

export const domeTreads=rows.slice(0,-1).flatMap((row,i)=>[0,1].map(j=>{
  const [a,b]=row.slice(j),[d,c]=rows[i+1].slice(j)
  return {a,b,c,d,y:a.y,base:i?rows[i-1][0].y:3.55}
}))

function inside(x:number,z:number,a:P,b:P){
  return (b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x)<=1e-8
}
export function domeFloor(x:number,z:number){
  if(x< -227||x> -212||z<98||z>109)return
  for(let i=domeTreads.length-1;i>=0;i--){
    const {a,b,c,d,y}=domeTreads[i]
    if(inside(x,z,a,b)&&inside(x,z,b,c)&&inside(x,z,c,d)&&inside(x,z,d,a))return y
  }
}
