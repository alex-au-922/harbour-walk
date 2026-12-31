// The large promenade park polygon includes the entire walk from Pier 8
// past Pier 4. CCIDA 147 B/C/M/O and 1341 A–E show paved entrances and
// a continuous waterside strip. Only clear the hardstand; the landward
// edges below follow the front of the two mapped planters and pink walk.
// Far masks clip against land, near masks clear grass before pond stamping.
export const apron=[
  // Piers 8 and 7, from the open landing to the switchbacks. Leave the
  // long beds at (801.5,-796.4) and (853.2,-773.7) on their original side.
  [767,-801,774,-787,805,-775,813,-783,860,-762,865,-749,892,-737,
    905,-744,909,-752,898,-756,888,-760,878.6,-762.5,853.2,-773.7,
    827.2,-785.1,801.5,-796.4,788,-802,772,-810,766,-817],
  [759,-831,769,-802,778,-806,767,-836],
  // Pier 7/8 lower entrances continue inland beyond the seafront strip.
  [783,-797,794,-791,801,-806,791,-811],
  [878,-752,889,-747,896,-768,886,-773],
  // Pink tiled lower walk, including its covered breaks. Keep the
  // planted upper terraces separate from the hard edge at the drain.
  [899,-744,959,-711,995,-701,1054,-679,1076,-673,1175,-644,1188,-650,
    1188,-657,1147,-670,1116,-679,1066,-694,1023,-708,977,-725,
    940,-739,900,-753],
  // Covered aprons between the lower path and Man Kwong Street. These
  // stop at the pedestrian side of the kerb, short of the traffic lanes.
  [953,-720,985,-708,982,-723,966,-729],
  [968,-721,978,-717,985,-733,977,-736],
  [1045,-687,1079,-675,1077,-695,1057,-700],
  [1061,-688,1072,-685,1079,-704,1068,-708],
  [1139,-661,1176,-649,1173,-664,1147,-671],
  [1156,-661,1167,-658,1172,-678,1162,-681],
]
export function clearFerryApron(c:CanvasRenderingContext2D,ink:string){
  c.save()
  c.fillStyle=ink
  for(const line of apron){
    c.beginPath()
    c.moveTo(line[0],line[1])
    for(let i=2;i<line.length;i+=2)c.lineTo(line[i],line[i+1])
    c.closePath()
    c.fill()
  }
  c.restore()
}
