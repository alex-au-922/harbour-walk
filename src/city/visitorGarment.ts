import {arm,garment,shoulder,wristY,type Pattern} from './personShape.ts'
import {styleOf} from '../avatar.ts'
import {visitorLooks} from './visitorLooks.ts'

// Bind the phone to the palm in its neutral coordinates. The same rigid
// weight carries the case, screen and camera when the wrist turns.
function handset(k:Pattern,span:number){
  k.fabric=0
  const hand=arm(0)+2,x=-span-.021,y=wristY-.122,z=-.028
  k.loft(hand,0x30343d,[
    [y-.079,x,z,.033,.005],[y-.072,x,z,.038,.007],
    [y+.072,x,z,.038,.007],[y+.079,x,z,.033,.005],
  ],12,.31)
  k.panel(hand,0x7693a2,[[x-.034,y-.068,z-.008],[x+.034,y-.068,z-.008],
    [x+.034,y+.068,z-.008],[x-.034,y+.068,z-.008]])
  for(const h of [-.061,-.044]){
    k.oval(hand,0x939ca3,x-.021,y+h,z+.007,.008,.008,.002,6,3)
    k.oval(hand,0x121522,x-.021,y+h,z+.009,.006,.006,.002,6,3)
  }
}

export function visitorGarment(key:number){
  const {avatar,hair,hairColor,style,phone}=visitorLooks[key]
  const {body,frame}=styleOf(style,avatar)
  return garment(avatar,hair,hairColor,style,true,
    phone?k=>handset(k,shoulder(avatar,body,frame)):undefined,false)
}
