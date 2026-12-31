import {styleOf,type Appearance} from '../avatar.ts'

// The eight portraits in room order. The face field in a saved outfit
// is the player's selected outline. Eyes, lips, ears, complexion and the
// attachment at the collar all need the portrait's original head mesh.
const profiles=[0,3,2,1,2,1,0,3] as const
export type RenderStyle=Appearance&{outline?:number}

export function renderStyle(code?:string,look?:string):RenderStyle{
  const a=styleOf(code,look)
  const head=a.head??a.body
  if(!head)return a // Legacy outfits specify the mesh directly.
  const face=profiles[head-1]
  return a.face===face?a:{...a,face,outline:a.face}
}
