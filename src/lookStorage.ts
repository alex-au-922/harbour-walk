import { character, encodeStyle, styleOf, headOf, withFace, isHair, isHairColor, isStyle, type Appearance, type Head, type Hair, type HairColor } from './avatar.ts'
import { isAvatar, type Avatar } from './city/city.ts'

type Look = { avatar?: Avatar; hair?: Hair; hairColor?: HairColor; style?: string }
const valid = { avatar: isAvatar, hair: isHair, hairColor: isHairColor, style: isStyle }

// Four pairs in room order. Each look uses ordinary wardrobe choices,
// including the unadjusted face shapes on the first two portraits.
const winterLooks: {
  avatar: Exclude<Avatar, 'penguin'>
  hair: Hair
  hairColor: HairColor
  outfit: Partial<Appearance> & { body: 1 | 2 }
}[] = [
  { avatar:'jacket', hair:'wavepart', hairColor:'black',
    outfit:{ body:1, face:0, skin:0, brows:2, mouth:0,
      topColor:0, bottomColor:0, shoeColor:0 } },
  { avatar:'coat', hair:'airytie', hairColor:'brown',
    outfit:{ body:2, face:3, skin:0, brows:1, mouth:0, earrings:1,
      topColor:2, bottom:1, bottomColor:2, shoes:2, shoeColor:2 } },

  { avatar:'parka', hair:'curtain', hairColor:'black',
    outfit:{ body:1, frame:3, face:2, skin:1, brows:2, eyes:0, nose:2, mouth:0, glasses:2,
      sculpt:{ cheeks:-1, jaw:-2, chin:1, eyes:-1, aperture:-1, nose:1, bridge:-1, mouth:1 },
      topColor:3, bottom:2, bottomColor:4, shoes:0, shoeColor:7 } },
  { avatar:'jacket', hair:'bob', hairColor:'black',
    outfit:{ body:2, frame:1, face:1, skin:1, brows:1, eyes:0, nose:0, mouth:1, glasses:1,
      sculpt:{ cheeks:-1, jaw:-1, chin:2, eyes:-2, aperture:1, nose:-1, bridge:1, mouth:0 },
      tailoring:1, topColor:7, bottomColor:0, shoes:0, shoeColor:0 } },

  { avatar:'coat', hair:'swept', hairColor:'black',
    outfit:{ body:1, frame:2, face:2, skin:0, brows:2, eyes:3, nose:0, mouth:1,
      sculpt:{ cheeks:1, jaw:2, chin:-1, eyes:1, aperture:1, nose:2, bridge:1, mouth:0 },
      tailoring:1, topColor:7, bottomColor:4, shoes:2, shoeColor:2 } },
  { avatar:'parka', hair:'beanie', hairColor:'brown',
    outfit:{ body:2, face:1, skin:1, brows:1, eyes:0, nose:3, mouth:0, detail:1,
      sculpt:{ cheeks:2, jaw:-1, chin:1, eyes:1, aperture:-1, nose:0, bridge:0, mouth:-1 },
      tailoring:1, topColor:1, bottomColor:3, shoes:2, shoeColor:2 } },

  { avatar:'jacket', hair:'fringe', hairColor:'black',
    outfit:{ body:1, frame:1, face:0, skin:2, brows:2, eyes:0, nose:0, mouth:1,
      sculpt:{ cheeks:-2, jaw:-2, chin:-1, eyes:2, aperture:1, nose:-1, bridge:0, mouth:-1 },
      tailoring:2, topColor:4, bottom:0, bottomColor:5, shoes:0, shoeColor:2 } },
  { avatar:'coat', hair:'bun', hairColor:'brown',
    outfit:{ body:2, frame:1, face:3, skin:0, brows:1, eyes:2, nose:2, mouth:0, earrings:1,
      sculpt:{ cheeks:-1, jaw:0, chin:2, eyes:-1, aperture:0, nose:1, bridge:-1, mouth:0 },
      tailoring:2, topColor:7, bottomColor:3, shoes:2, shoeColor:7 } },
]

export function starterLook(id: number, fit?: Appearance): Required<Look> | undefined {
  if (!Number.isInteger(id)) return
  const entry = winterLooks[id]
  if (!entry) return
  const { avatar, hair, hairColor, outfit } = entry
  const measurements = fit && { skin:fit.skin, frame:fit.frame, height:fit.height }
  return { avatar, hair, hairColor, style: encodeStyle({ ...styleOf(), ...outfit, ...measurements, head:(id+1) as Head }) }
}

// The page supplies the current identity. A missing or invalid profile on a
// shared deployment must never fall back to another visitor's preferences.
function prefix() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="harbour-profile"]')
  if (meta) {
    const id = meta.content
    if (id === 'host' || id === 'guest' || /^[0-9a-f]{32}$/i.test(id)) return 'harbour.' + id + '.'
    return
  }
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return 'harbour.'
}

// A filter belongs to the viewer. Keep it out of Look, which is copied
// onto the player and shared with the room.
export const portraitFilters = ['natural', 'soft', 'anime'] as const
export type PortraitFilter = typeof portraitFilters[number]
const isFilter = (value: unknown): value is PortraitFilter => portraitFilters.some(key => key === value)

export function readPortraitFilter(): PortraitFilter {
  try {
    const root = prefix()
    const saved = root && localStorage.getItem(root + 'portraitFilter')
    if (isFilter(saved)) return saved
  } catch {
    // The same default works with storage disabled.
  }
  return 'soft'
}

export function writePortraitFilter(value: PortraitFilter): boolean {
  if (!isFilter(value)) return false
  try {
    const root = prefix()
    if (!root) return false
    localStorage.setItem(root + 'portraitFilter', value)
    return true
  } catch {
    return false
  }
}

function storedLook(includeStarter: boolean): Look {
  try {
    const root = prefix()
    if (!root) return {}
    let avatar = localStorage.getItem(root + 'look')
    let hair = localStorage.getItem(root + 'hair')
    let hairColor = localStorage.getItem(root + 'hairColor')
    let style = localStorage.getItem(root + 'style')
    if (includeStarter && avatar === null && hair === null && hairColor === null && style === null) {
      const starter = localStorage.getItem(root + 'starter')
      if (starter !== null) ({ avatar, hair, hairColor, style } = JSON.parse(starter))
    }
    return {
      ...(isAvatar(avatar) ? { avatar } : {}),
      ...(isHair(hair) ? { hair } : {}),
      ...(isHairColor(hairColor) ? { hairColor } : {}),
      ...(isStyle(style) ? { style } : {}),
    }
  } catch {
    return {}
  }
}

// Keep explicit wardrobe choices separate from the automatic fallback.
export function readLook(): Look {
  return storedLook(false)
}

export function writeLook<K extends keyof Look>(field: K, value: Required<Look>[K]): boolean {
  if (!Object.hasOwn(valid, field) || !valid[field](value)) return false
  try {
    const root = prefix()
    if (!root) return false
    localStorage.setItem(root + (field === 'avatar' ? 'look' : field), value)
    return true
  } catch {
    // A blocked or full store must not prevent a live change.
    return false
  }
}

// The old character switch changed the rig but left the entire previous
// outfit on it. Reproduce its exact output, including hair and accessories.
// A single hand-picked dye or detail must disqualify the automatic pairing.
function oldCharacterSwitch(saved:Look, values:Appearance){
  const body=values.body
  if(!body)return
  for(const [i,source] of winterLooks.entries()){
    if(source.outfit.body===body||source.avatar!==saved.avatar||source.hairColor!==saved.hairColor)continue
    const base=styleOf(starterLook(i,values)!.style)
    const old=character(body,base,source.hair)
    if(old.hair!==saved.hair)continue
    if(old.style===saved.style)return starterLook(i^1,values)
    // The old picker allowed a stock portrait on either side of the
    // switch. Keep a choice that belongs to the selected rig.
    const portrait=styleOf(starterLook((values.head??body)-1)!.style)
    if(encodeStyle(withFace(styleOf(old.style),portrait))!==saved.style&&
       character(body,withFace(base,portrait)).style!==saved.style)continue
    const paired=starterLook(i^1,values)!
    if(portrait.body!==body)return paired
    return {...paired,style:encodeStyle(withFace(styleOf(paired.style),portrait))}
  }
}

// Move a previous outfit to the new sculpted heads in memory. The original
// head geometry is gone. The preferences remain local to this browser.
function withHead(saved: Look){
  const values=styleOf(saved.style,saved.avatar)
  if(values.body){
    const paired=oldCharacterSwitch(saved,values)
    if(paired)return paired
    // The previous face picker allowed a male head on a female rig
    // (and vice versa). Recover the portrait belonging to the worn
    // collection, retaining player-selected clothing, colour and height.
    // This is a read-time repair, never a rewrite of local preferences.
    let look=saved
    if(saved.avatar!=='penguin'&&headOf(values)!==values.body){
      const card=winterLooks.findIndex(({avatar,outfit})=>avatar===saved.avatar&&
        outfit.body===values.body&&(outfit.tailoring??0)===values.tailoring)
      const match=starterLook(card<0?values.body-1:card)!
      look={...saved,style:encodeStyle(withFace(values,styleOf(match.style)))}
    }
    return { ...look,avatar:look.avatar??'jacket' as const,hair:look.hair??(values.body===2?'tied' as const:'swept' as const) }
  }
  const body=saved.avatar==='coat'||saved.avatar==='parka'?2:1
  const first=character(body,values,saved.hair)
  return {...saved,avatar:saved.avatar??'jacket' as const,...first}
}

export function currentLook() {
  // Use the first wardrobe card even before a room accepts the player.
  // Don't write here: the first seat can still suggest a different look.
  const saved = storedLook(true)
  return Object.keys(saved).length ? withHead(saved) : starterLook(0)!
}

// Only the first accepted seat can supply a look. A player can already
// have changed clothes during the handshake, even with storage disabled.
export function firstRoomLook(id: number, me: Look) {
  const initial = starterLook(0)!
  if (me.avatar !== initial.avatar || me.hair !== initial.hair ||
      me.hairColor !== initial.hairColor || me.style !== initial.style) return
  let look: Required<Look> | undefined
  try {
    const root = prefix()
    if (!root) return
    for (const key of ['look', 'hair', 'hairColor', 'style', 'starter']) {
      if (localStorage.getItem(root + key) !== null) return
    }
    look = starterLook(id)
    // Save the complete look atomically. Manual edits always take precedence.
    if (look) localStorage.setItem(root + 'starter', JSON.stringify(look))
  } catch {
    // An unreadable profile isn't known to be blank. If only writing
    // failed, the chosen look can still last through this visit.
  }
  return look
}
