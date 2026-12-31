import {hairColors,hairStyles,type Hair,type HairColor,type StyleField} from '../avatar'
import {palettes} from './appearance'
import {hairShades} from './personHair'

const cuts:Record<Hair,[string,string]>={
  softpart:['柔浪側分','M8 26Q8 21 5 19C8 19 10 17 11 16Q7 18 4 16C11 14 7 7 18 5Q22 3 25 6Q37 4 38 19L35 18Q37 22 33 26C34 21 30 20 29 17Q27 12 25 12Q19 13 22 23Q17 21 17 17Q13 21 10 21Z'],
  wavepart:['微捲側分','M9 26Q5 20 8 16L4 17Q8 14 9 10Q12 4 18 5Q22 1 26 6Q31 3 35 12L39 16L36 15Q39 20 33 26L32 20L31 24Q30 18 26 13Q21 13 22 23L19 19L20 24Q16 21 16 18Q11 20 11 25L10 22Z'],
  airytie:['薄蔭低束','M11 26Q7 30 7 35L13 41L17 37L15 32ZM33 26L30 32L29 38L35 41L37 33ZM10 22C4 30 13 34 9 39C11 35 3 30 8 22Q5 14 13 8Q18 4 22 6Q28 3 35 14L36 23Q41 31 35 34Q39 30 34 24L32 26Q33 19 24 12L27 23L22 13Q21 19 24 23Q20 22 20 13Q13 18 11 26Z'],
  swept:['後梳','M8 24C9 17 1 10 10 8Q11 4 16 7Q23 0 29 5Q41 6 35 24L31 21Q31 13 25 14Q21 16 16 13Q11 14 11 20ZM13 7Q19 11 22 9M24 7Q27 7 31 10'],
  tied:['低束髮','M6 24Q1 24 3 32T1 42Q16 42 12 25L9 22L12 15Q16 11 22 10Q31 11 34 18L35 24C41 10 32 5 23 5Q10 4 6 16ZM14 9Q15 8 20 8'],
  short:['短髮','M11 25Q5 8 23 8L20 4Q37 5 33 25L30 19Q23 19 19 15L13 19Z'],
  fringe:['碎蔭','M10 25Q5 6 22 7Q38 7 34 26L30 20L29 23L26 19L23 23L21 18L17 23L16 19L13 22Z'],
  curtain:['中分','M10 26Q5 5 21 8Q40 5 34 27L30 23Q30 17 22 13Q20 18 14 21Z'],
  bob:['齊蔭短髮','M10 34L9 21Q8 7 22 7Q34 7 35 20L35 34H29L31 20H14L15 34Z'],
  ponytail:['馬尾','M10 25Q8 7 22 8Q27 7 32 11Q41 4 40 26Q40 35 43 37Q32 37 34 17L31 25L29 19L18 14L13 19Z'],
  long:['長髮','M5 40L9 21Q9 7 22 7Q35 7 35 22L39 40H30L30 20L23 14L14 20L14 40Z'],
  curls:['捲髮','M10 25Q5 23 8 18Q4 12 12 11Q11 5 18 7Q22 1 28 7Q36 5 35 12Q42 14 36 20Q37 26 31 25L29 19Q25 21 22 17Q18 21 15 19Z'],
  bun:['丸子頭','M16 9A7 6 0 1 1 28 9Q36 11 33 26L29 18L18 15L13 19L11 25Q6 12 16 9Z'],
  beanie:['冷帽','M9 35V21Q8 8 22 8Q36 8 35 22V35L31 34L30 21H14L13 34Z'],
  buzz:['平頭','M11 23Q9 8 22 8Q35 8 33 23L29 16Q22 14 15 16Z'],
  braids:['孖辮','M10 25Q6 6 22 8Q38 6 34 25Q39 27 35 31Q40 35 36 39L38 43L31 42Q35 39 31 34Q29 31 32 28L29 19L22 14L15 19L12 28Q15 31 13 34Q9 39 13 42L6 43L8 39Q4 35 9 31Q5 27 10 25Z'],
  twins:['雙丸子','M8 16A7 7 0 1 1 17 9Q22 7 27 9A7 7 0 1 1 36 16L33 25L29 19L22 14L15 19L11 25Z'],
  undercut:['漸層側分','M10 24L8 15Q6 8 17 6C22 3 27 5 29 8Q36 7 35 17L33 24L31 16L28 13C24 14 17 13 12 18ZM10 16Q21 8 28 11'],
  quiff:['蓬鬆高梳','M10 24Q8 17 7 13Q7 6 15 8C18 0 29 1 32 8Q39 11 35 19L33 24L31 18Q29 12 22 13L16 13L12 17ZM16 10Q22 4 31 10'],
  wolf:['狼尾','M10 24L5 25Q8 22 6 17Q8 3 22 6C35 3 37 17 37 20L40 25L35 23Q37 30 39 32L35 31L38 39L32 36L32 40L29 34L32 25Q28 22 27 17L22 13L17 18L12 25L15 34L12 39L11 35L6 39L9 31L5 34Z'],
  lob:['及肩短髮','M15 40C2 39 4 31 7 22Q7 5 21 6Q34 4 36 19C36 24 45 39 28 42Q35 37 32 27L29 21Q23 19 23 14L26 23Q20 20 20 14Q18 21 13 25C10 32 10 36 15 40Z'],
  halfup:['半束曲髮','M9 23C3 17 7 6 17 5Q22 2 25 6C33 4 41 16 35 23Q40 27 38 33Q36 37 41 42L31 42Q28 37 33 32Q37 28 33 24Q31 26 34 32Q28 29 32 22C29 17 28 15 24 12Q16 14 12 22Q16 28 10 32Q13 27 11 24Q7 29 11 33Q15 37 13 42H3Q8 38 6 32Q4 28 9 23Z'],
  hime:['公主切','M4 42L7 19Q8 5 22 6Q36 5 37 19L40 42H32L31 31H28L30 22L25 22L24 19L23 22L14 22L16 31H13L12 42ZM12 31L10 23M32 31L34 23'],
}
const dyes:Record<HairColor,string>={black:'黑',brown:'深啡',chestnut:'栗子',copper:'銅棕',ash:'霧灰',silver:'銀白',plum:'梅紫',teal:'湖水綠',
  espresso:'濃咖啡',inkblue:'墨藍黑',walnut:'胡桃棕',honey:'蜜糖棕',rose:'玫瑰棕',smoke:'煙炭灰'}
const titles:Record<StyleField,string>={
  face:'面形',skin:'膚色',eyes:'眼形',iris:'眼珠',brows:'眉形',nose:'鼻形',mouth:'嘴形',ears:'耳形',detail:'面部',
  glasses:'眼鏡',earrings:'耳環',festive:'頭飾',tailoring:'款式',topColor:'衫色',bottom:'褲款',bottomColor:'褲色',shoes:'鞋款',shoeColor:'鞋色',
}
type Tint=keyof typeof palettes
type Option=Exclude<StyleField,Tint>
const labels:Record<Option,string[]>={
  face:['鵝蛋面','圓面','方形面','瓜子面','清俊','柔雅'],
  eyes:['杏眼','圓眼','鳳眼','細長眼','垂眼','翹眼'],
  brows:['濃眉','彎眉','平眉','劍眉'],
  nose:['自然','圓鼻','高鼻','翹鼻','小巧鼻','直鼻'],
  mouth:['微笑','笑嘴','平唇','露齒笑','弓形唇','豐唇'],
  ears:['自然','貼面耳','招風耳','長耳垂','短耳垂','圓耳垂'],
  detail:['素顏','雀斑','胭脂','鬍鬚'],
  glasses:['冇','金絲圓框','黑方框','太陽眼鏡'],
  earrings:['冇','金耳釘','珍珠','金圈'],
  festive:['冇','聖誕帽','鹿角','星星'],
  tailoring:['連帽','棒球褸','運動褸','麻花冷衫'],
  bottom:['直腳褲','窄腳褲','工裝褲','運動褲'],
  shoes:['波鞋','雪靴','皮鞋','高筒鞋'],
}
const contours=[
  'M8 13C8 0 28 0 28 13C28 22 23 28 18 28C13 28 8 22 8 13Z',
  'M6 15C6 0 30 0 30 15C30 32 6 32 6 15Z',
  'M7 13Q7 4 18 4T29 13V22Q26 28 18 28T7 22Z',
  'M7 14Q6 4 18 4T29 14Q28 22 18 29Q8 22 7 14Z',
  'M7 13Q7 4 18 4T29 13L27 21L21 27Q18 29 15 27L9 21Z',
  'M7 13Q7 4 18 4T29 13Q29 22 20 26Q18 27 16 26Q7 22 7 13Z',
]
const accessories:Partial<Record<Option,string[]>>={
  glasses:['','M2 14a7 7 0 1 0 14 0a7 7 0 0 0-14 0m18 0a7 7 0 1 0 14 0a7 7 0 0 0-14 0m-4 0q2-2 4 0','M2 9h13v10H2ZM21 9h13v10H21ZM15 12h6','M2 10h32l-2 10q-9 5-12-5h-4Q7 26 4 20Zm3 3h8m10 0h8M6 16h6m12 0h6'],
  earrings:['','M12 15a6 6 0 1 0 12 0a6 6 0 1 0-12 0M16 13h1','M18 5v8m-6 6a6 6 0 1 0 12 0a6 6 0 0 0-12 0','M18 6a10 10 0 1 1-5 1.5M16 4h4v4h-4Z'],
  festive:['','M6 19Q13-3 25 9l5 6-9-2 3 6m-19 0h20v5H5Zm23-1a3 3 0 1 0 6 0a3 3 0 0 0-6 0','M9 26a9 9 0 0 1 18 0M13 17 10 5m2 9-7-3-1-5m7 3 3-4m9 12 3-12m-2 9 7-3 1-5m-7 3-3-4','M18 3l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z'],
}
export const hex=(value:number)=>'#'+value.toString(16).padStart(6,'0')

function illustration(field:Option,index:number){
  const path=accessories[field]?.[index]
  if(field!=='face'&&path===undefined)return ''
  const d=field==='face'?contours[index]:path||'M11 22 25 8M8 15a10 10 0 1 0 20 0a10 10 0 1 0-20 0'
  return `<svg aria-hidden="true" viewBox="0 0 36 32" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${d}"/></svg>`
}
export function options(field:Option){
  const values=labels[field],title=titles[field]
  return `<div class="look-row" role="group" aria-label="${title}"><strong>${title}</strong>
    <div class="look-options" style="--columns:${values.length===6?3:values.length}">${values.map((label,i)=>
      `<button data-style="${field}" data-value="${i}">${illustration(field,i)}${label}</button>`).join('')}</div></div>`
}
export function swatches(field:Tint|'hairColor'){
  const title=field==='hairColor'?'髮色':titles[field]
  const values=field==='hairColor'?hairColors.map(id=>[dyes[id],hairShades[id][0]] as const):palettes[field]
  return `<div class="look-row swatches" role="group" aria-label="${title}"><strong>${title}<small data-caption="${field}"></small></strong>
    <div class="look-options" style="--columns:${field==='hairColor'?Math.ceil(values.length/2):values.length}">${values.map(([label,tint],i)=>
      `<button ${field==='hairColor'?`data-dye="${hairColors[i]}"`:`data-style="${field}" data-value="${i}"`} aria-label="${label}" title="${label}" style="--tint:${hex(tint)}"></button>`).join('')}</div></div>`
}
export function hairChoices(){
  return `<div class="haircuts" role="group" aria-label="髮型">${hairStyles.map(id=>
    `<button data-hair="${id}"><svg viewBox="0 0 44 44" aria-hidden="true">
    <path fill="#e9c19e" d="M11 21Q11 10 22 10T33 21Q33 33 22 36Q11 33 11 21Z"/>
    <path fill="var(--hair)" stroke="#d8e7ff4d" stroke-width=".7" d="${cuts[id][1]}"/>
    <path stroke="#48302a" stroke-linecap="round" stroke-width="2.6" d="M18 25v.4m8-.4v.4"/>
    <path stroke="#9b5142" stroke-linecap="round" fill="none" stroke-width="1.4" d="M20 30q2 1.8 4 0"/>
    ${id==='beanie'?'<path fill="#677897" d="M8 19Q8 4 22 4T36 19Z"/><rect x="7" y="15" rx="2" width="30" height="6" fill="#a2b5cf"/>':''}
    </svg>${cuts[id][0]}</button>`).join('')}</div>${swatches('hairColor')}`
}
