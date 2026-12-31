import {oceanRails} from './oceanStair.ts'
import type { Walls } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// The outer pier models have no traversable interiors. Follow their actual
// lower façades, including the 2.14 m recessed bay of Pier 4. Join the two
// existing side walls at their original decimetre endpoints.
type Point=[number,number]
export const pierFronts:Point[][]=[
  [[1168.4,-656.7],[1168.639,-657.801],[1165.49,-658.599],[1164.964,-656.525],
    [1155.726,-658.869],[1156.251,-660.941],[1153.073,-661.747],[1152.876,-660.916],[1150.9,-661.4]],
  [[1059.4,-687.7],[1058.662,-687.985],[1058.955,-688.936],[1074.257,-684.213],
    [1073.965,-683.263],[1076,-682.6]],
  [[977.8,-715.1],[980.828,-714.125],[981.196,-715.149],[966.277,-720.498],
    [965.91,-719.475],[961.2,-721.1]]
]
export function islandFront(walls:Walls,x:number,z:number,u:number,v:number){
  if(x<960||x>1170||z< -725||z> -650)return false
  for(const line of pierFronts){
    const head=line[0],tail=line[line.length-1]
    if(Math.hypot(head[0]-x,head[1]-z,tail[0]-u,tail[1]-v)>.01)continue
    for(let i=1;i<line.length;i++)walls.add(...line[i-1],...line[i])
    return true
  }
  return false
}

export function thresholdBarriers(m:Barriers){
  // Climb the central steps. The escalator beside them remains closed.
  oceanRails(m)
  m.span(112.63,147.155,4.09,114.97,146.666,4.14,.087,-.17,1.26)
  m.span(112.63,147.155,4.09,112.91,148.478,4.07,.063,-.17,1.26)
  // The low apron returns along the waterfront wall. Three tall posts project
  // past the stair fascia and the thinner map outline behind it.
  m.span(124.102,144.203,0,127.402,160.041,0,.014,4.56,5.084)
  m.span(123.906,144.523,0,124.094,145.380,0,.354,4.482,14.556,true)
  m.span(124.903,149.350,0,125.030,150.030,0,.38,4.343,14.556,true)
  m.span(125.922,154.222,0,126.049,154.903,0,.364,4.267,14.556,true)
  // B345561649901063A0. Two separate enclosed stair flights at Pier 6.
  // Match their sloping profiles and the posts, keeping the pier doors
  // and the open path between the flights free.
  m.span(957.854,-722.299,4.488,959.489,-719.114,6.68,1.584,-.78,0,true)
  m.span(959.257,-722.717,0,959.257,-722.717,0,.11,4.569,7.374)
  m.span(956.722,-721.517,0,956.722,-721.517,0,.11,4.513,7.073)
  m.span(988.641,-711.187,4.153,987.627,-710.704,4.153,1.456,0,2.208,true)
  m.span(987.627,-710.704,4.153,985.581,-709.734,5.825,1.456,0,2.48,true)
  m.span(983.338,-713.916,0,983.338,-713.916,0,.17,4.324,7.095)
  m.span(985.001,-711.604,0,985.001,-711.604,0,.267,4.324,8.706)
  // Physical pulls on closed doors project in front of the glass.
  m.span(46.31,108.656,4.07,47.2,108.456,4.07,.124,-.1,2.55)
  m.span(1066.22,-686.692,4.13,1066.986,-686.454,4.13,.121,-.1,2.55)
}
