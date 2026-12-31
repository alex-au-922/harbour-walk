import type {Shore} from './atlas.ts'

// The TST fender is only a metre from the boarding ramp. A filtered
// coastline texel is wider than this gap. Use the same measured edges as
// the vertical bank and the walkable area within this narrow strip.
export function berthLines(shore:Shore){
  for(const path of shore.coast){
    const lines:number[][]=[]
    for(let i=2;i<path.length;i+=2){
      const x=path[i-2],z=path[i-1],u=path[i],v=path[i+1]
      if(!lines.length&&(x!==168.5||z!==-9.6))continue
      if(v<=z||u>=x||u<141.9||v>19.8)break
      const d=Math.hypot(u-x,v-z)
      // Unit normal points inland. The signed distance is linear in XZ.
      lines.push([z,v,x,(v-z)/d,(x-u)/d])
      if(u===141.9&&v===19.8)return lines
    }
  }
  return []
}

// The lower Kowloon Public Pier runs around the lookout on four straight
// banks. At 1.79 m per filtered texel the land mask can reveal water
// 30 cm behind a railing. Select by x along this monotonic chain. Keep the
// fender's dark coping treatment off the separate public-pier paving.
export function lookoutLines(shore:Shore){
  for(const path of shore.coast){
    const lines:number[][]=[]
    for(let i=2;i<path.length;i+=2){
      const x=path[i-2],z=path[i-1],u=path[i],v=path[i+1]
      if(!lines.length&&(x!==38||z!==-2.2))continue
      if(x<=u||u< -134.5)break
      const d=Math.hypot(x-u,z-v)
      lines.push([u,x,v,(v-z)/d,(x-u)/d])
      if(u===-134.5&&v===-57.4)return lines
    }
  }
  return []
}

// Ocean Terminal, south-facing side of the pier. Both the land polygon and the
// pier face carry the same 376 m edge. Keep the water between it and the
// flagpoles open. At this inside corner either positive half-plane is land.
export function oceanCorner(shore:Shore){
  for(const line of shore.coast)for(let i=2;i+3<line.length;i+=2){
    if(line[i]!==129.4||line[i+1]!==154||line[i-2]!==497.6||line[i-1]!==75.6||
       line[i+2]!==113.7||line[i+3]!==79.6)continue
    const x=line[i],z=line[i+1]
    const u=line[i-2]-x,v=z-line[i-1],a=x-line[i+2],b=z-line[i+3]
    const l=Math.hypot(u,v),r=Math.hypot(a,b)
    return {x,z,terminal:[v/l,u/l],forecourt:[-b/r,a/r]}
  }
}

export function berthStencil(shore:Shore){
  const lines=berthLines(shore)
  const f=(n:number)=>n.toFixed(8)
  const segments=lines.map(([z,v,x,a,b])=>
    `if(p.y>=${f(z)}&&p.y<${f(v)})quayGap=dot(p-vec2(${f(x)},${f(z)}),vec2(${f(a)},${f(b)}));`)
  const lookout=lookoutLines(shore).map(([x,u,z,a,b])=>
    `if(p.x>=${f(x)}&&p.x<${f(u)})walkGap=dot(p-vec2(${f(x)},${f(z)}),vec2(${f(a)},${f(b)}));`)
  const elbow=oceanCorner(shore)
  const basin=elbow?`
  if(p.x>111.&&p.x<497.6&&p.y>79.6&&p.y<157.){
    vec2 corner=p-vec2(${f(elbow.x)},${f(elbow.z)});
    float terminal=dot(corner,vec2(${elbow.terminal.map(f).join(',')}));
    float forecourt=dot(corner,vec2(${elbow.forecourt.map(f).join(',')}));
    float edge=max(terminal,forecourt);
    if(abs(edge)<2.2)m.r=step(0.,edge);
  }`:''
  return `float quayGap=10.;
  if(p.x>=139.&&p.x<=171.&&p.y>=-9.6&&p.y<19.8){
    ${segments.join('\n    ')}
    if(abs(quayGap)<2.2)m.r=step(0.,quayGap);
  }else if(p.x>=-134.5&&p.x<38.&&p.y>=-71.&&p.y<1.){
    float walkGap=10.;
    ${lookout.join('\n    ')}
    if(abs(walkGap)<2.2)m.r=step(0.,walkGap);
  }${basin}`
}

