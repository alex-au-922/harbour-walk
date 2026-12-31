import type {Barriers} from './barriers.ts'

// B354191720501063A0. Separate circular supports for the taxi stand,
// the narrow north-west bus queue and the remaining passenger islands.
// Retain the gaps between posts and the returns at the tips of the bays.
const taxiSupports=[
  [54.740,11.093],[59.543,11.271],[63.242,11.926],[66.818,12.752],[69.453,13.690],
] as const
const queueSupports=[
  [67.309,43.501],[66.247,44.994],[65.195,46.553],[64.323,48.205],[62.985,49.452],
  [62.183,51.023],[60.926,52.443],[59.902,54.132],[58.827,55.576],[57.718,57.161],
  [56.585,58.664],[55.463,60.033],[54.426,61.402],[53.302,62.822],[52.043,64.327],
  [51.043,65.916],[49.956,67.352],[49.040,68.660],[47.835,70.160],[46.419,72.198],
  [45.331,73.635],[44.417,74.944],[43.155,76.680],[41.552,78.703],[40.464,80.142],
  [39.428,81.219],[38.364,82.649],
] as const
const islandSupports=[
  [82.825,61.536],[80.404,64.430],[85.998,65.668],[79.184,66.243],[78.151,67.353],
  [83.967,68.611],[56.722,69.740],[89.513,69.977],[75.958,70.391],[81.605,71.604],
  [87.121,72.171],[72.675,73.800],[60.104,73.873],[79.187,74.636],[52.071,75.571],
  [85.134,75.786],[71.278,76.062],[76.948,77.706],[50.493,77.921],[82.913,78.226],
  [55.748,79.888],[48.646,80.527],[74.995,80.756],[60.890,80.879],[66.853,82.285],
  [65.871,75.367],[53.920,72.964],[57.680,76.421],[80.482,81.688],[72.585,83.421],[64.749,85.269],
  [59.065,83.542],[45.946,83.960],[44.100,86.568],[41.458,89.760],
] as const

// The taller arcade continues up to the Ocean Terminal forecourt.
const arcadeSupports=[
  [110.447,80.160],[111.474,85.669],[112.631,91.324],[113.609,96.952],
  [114.822,102.540],[115.902,108.241],[117.233,113.688],[118.336,119.392],
  [119.615,125.063],[120.688,130.668],[122.116,136.229],[123.257,141.855],
] as const

export function shelterBarriers(m:Barriers){
  for(const [x,z] of taxiSupports)m.span(x,z,0,x,z,0,.246,3.5,6.4)
  for(const [x,z] of queueSupports)m.span(x,z,0,x,z,0,.227,3.28,6.31)
  for(const [x,z] of islandSupports)m.span(x,z,0,x,z,0,.227,3.28,6.45)
  m.span(73.424,17.303,0,73.424,17.303,0,.248,3.524,6.122)
  for(const [x,z] of arcadeSupports)m.span(x,z,0,x,z,0,.227,3.28,7.993)
  // B354641717801063A0. The ticket office projects beyond the atlas
  // outline in two stages. Leave the inset beside its window open.
  m.span(49.297,4.365,0,51.007,2.248,0,1.564,3.7,6.611,true)
  m.span(52.088,5.423,0,53.227,4.001,0,1.298,3.7,6.611,true)
  // The map outline pulls back at the west corner of the enclosed kiosk
  // behind the tactile strip. Include its interior for direct arrivals.
  m.span(86.94,84.38,0,95.40,72.85,0,1.85,3.62,7.4,true)
}

// The street surface is 4 m at the end of this bay. The original valance
// dipped to 5.66 m. Lift only the last low portion and its column heads,
// tapering back into the existing canopy without moving their bases.
const length=Math.hypot(32.5,44)
export function fitBusShelter(p:Float32Array){
  for(let j=0;j<p.length;j+=3){
    const x=p[j],y=p[j+1],z=p[j+2]
    if(y<5.55||y>6.42||x<37||x>72||z<37||z>84)continue
    // The little crossbeam on the two larger columns beside the return.
    if(x>68.38&&x<68.55&&z>41.18&&z<41.31&&y<5.93){
      p[j+1]+=.273
      continue
    }
    const u=x-68.1,v=z-42.6,d=(-32.5*u+44*v)/length
    if(d<-.72||d>51||Math.abs(44*u+32.5*v)>.85*length)continue
    // Round column heads were level in small batches, up to 16 cm
    // below the sloping roof. Meet its plane without lifting the fascia.
    const roof=5.756+.01347*d
    if(y<roof&&queueSupports.some(([a,b])=>(x-a)**2+(z-b)**2<.25**2))p[j+1]=roof
    if(d<39.45)p[j+1]+=.55*(1-d/39.45)
  }
}
