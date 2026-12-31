// The water scene uses city coordinates. Firework points are children of
// two nested groups with a separate origin and uniform scale.
const shellScale=1.68*3.08
const originY=3+1.68*1.45*(3.08-1)
// Keep the five camera landmarks fixed. From the two shores the second
// row fills the gaps in the first, clear of the ferry and the junk's oval.
export const stations=[
  [-48,109,-.38],[-24,100,-.29],[0,100,-.34],[24,100,-.25],[48,100,-.32],
  [-34,118,-.24],[-1,116,-.44],[24,116,-.31],[46,116,-.42],
].map(([x,depth,yaw])=>({x,depth,yaw}))
export const sites=stations.map(({x,depth,yaw})=>({
  x:214+x*shellScale,z:40-depth*shellScale,yaw,
}))
// The rehearsal fleets flank the central barrage when viewed from either
// promenade. Leave room for the portrait lens and the 2027 inscription.
export const droneSites=[{x:-31,y:426,z:-791},{x:527,y:309,z:-394}]
// HK1980 E837130 N816684, over the water north of the Causeway Bay
// shelter breakwater. This distant flight has its own viewing direction.
export const causewayDroneSite={x:-1610,y:315,z:-496}

// Marks on the scenery and the cue origins use the same local coordinates.
// Precompute each conversion once, including the vessel's bearing.
export const rackMarks=Array.from({length:10},(_,i)=>({x:((i%5)-2)*5.76,z:i<5?-2.42:2.42}))
export const dotMarks=rackMarks.flatMap(r=>Array.from({length:15},(_,i)=>({
  x:r.x+((i%5)-2)*.77,y:4.97,z:r.z+(Math.floor(i/5)-1)*.81
})))
const origins=sites.map(p=>{
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  return dotMarks.map(q=>Object.freeze({
    x:(p.x+c*q.x+s*q.z-214)/shellScale,
    y:(q.y-originY)/shellScale,
    z:(p.z-s*q.x+c*q.z-40)/shellScale,
  }))
})
export function launchPoint(site:number,seed:number){
  const marks=origins[site]
  return marks[(seed>>>0)%marks.length]
}
