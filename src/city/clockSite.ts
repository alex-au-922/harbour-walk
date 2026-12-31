// Calibrate the surveyed Edwardian tower without stretching the circular
// clock plates or moving its wall footprint. The plaza paving ranges from
// 4.11 to 4.20 m. The 44 m dome and 7 m lightning rod are separate heights.
// https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/monuments_43/index.html
export const clockSite={x:8.09,z:5.27,yaw:.857,paving:4.15,dome:48.15,tip:55.15} as const
const knots=[[4.318,clockSite.paving],[22.9,24.05],[27.65,28.80],[45.62,clockSite.dome],[53.534,clockSite.tip]] as const

export function clockHeight(y:number){
  let k=1
  while(k<knots.length-1&&y>knots[k][0])k++
  const [a,b]=knots[k-1],[c,d]=knots[k]
  return b+(y-a)*(d-b)/(c-a)
}

export function fitClock(p:Float32Array){
  for(let j=1;j<p.length;j+=3){
    // Continue the lowest plinth through the slightly uneven paving.
    p[j]=p[j]<4.33?clockSite.paving-.065:clockHeight(p[j])
  }
}

// Ring centres and forward clearance of the four different measured
// surrounds. Local +Z, +X, -Z, -X in order around the square shaft.
export const clockFaces=[
  [-.019,25.355,3.397],
  [-.023,25.211,3.182],
  [ .013,25.211,3.289],
  [ .021,25.211,3.463]
] as const

// Convert the physical height back to the masonry courses in the original
// survey. The holiday artwork and the window recesses use the same joints.
export const clockRegister=`
float towerCourse(float worldY){
  ${knots.slice(1).map(([c,d],i)=>{
    const [a,b]=knots[i]
    return (i<knots.length-2?'if(worldY<'+d+')':'')+'return '+a+'+(worldY-'+b+')*'+((c-a)/(d-b)).toFixed(8)+';'
  }).join('\n  ')}
}
vec2 towerAxes(vec2 world){
  vec2 v=world-vec2(8.09,5.27);
  return vec2(dot(v,vec2(${Math.cos(clockSite.yaw).toFixed(8)},-${Math.sin(clockSite.yaw).toFixed(8)})),dot(v,vec2(${Math.sin(clockSite.yaw).toFixed(8)},${Math.cos(clockSite.yaw).toFixed(8)})));
}
vec2 towerPlate(vec2 axis){
  if(abs(axis.x)>abs(axis.y))return axis.x>0.?vec2(.023,25.211):vec2(.021,25.211);
  return axis.y>0.?vec2(-.019,25.355):vec2(-.013,25.211);
}
// Opening centre, half-width, sill and lintel along each face.
vec4 towerOpening(vec2 axis,float y){
  bool side=abs(axis.x)>abs(axis.y);
  if(y>26.98)return vec4(side?(axis.x>0.?.085:-.035):.018,1.38,28.06,30.03);
  if(side){
    if(y>15.43&&y<19.97)return vec4(axis.x>0.?0.:.113,.736,16.91,19.07);
    if(axis.x>0.){
      if(y<10.)return vec4(.02,.719,5.45,8.68);
      if(y<15.43)return vec4(.016,.737,11.88,14.32);
      return vec4(.0,.747,20.83,23.03);
    }
  }else if(axis.y>0.&&y<10.)return vec4(-.025,.784,5.45,7.68);
  return vec4(9.,.1,0.,1.);
}
`
