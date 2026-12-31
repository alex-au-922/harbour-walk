import {encodeStyle,stature,styleOf,type Appearance,type Hair,type HairColor} from '../avatar.ts'
import {starterLook} from '../lookStorage.ts'
import {palettes,garmentHem} from './appearance.ts'
import {hairShades} from './personHair.ts'
import type {Visitor} from './crowdPlan.ts'

// The eight cuts match the existing instanced batches. Each row of
// eight keeps the same outerwear, phone hand and basic hair silhouette.
// A complete combination is chosen once, never rolled on a LOD change.
const alternatives: [HairColor, Partial<Appearance>, Hair?][] = [
  ['brown',    {face:2,frame:2,skin:4,iris:0,topColor:3,bottom:1,bottomColor:4,shoeColor:2}],
  ['black',    {face:0,frame:3,skin:2,eyes:1,earrings:2,topColor:4,bottomColor:7,shoeColor:7}],
  ['brown',    {face:1,frame:2,skin:0,iris:2,topColor:0,bottom:0,bottomColor:1,shoeColor:0}],
  ['chestnut', {face:3,frame:3,skin:3,eyes:1,topColor:6,bottom:1,bottomColor:2,shoeColor:0}],
  ['ash',      {face:4,frame:3,skin:4,brows:2,topColor:2,bottomColor:0,shoeColor:1}],
  ['black',    {face:0,frame:1,skin:0,iris:0,topColor:5,bottom:1,bottomColor:7,shoeColor:7}],
  ['brown',    {face:3,frame:3,skin:1,nose:2,topColor:1,bottom:1,bottomColor:0,shoeColor:0}],
  ['black',    {face:1,frame:2,skin:1,mouth:1,earrings:2,topColor:3,bottomColor:6,shoeColor:1}],

  // 16–23. Earth colours and denim. The phone carriers wear long coats.
  ['espresso', {face:4,head:5,frame:3,skin:1,eyes:4,ears:4,nose:1,mouth:2,topColor:2,bottom:2,bottomColor:5,shoes:3,shoeColor:2,iris:6},'undercut'],
  ['walnut',   {face:1,head:4,frame:1,skin:2,eyes:3,ears:5,nose:2,mouth:4,topColor:0,bottomColor:6,shoeColor:1,iris:7},'halfup'],
  ['black',    {face:2,head:7,skin:4,eyes:5,ears:2,nose:4,mouth:3,topColor:4,bottom:0,bottomColor:3,shoeColor:8},'curls'],
  ['plum',     {face:5,head:8,skin:3,eyes:4,ears:1,nose:3,mouth:5,topColor:0,bottom:1,bottomColor:3,shoes:3,shoeColor:7},'long'],
  ['black',    {face:0,head:1,frame:3,skin:1,eyes:5,ears:3,nose:5,mouth:2,topColor:3,bottomColor:8,shoeColor:7},'buzz'],
  ['brown',    {face:3,head:2,frame:2,skin:4,eyes:2,ears:5,nose:0,mouth:4,topColor:9,bottom:3,bottomColor:4,shoes:0,shoeColor:2,tailoring:3}],
  ['brown',    {face:4,head:3,skin:0,eyes:4,ears:2,nose:5,mouth:2,topColor:4,bottom:3,bottomColor:3,shoeColor:9,tailoring:3},'softpart'],
  ['chestnut', {face:5,head:6,frame:2,skin:2,eyes:1,ears:3,nose:4,mouth:3,earrings:3,topColor:1,bottomColor:2,shoeColor:2,iris:7}],

  // 24–31. Brighter knitwear beside quieter trousers and shoes.
  ['inkblue',  {face:2,head:7,frame:1,skin:2,eyes:1,ears:2,nose:5,mouth:4,topColor:7,bottom:1,bottomColor:3,shoeColor:1},'quiff'],
  ['black',    {face:5,head:8,skin:1,eyes:5,ears:4,nose:1,mouth:2,iris:1,topColor:1,bottom:0,bottomColor:0,shoeColor:9},'ponytail'],
  ['brown',    {face:0,head:1,frame:1,skin:2,eyes:3,ears:1,nose:0,mouth:5,topColor:2,bottom:3,bottomColor:2,shoes:3,shoeColor:0,iris:6},'short'],
  ['honey',    {face:0,head:6,frame:2,skin:0,eyes:1,ears:5,nose:4,mouth:3,topColor:3,bottom:0,bottomColor:1,shoeColor:2,iris:7},'lob'],
  ['brown',    {face:4,head:3,frame:2,skin:5,eyes:4,ears:2,nose:1,mouth:4,topColor:0,bottomColor:9,shoeColor:1}],
  ['black',    {face:1,head:4,frame:1,skin:3,eyes:3,ears:4,nose:2,mouth:5,topColor:6,bottom:1,bottomColor:6,shoes:1,shoeColor:1}],
  ['black',    {face:1,head:5,frame:3,skin:4,eyes:2,ears:5,nose:5,mouth:0,topColor:3,bottom:3,bottomColor:7,shoeColor:7},'buzz'],
  ['brown',    {face:3,head:2,skin:2,eyes:5,ears:1,nose:4,mouth:2,earrings:2,topColor:4,bottomColor:4,shoes:1,shoeColor:1}],

  // 32–39. Muted sport jackets, with a few dyed or silver heads.
  ['ash',      {face:0,head:3,frame:2,skin:0,eyes:3,ears:4,nose:4,mouth:0,topColor:1,bottom:0,bottomColor:1,shoes:3,shoeColor:0,iris:6}],
  ['black',    {face:3,head:6,skin:0,eyes:5,ears:1,nose:0,mouth:5,earrings:3,topColor:8,bottomColor:2,shoeColor:0,tailoring:3},'tied'],
  ['smoke',    {face:1,head:5,frame:1,skin:1,eyes:4,ears:4,nose:5,mouth:1,topColor:7,bottom:2,bottomColor:5,shoeColor:0},'wolf'],
  ['rose',     {face:1,head:2,skin:1,eyes:3,ears:2,nose:2,mouth:4,topColor:1,bottom:0,bottomColor:7,shoes:3,shoeColor:0,iris:6},'hime'],
  ['silver',   {face:2,head:7,frame:3,skin:0,eyes:2,ears:1,nose:4,mouth:5,topColor:4,bottomColor:9,shoeColor:7},'short'],
  ['teal',     {face:0,head:8,frame:2,skin:1,eyes:5,ears:5,nose:3,mouth:2,topColor:7,bottom:0,bottomColor:1,shoes:3,shoeColor:0}],
  ['chestnut', {face:2,head:1,frame:2,skin:2,eyes:1,ears:1,nose:5,mouth:4,topColor:0,bottom:3,bottomColor:6,shoeColor:6},'curls'],
  ['black',    {face:0,head:4,skin:4,eyes:4,ears:4,nose:5,mouth:1,earrings:3,topColor:5,bottomColor:7,shoeColor:8}],
]
// The first eight use the unchanged player presets. These are wardrobe
// choices, not an extra resize per model or a fresh roll per frame.
const heights=[164,169,173,158,182,166,180,163,
  187,160,174,169,181,154,172,169,178,173,169,159,185,168,182,166,
  165,175,191,164,174,158,180,160]
export const visitorLooks=Array.from({length:8+alternatives.length},(_,index)=>{
  const slot=index%8,base=starterLook(slot)!
  const {avatar}=base
  if(avatar==='penguin')throw new Error('Expected a human starter')
  const variant=alternatives[index-8]
  const hair=variant?.[2]??base.hair
  const hairColor=variant?.[0]??base.hairColor
  const outfit={...styleOf(base.style,avatar),...variant?.[1]}
  if(variant)outfit.height=heights[index-8]
  return {
    avatar,hair,hairColor,height:(outfit.height??stature.base)/stature.base,
    outline:hair==='long'||hair==='hime'?1:hair==='buzz'?2:hair==='curls'?3:0,
    style:encodeStyle(outfit),contrast:avatar==='jacket'&&outfit.tailoring===1,phone:slot===1||slot===4,
    hem:garmentHem(avatar,outfit.tailoring),
    under:outfit.tailoring===3&&avatar==='parka'?0x494148:outfit.tailoring===1?0x6d686e:outfit.tailoring===2?0xe5dace:0x32292c,
    top:palettes.topColor[outfit.topColor][1],bottom:palettes.bottomColor[outfit.bottomColor][1],
    skin:palettes.skin[outfit.skin][1],shoe:palettes.shoeColor[outfit.shoeColor][1],locks:hairShades[hairColor][0],
  }
})

// Dress companions at setup. The two neighbours either side of a loop
// seam still walk together. Compare the clothes and haircut that survive
// at middle distance, not just an exact match of the entire outfit.
export function visitorStylist(){
  type Dressed={p:Visitor,look:number}
  const groups=new Map<Visitor['path'],Dressed[]>()
  return (p:Visitor,start:number)=>{
    let group=groups.get(p.path)
    if(!group){group=[];groups.set(p.path,group)}
    const friends=group.filter(({p:q})=>{
      if(!p.path)return Math.abs(p.y-q.y)<1.8&&(p.x-q.x)**2+(p.z-q.z)**2<2.62**2
      const t=Math.abs(p.phase-q.phase)
      return Math.min(t,1-t)*p.path.length<6
    })
    let look=start,best=Infinity
    for(let i=0;i<visitorLooks.length;i++){
      const key=(start+i)%visitorLooks.length,slot=key%8,candidate=visitorLooks[key]
      if(p.photo==='camera'&&!candidate.phone||p.photo==='pose'&&slot!==0&&slot!==7||
        p.photo==='friend'&&(candidate.phone||slot===0||slot===7))continue
      let cost=0
      for(const other of friends){
        const neighbour=visitorLooks[other.look]
        if(other.look===key)cost+=32
        if(other.look%8===slot)cost+=8
        if(neighbour.top===candidate.top)cost+=4
        if(neighbour.hair===candidate.hair)cost+=2
      }
      if(cost<best){best=cost;look=key}
      if(!cost)break
    }
    group.push({p,look})
    return look
  }
}
