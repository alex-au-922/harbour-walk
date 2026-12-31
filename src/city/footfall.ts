import {levelOf} from './cabinWalk.ts'
import {assignedToVisitor,berthCount,type FerryDeck} from './ferryDeck.ts'
import type {Person} from '../world.ts'
import type {Passage} from './itinerary.ts'

type Point={x:number;y?:number;z:number}
const cabins=(deck:FerryDeck)=>Array.from({length:berthCount},(_,i)=>i).filter(i=>assignedToVisitor(i,deck))
const guests={lower:cabins('lower'),upper:cabins('upper')}

// Match collision neighbours at street level. A person near the edge of
// the search circle contributes almost nothing, with a smooth vertical
// falloff to exclude different decks, flyovers and the pier above us.
export function proximity(listener:Point,source:Point){
  const dy=Math.abs((listener.y??0)-(source.y??0))
  if(dy>=1.8)return 0
  const d2=(listener.x-source.x)**2+(listener.z-source.z)**2
  const horizontal=Math.max(0,1-d2/5.8**2)
  return horizontal*horizontal*(1-Math.max(0,dy-.65)**2/1.15**2)
}

export function footfall(now:number,me:Person,nearby:readonly Point[],others:Iterable<Person>,passage:Pick<Passage,'onMap'|'passenger'>){
  const here=passage.onMap(now,me)
  const sail=me.onDeck?.[0]??(me.aboard?me.sail:0)
  let count=0
  if(sail){
    const deck=me.onDeck?levelOf(me.onDeck):me.deck??'upper'
    for (const i of guests[deck])count+=proximity(here,passage.passenger(now,sail,i,deck).pose)
  }else for(const body of nearby)count+=proximity(here,body)
  for(const peer of others)if(peer.id!==me.id)count+=proximity(here,passage.onMap(now,peer))
  return -Math.expm1(-.245*count)
}
