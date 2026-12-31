// These short IDs are shared between the renderer, saved looks and the room.
export const hairStyles=['short','fringe','curtain','bob','ponytail','long','curls','bun','beanie','buzz','braids','twins','swept','tied','wavepart','airytie','softpart',
  'undercut','quiff','wolf','lob','halfup','hime'] as const
export const hairColors=['black','brown','chestnut','copper','ash','silver','plum','teal',
  'espresso','inkblue','walnut','honey','rose','smoke'] as const
export type Hair=typeof hairStyles[number]
export type HairColor=typeof hairColors[number]
export const isHair=(value:unknown):value is Hair=>hairStyles.includes(value as Hair)
export const isHairColor=(value:unknown):value is HairColor=>hairColors.includes(value as HairColor)
export const defaultHair=(style?:string):Hair=>style==='parka'?'beanie':style==='coat'?'long':'short'

// Wire order is stable. Each field is exactly one ASCII digit, so the
// server can reject unknown options without parsing or allocating objects.
export const styleCounts={
  face:6,skin:8,eyes:6,iris:8,brows:4,nose:6,mouth:6,detail:4,
  glasses:4,earrings:4,festive:4,tailoring:4,topColor:10,bottom:4,bottomColor:10,shoes:4,shoeColor:10,
} as const
// Ears are independent of the original 17 swatches and of the earrings.
export const earCount=6
export type StyleField=keyof typeof styleCounts|'ears'
export type Body=0|1|2
// Eight optional adjustments, each quantised to nine positions. A room
// only receives the same sliders a player can set by hand. No images,
// landmark arrays or a flag about the source of a look travel with it.
export const sculptFields=['cheeks','jaw','chin','eyes','aperture','nose','bridge','mouth'] as const
export type SculptField=typeof sculptFields[number]
export type Sculpt=Record<SculptField,number>
export const neutralSculpt=():Sculpt=>({cheeks:0,jaw:0,chin:0,eyes:0,aperture:0,nose:0,bridge:0,mouth:0})
// 'body' is the original skeleton selector. An optional alternative
// head and a frame can be chosen without disturbing the saved skeleton.
export type Frame=0|1|2|3
// Each consecutive pair shares the same two base rigs. Keep the
// individual complexion when a player changes their nose or clothing.
export type Head=1|2|3|4|5|6|7|8
// Resting soles to skull crown, in centimetres. Exclude hair, hats and antlers.
// hNNN is optional and last. Keep every existing outfit byte-for-byte intact.
export const stature={min:150,base:171,max:195} as const
const validHeight=(cm:number)=>Number.isInteger(cm)&&cm>=stature.min&&cm<=stature.max
export function heightOf(code?:string):number{
  if(code?.at(-4)==='h'){
    const cm=Number(code.slice(-3))
    if(validHeight(cm))return cm
  }
  return stature.base
}
export type Appearance=Record<StyleField,number>&{body:Body,sculpt?:Sculpt,head?:Head,frame?:Frame,height?:number}
export const headOf=(style:Appearance):Body=>style.head?(style.head%2?1:2):style.body
export const facePlate=(style:Appearance)=>(style.head||style.body||(style.face%2+1))-1
const fields=Object.keys(styleCounts) as (keyof typeof styleCounts)[]

export function isStyle(value:unknown):value is string {
  if(typeof value!=='string')return false
  const n=fields.length
  // Legacy 17/18/26 character looks are unchanged. The optional suffix
  // ~FH stores a frame and an alternate head, with 0 for the default.
  let end=value.length
  if(value[end-4]==='h'){
    if(heightOf(value)===stature.base)return false
    end-=4
  }
  // An optional @E follows any complete legacy look, including ~FH.
  // Omit the default ear so existing codes stay byte-for-byte identical.
  if(value[end-2]==='@'){
    const ears=value.charCodeAt(end-1)-48
    if(ears<1||ears>=earCount)return false
    end-=2
  }
  if(end===n+4||end===n+4+sculptFields.length){
    end-=3
    if(value[end]!=='~')return false
    const frame=value.charCodeAt(end+1)-48,head=value.charCodeAt(end+2)-48
    if(frame<0||frame>3||head<0||head>8||(!frame&&!head)||value[n]===value[end+2])return false
  }
  if(end!==n){
    if(value[n]!=='1'&&value[n]!=='2')return false
    if(end!==n+1){
      if(end!==n+1+sculptFields.length)return false
      let changed=false
      for(let i=n+1;i<end;i++){
        const digit=value.charCodeAt(i)-48
        if(digit<0||digit>8)return false
        if(digit!==4)changed=true
      }
      // A neutral shape has one canonical encoding and no extra digits.
      if(!changed)return false
    }
  }
  for(let i=0;i<fields.length;i++){
    const digit=value.charCodeAt(i)-48
    if(digit<0||digit>=styleCounts[fields[i]])return false
  }
  return true
}

export function encodeStyle(style:Appearance){
  let code=''
  for(const field of fields){
    const n=style[field]
    if(!Number.isInteger(n)||n<0||n>=styleCounts[field])throw new RangeError('Invalid appearance')
    code+=n
  }
  const frame=style.frame===undefined?0:style.frame
  if(!Number.isInteger(frame)||frame<0||frame>3)throw new RangeError('Invalid frame')
  if(style.head!==undefined&&(!Number.isInteger(style.head)||style.head<1||style.head>8))throw new RangeError('Invalid head')
  const head=style.head===style.body?0:style.head??0
  const ears=style.ears
  if(!Number.isInteger(ears)||ears<0||ears>=earCount)throw new RangeError('Invalid ears')
  const cm=style.height===undefined?stature.base:style.height
  if(!validHeight(cm))throw new RangeError('Invalid height')
  const suffix=(ears?'@'+ears:'')+(cm!==stature.base?'h'+cm:'')
  if(style.body===0&&!style.sculpt&&!head&&!frame)return code+suffix
  if(style.body!==1&&style.body!==2)throw new RangeError('Invalid body')
  code+=style.body
  if(style.sculpt){
    let shape='',changed=false
    for(const field of sculptFields){
      const n=style.sculpt[field]
      if(!Number.isInteger(n)||n< -4||n>4)throw new RangeError('Invalid face proportions')
      shape+=n+4
      if(n!==0)changed=true
    }
    if(changed)code+=shape
  }
  if(frame||head)code+='~'+frame+head
  return code+suffix
}

// Decode the original 17 positions without reinterpreting saved swatches.
// The next digit selects a build. It is a drawing choice, never
// written to account data or used by the room to distinguish players.
export function styleOf(code?:string,look?:string):Appearance{
  const style:Appearance={
    body:0,face:0,skin:0,eyes:0,iris:0,brows:0,nose:0,mouth:0,ears:0,detail:0,
    glasses:0,earrings:0,festive:0,tailoring:0,topColor:0,bottom:0,bottomColor:0,shoes:0,shoeColor:0,
  }
  if(isStyle(code)){
    if(code.at(-4)==='h'){
      style.height=heightOf(code)
      code=code.slice(0,-4)
    }
    if(code.at(-2)==='@'){
      style.ears=Number(code.at(-1))
      code=code.slice(0,-2)
    }
    for(let i=0;i<fields.length;i++)style[fields[i]]=code.charCodeAt(i)-48
    if(code.length>fields.length)style.body=code[fields.length]==='1'?1:2
    const extension=code.indexOf('~')
    if(extension!==-1){
      const frame=Number(code[extension+1]) as Frame, head=Number(code[extension+2])
      if(frame)style.frame=frame
      if(head)style.head=head as Head
    }
    if((extension===-1?code.length:extension)>fields.length+1){
      const shape=neutralSculpt()
      for(let i=0;i<sculptFields.length;i++)shape[sculptFields[i]]=code.charCodeAt(fields.length+1+i)-52
      style.sculpt=shape
    }
  }else if(look==='parka'){
    Object.assign(style,{face:1,skin:1,brows:1,earrings:1,topColor:1,bottomColor:1,shoes:1,shoeColor:1})
  }else if(look==='coat'){
    Object.assign(style,{face:3,skin:2,brows:1,earrings:2,topColor:2,bottom:1,bottomColor:2,shoes:2,shoeColor:2})
  }
  return style
}

// Selecting a face is a copy of editable parameters, never an immutable
// character ID. In particular the caller's glasses, complexion, freckles,
// earrings, rig, frame, haircut and every clothing swatch are untouched.
const features=['face','eyes','iris','brows','nose','mouth'] as const
export function withFace(current:Appearance,portrait:Appearance){
  const next={...current}
  const head=portrait.head??portrait.body
  // Keep legacy head IDs decodable for older rooms and local saves.
  next.body||=1
  if(head&&head!==next.body)next.head=head
  else delete next.head
  for(const field of features)next[field]=portrait[field]
  if(portrait.sculpt)next.sculpt={...portrait.sculpt}
  else delete next.sculpt
  return next
}

// Change the base, retain choices made on the other tabs. A customised
// nose, eye shape or cut stays chosen when the player switches back.
export function character(body:1|2,current:Appearance,hair?:Hair){
  const prior=current.body
  const next={...current,body}
  // Preserve an explicitly selected portrait when changing the rig.
  if(next.head===body)delete next.head
  const defaults=body===1?{face:0,brows:2}:{face:3,brows:1}
  if(!prior){next.mouth=2;next.nose=0;next.eyes=0}
  if(!prior||current.face===(prior===1?0:3))next.face=defaults.face
  if(!prior||current.brows===(prior===1?2:1))next.brows=defaults.brows
  const cut:Hair=body===1?'swept':'tied'
  return {style:encodeStyle(next),hair:hair&&hair!==(prior===1?'swept':prior===2?'tied':undefined)?hair:cut}
}
