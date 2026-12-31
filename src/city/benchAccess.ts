// Fixed seats are part of the room's ordinary seat namespace. The index
// below is local to the player. Never use a projection through a wall, a
// different storey or the back of a waiting room as a boarding shortcut.
import {angular} from '../world.ts'
import {barriers} from './barriers.ts'
import {terminalFloor} from './terminalFloor.ts'
import type {Atlas,P} from './atlas.ts'
import {citySeats,seatBank} from './city.ts'
import {joinFloor,stepTarget} from './walking.ts'

type Coast=Parameters<typeof stepTarget>[1]
const reach=2.15
const key=(x:number,z:number)=>Math.floor(x/4)+4096*Math.floor(z/4)
const nearby=new Map<number,number[]>()
citySeats.forEach(({x,z},id)=>{
  // Bin each seat into the handful of 4 m squares that can reach it.
  for(let u=Math.floor((x-reach)/4);u<=Math.floor((x+reach)/4);u++)
    for(let v=Math.floor((z-reach)/4);v<=Math.floor((z+reach)/4);v++){
      const tile=u+4096*v,ids=nearby.get(tile)
      if(ids)ids.push(id)
      else nearby.set(tile,[id])
    }
})

// Against a wall, start third person over the aisle so the guest is
// visible. An unobstructed waterfront bench keeps the view out to sea.
export function benchView(atlas:Atlas,id:number,first:boolean){
  const s=citySeats[id]
  if(first)return {yaw:angular(-s.a),pitch:.025}
  const wall=terminalFloor(s.x,s.z,s.y,true)!=null||
    barriers(atlas).hit(s.x+.73*Math.sin(s.a),s.y+.85,s.z+.73*Math.cos(s.a),.42,1.09)
  return {yaw:angular((wall?Math.PI-.22:0)-s.a),pitch:-.232}
}
export const benchRadius=2.7

export function benchExit(atlas:Atlas,coast:Coast,id:number){
  const seat=citySeats[id]
  if(!seat)return
  const c=Math.cos(seat.a),s=Math.sin(seat.a)
  for(const front of [.94,1.08,1.18,.84,.74,1.32,1.45])for(const side of [0,.18,-.18,.36,-.36]){
    const x=seat.x-s*front+c*side,z=seat.z-c*front-s*side
    const p=stepTarget(atlas,coast,x,z,seat.y)
    if(p&&Math.abs(p.x-x)+Math.abs(p.z-z)<1e-5&&Math.abs(p.y-seat.y)<.4)return p
  }
}

// Reuse a result only while the walker stands at the same point. Room
// occupancy is applied afterwards so an arriving friend is seen instantly.
export class BenchAccess {
  private last?:P
  private ids:number[]=[]
  private exits=new Map<number,P>()
  exit(atlas:Atlas,coast:Coast,id:number){
    const cached=this.exits.get(id)
    if(cached)return cached
    const exit=benchExit(atlas,coast,id)
    if(exit)this.exits.set(id,exit)
    return exit
  }
  near(atlas:Atlas,coast:Coast,p:P):readonly number[]{
    const last=this.last
    if(last&&last.x===p.x&&last.y===p.y&&last.z===p.z)return this.ids
    this.last={x:p.x,y:p.y,z:p.z}
    const distance=(i:number)=>Math.hypot(citySeats[i].x-p.x,citySeats[i].z-p.z)
    this.ids=[]
    for(const id of nearby.get(key(p.x,p.z))??[]){
      const s=citySeats[id]
      if(Math.abs(p.y-s.y)>.5||distance(id)>reach)continue
      const dx=p.x-s.x,dz=p.z-s.z
      if(dx*Math.sin(s.a)+dz*Math.cos(s.a)>-.18)continue
      const exit=this.exit(atlas,coast,id)
      if(!exit)continue
      const q=joinFloor(atlas,coast,p,exit.x,exit.z)
      if(q&&Math.abs(q.y-exit.y)<.08)this.ids.push(id)
    }
    return this.ids.sort((a,b)=>distance(a)-distance(b))
  }
  beside(atlas:Atlas,coast:Coast,id:number,taken:ReadonlySet<number>){
    const s=citySeats[id]
    if(!s)return -1
    let best=3.3,choice=-1
    for(const j of nearby.get(key(s.x,s.z))??[]){
      if(j===id||taken.has(j)||seatBank(j)!==seatBank(id))continue
      const spot=citySeats[j],d=Math.hypot(s.x-spot.x,s.z-spot.z)
      if(d<best&&this.exit(atlas,coast,j)){best=d;choice=j}
    }
    return choice
  }
}
