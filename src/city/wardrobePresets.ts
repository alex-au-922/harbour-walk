import {encodeStyle,styleOf,withFace,type Appearance} from '../avatar.ts'
import {starterLook} from '../lookStorage.ts'
import type {Avatar} from './city'

export {withFace}

export function faceCode(current:Appearance){
  return encodeStyle(withFace({...styleOf(),body:1},current))
}

export const winterSets=['海軍藍風褸','駝色長褸','松綠羽絨','雙色棒球褸','炭灰大衣','酒紅間棉','米白運動褸','黑色綁帶褸'].map((label,i)=>{
  const look=starterLook(i)!
  const values=styleOf(look.style)
  return {label,look,values,face:faceCode(values)}
})

// Fit, portrait and accessories can change independently of the clothes.
// Resolve the outfit from the saved garments, including their cuts and dyes.
const garments=['tailoring','topColor','bottom','bottomColor','shoes','shoeColor'] as const
export function winterSetIndex(avatar:Avatar,current:Appearance){
  return winterSets.findIndex(({look,values})=>
    avatar===look.avatar&&(!current.body||current.body===values.body)&&
    garments.every(field=>current[field]===values[field]))
}

// An older or hand-dyed outfit may differ from every full set. Match
// the coat and its cut first, then use the dyes, trousers and footwear.
function nearestSet(avatar:Avatar,current:Appearance){
  let best=0,score=-1
  for(const [i,{look,values}] of winterSets.entries()){
    if(look.avatar!==avatar)continue
    let match=current.tailoring===values.tailoring?8:0
    for(const field of garments)if(current[field]===values[field])match++
    if(match>score){best=i;score=match}
  }
  return best
}

export function winterBody(avatar:Avatar,current:Appearance){
  return current.body||winterSets[nearestSet(avatar,current)].values.body
}

// One deliberate character switch applies a complete matching starter in
// one room update. Preserve the player's measurements and complexion.
export function winterCharacter(body:1|2,avatar:Avatar,current:Appearance){
  const base=nearestSet(avatar,current)
  return starterLook(winterSets[base].values.body===body?base:base^1,current)!
}
