import {CanvasTexture,SRGBColorSpace,Vector2,Vector4} from 'three'
import type {Appearance} from '../avatar.ts'
import type {Look} from './personShape.ts'

type Layer=[ink:string,path:string]
const ivory='#fcf7e9'
const wave='M118 420Q163 420 199 381Q280 459 361 381Q397 420 442 420V443Q398 443 361 412Q280 474 199 412Q162 443 118 443Z'

// The four master drawings share a 560 × 620 SVG viewBox. Draw their
// paths once, without an image request or an asynchronous decode.
export const badges:Layer[][]=[
  [ // Harbour light
    ['#19263e','M24 99Q24 49 76 37Q280 -1 484 37Q536 49 536 99V519Q536 571 484 582Q280 620 76 582Q24 571 24 519Z'],
    [ivory,'M280 99L314 194L408 228L314 261L280 356L246 261L152 228L246 194Z'],
    ['#669cb0',wave+'M118 494Q163 494 199 455Q280 533 361 455Q397 494 442 494V517Q398 517 361 486Q280 548 199 486Q162 517 118 517Z'],
  ],
  [ // Gull
    ['#794523','M70 18H490A46 46 0 0 1 536 64V322C536 456 420 553 298 598Q280 604 262 598C140 553 24 456 24 322V64A46 46 0 0 1 70 18Z'],
    [ivory,'M72 122L180 149C219 158 210 181 256 206C267 209 255 183 274 174L280 158L286 174C305 183 293 209 304 206C350 181 341 158 380 149L488 122C476 161 438 183 400 198C371 209 372 236 313 265Q313 250 308 239Q307 265 298 288L319 326Q280 355 241 326L262 288Q253 265 252 239Q247 250 247 265C188 236 189 209 160 198C122 183 84 161 72 122Z'],
    [ivory,wave],
  ],
  [ // Double-deck ferry
    ['#164d4b','M119 18H441A86 86 0 0 1 527 104V515A86 86 0 0 1 441 601H119A86 86 0 0 1 33 515V104A86 86 0 0 1 119 18Z'],
    ['#d34633','M282 101C311 89 322 119 353 104V148C322 163 311 133 282 146Z'],
    [ivory,'M275 91H285V181Q317 183 317 193V212Q280 208 243 212V193Q243 183 275 181Z'+
      'M138 245Q280 198 422 245L427 324Q280 278 133 324ZM150 260L172 254V294L148 300ZM183 251L210 246V286L183 291ZM222 244L252 242V282L222 285ZM264 241H296V282H264ZM308 242L338 244V285L308 282ZM350 246L377 251V291L350 286ZM388 254L410 260L412 300L388 294Z'+
      'M133 336Q280 290 427 336L432 404L447 408L440 437L287 397V358L364 385V336Q280 321 196 336V385L273 358V397L120 437L113 408L128 404ZM144 348L183 339V389L141 400ZM377 339L416 348L419 400L377 389Z'+
      'M125 449L273 411V529Q210 503 154 503Q137 477 125 449ZM435 449L287 411V529Q350 503 406 503Q423 477 435 449Z'],
  ],
  [ // Bauhinia
    ['#51182a','M51 67Q280 -31 509 67Q536 79 536 112V326C536 450 417 562 296 599Q280 604 264 599C143 562 24 450 24 326V112Q24 79 51 67Z'],
    [ivory,'M257 117L280 136L303 117Q350 157 334 216Q305 236 289 273L267 274C206 213 215 154 257 117Z'+
      'M449 222L439 250L464 266Q438 327 377 327Q349 306 310 302L302 282Q350 171 449 222Z'+
      'M408 439L378 437L371 466Q310 459 287 402Q298 366 290 332L306 317C386 326 421 379 408 439Z'+
      'M190 466L182 437L153 439Q139 378 186 340Q225 340 256 322L275 333C290 411 249 462 190 466Z'+
      'M96 266L121 250L111 222Q164 193 215 224Q228 260 255 285L250 306C181 344 123 326 96 266Z'],
    ['#51182a','M270 219A12 12 0 1 1 282 220Q276 245 283 275L274 276Q268 248 273 219Z'+
      'M358 271A12 12 0 1 1 359 279Q330 282 309 296L304 288Q326 274 358 271Z'+
      'M336 366A12 12 0 1 1 328 371Q319 346 297 329L303 322Q325 340 336 366Z'+
      'M236 374A12 12 0 1 1 230 367Q251 348 261 325L269 330Q258 354 236 374Z'+
      'M197 283A12 12 0 1 1 203 275Q228 289 254 291L252 300Q222 298 197 283Z'],
  ],
]

let atlas:CanvasTexture|undefined
function badgeAtlas(){
  if(atlas)return atlas
  if(typeof document==='undefined'||typeof Path2D==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const pen=canvas.getContext('2d')
  if(!pen)return null
  badges.forEach((layers,i)=>{
    pen.save()
    pen.translate(64+128*(i%2),64+128*Math.floor(i/2))
    pen.scale(.2,.2)
    pen.translate(-280,-310)
    const outline=new Path2D(layers[0][1])
    pen.lineJoin='round'
    pen.lineWidth=32
    pen.strokeStyle='#241b20'
    pen.stroke(outline)
    pen.lineWidth=20
    pen.strokeStyle='#c5ad87'
    pen.stroke(outline)
    for(const [colour,path] of layers){
      pen.fillStyle=colour
      pen.fill(new Path2D(path),'evenodd')
    }
    pen.clip(outline)
    pen.setLineDash([12,8])
    pen.strokeStyle='#fff0cc88'
    pen.lineWidth=12
    pen.stroke(outline)
    pen.restore()
  })
  atlas=new CanvasTexture(canvas)
  atlas.colorSpace=SRGBColorSpace
  atlas.flipY=false
  return atlas
}

export function textileUniforms(look:Look,style:Appearance,span:number){
  const quilt=look==='parka'&&style.tailoring===1
  const varsity=look==='jacket'&&style.tailoring===1
  const track=look==='jacket'&&style.tailoring===2
  const cell=varsity?(style.topColor===6?3:0):track?1:quilt?2:-1
  const map=cell<0?null:badgeAtlas()
  // The scarf drapes over the wearer's left. Keep that patch on the
  // opposite panel and size each one independently of the shoulder span.
  const mark=map?new Vector4(span*(quilt?413:varsity?-520:-430),quilt?-363:-343,
    .25+.5*(cell%2),.25+.5*Math.floor(cell/2)):new Vector4(0,0,0,0)
  const weave=style.tailoring===3?({jacket:1,coat:2,parka:3})[look]:0
  // Keep the existing fabric byte. Distinguish the shell finish and
  // trouser weave even when a player chooses identical dye for both.
  const shell=look==='jacket'&&!style.tailoring?0:look==='parka'&&style.tailoring!==3?1:2
  const pants=style.bottom===0||style.bottom===1&&style.bottomColor===3?0:style.bottom===3?2:1
  return {clothCut:{value:new Vector2(shell,pants)},winterWeave:{value:weave},quilted:{value:quilt?1:0},badgeAtlas:{value:map},badgeMark:{value:mark}}
}
