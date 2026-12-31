// Swatches and vertex colours share one palette. The first three fabric
// entries correspond to the original blue windbreaker, red parka and coat.
export const palettes={
  skin:[['暖蜜',0xdfa785],['杏桃',0xeabb9a],['淺杏',0xf0bd9c],['瓷白',0xf8d6bf],['小麥',0xc88e67],['古銅',0xa86b49],['琥珀',0x85513a],['深棕',0x573329]],
  iris:[['深啡',0x48302a],['琥珀',0x99602b],['榛子',0x85713f],['松綠',0x397263],['海藍',0x426d92],['煙紫',0x80598b],['墨灰',0x4b515d],['蜜棕',0x825237]],
  topColor:[['海港藍',0x242e4b],['冬莓紅',0x76313d],['焦糖啡',0xc29773],['松柏綠',0x244039],['米白',0xe7dfc9],['丁香紫',0x7766ac],['櫻花粉',0xe18f97],['墨黑',0x242630],['霧青藍',0x6999ad],['柿橙',0xc56937]],
  bottomColor:[['深藍',0x2b3340],['鐵灰',0x343947],['炭灰',0x302d36],['牛仔藍',0x597fa2],['卡其',0xb9a282],['橄欖綠',0x536044],['象牙白',0xe4dfd0],['純黑',0x1b1a21],['銀灰',0x92a2ac],['栗啡',0x623c32]],
  shoeColor:[['奶白',0xece8dc],['皮革啡',0x815539],['咖啡',0x35292a],['酒紅',0x932938],['墨綠',0x23625a],['蜜糖',0xe29e3a],['霧藍',0x5986a8],['夜黑',0x1f1f29],['青瓷',0x7fafae],['赤陶',0xb45438]],
} as const

// Match the full player mesh and the distant pedestrian silhouette.
export function garmentHem(outer:'coat'|'parka'|'jacket',cut:number){
  if(outer==='coat')return cut===1||cut===3?.621:cut===2?.554:.579
  if(outer==='parka'&&(cut===0||cut===2))return .806
  return .843
}
