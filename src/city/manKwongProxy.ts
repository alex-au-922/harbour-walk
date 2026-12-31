// Proxy 16673 spans 456 m of bridge. Only its two triangular feet at
// Pier 4 duplicate surveyed I342411649003063A0. The seaward foot crosses
// the guide by the tree, almost two metres off the true decagonal pier.
// Match each packed base to one existing corner of its soffit. Collapsing
// the fan to that corner leaves two triangles under the first opening and
// one under the second. The roof and adjoining spans keep their indices.
const bases=[
  [[5867,44,-6745],[5880,47,-6764],[5896,53,-6743],[5868,126,-6758]],
  [[5898,49,-6876],[5914,54,-6892],[5933,46,-6875],[5905,109,-6881]],
]
export function trimManKwongProxy(p:Int16Array,meta:Int16Array,index:Uint16Array){
  if(!meta.includes(16673))return index
  const corners=bases.map(row=>row.map(()=>-1))
  for(let i=0;i<meta.length/4;i++){
    if(meta[i*4+3]!==16673)continue
    for(let r=0;r<bases.length;r++)for(let k=0;k<4;k++){
      const [x,y,z]=bases[r][k]
      if(p[3*i]===x&&p[3*i+1]===y&&p[3*i+2]===z)corners[r][k]=i
    }
  }
  const replace=new Map<number,number>()
  for(const [a,b,c,top] of corners){
    if(Math.min(a,b,c,top)<0)continue
    for(const base of [a,b,c])replace.set(base,top)
  }
  if(!replace.size)return index
  const remap=(i:number)=>replace.get(i)??i
  const kept=new Uint16Array(index.length)
  let n=0
  for(let i=0;i<index.length;i+=3){
    const a=remap(index[i]),b=remap(index[i+1]),c=remap(index[i+2])
    if((a===b||a===c||b===c)&&(a!==index[i]||b!==index[i+1]||c!==index[i+2]))continue
    kept[n++]=a;kept[n++]=b;kept[n++]=c
  }
  return kept.subarray(0,n)
}
