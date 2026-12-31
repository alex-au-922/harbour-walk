import * as T from 'three'

// Horizontal coordinates are fractions of a surveyed span. Stock, door
// pulls and glass all fit behind the existing 26.25 cm projecting stiles.
// Vertical units default to fractions of the varying shopfront height.
export type ShopModel='entry'|'lobby'|'case'|'shutter'|'cafe'|'market'|'fashion'|'goods'|'glass'|'counter'|'hatch'
type Height='opening'|'floor'|'head'
type Pair=[number,number]
const stone=1,sign=2,pane=3,lamp=4,lining=5,oak=6,brass=7,slat=8,iron=9
const stock=10,ivory=11,amber=12,trim=13,board=14,frame=0

export function stockType(key:number):ShopModel{
  const name=key%32
  if([1,4,5,15,22,26].includes(name))return 'market'
  if([7,9,13,16,21].includes(name))return 'fashion'
  if([3,6,11,12,18,20,23,24,25,31].includes(name))return 'goods'
  return 'cafe'
}

export function shopGeometry(model:ShopModel){
  const pos:number[]=[],finish:number[]=[],indices:number[]=[]
  function vertex(material:number,x:number,y:number,z:number,tint:number,height:Height='opening',pivot=-1){
    pos.push(x,height==='opening'?0:y,z)
    finish.push(material,height==='opening'?y:height==='head'?1:0,tint,pivot)
  }
  function quad(a:number,b:number,c:number,d:number){
    indices.push(a,b,c,a,c,d)
  }
  function block(material:number,x:number,y:number,z:number,w:number,h:number,d:number,tint=0,height:Height='opening'){
    const n=pos.length/3
    for(const dz of [-d/2,d/2]){
      vertex(material,x-w/2,y-h/2,z+dz,tint,height)
      vertex(material,x+w/2,y-h/2,z+dz,tint,height)
      vertex(material,x+w/2,y+h/2,z+dz,tint,height)
      vertex(material,x-w/2,y+h/2,z+dz,tint,height)
    }
    quad(n+4,n+5,n+6,n+7)
    quad(n+3,n+2,n+1,n)
    for(let i=0;i<4;i++)quad(n+i,n+(i+1)%4,n+4+(i+1)%4,n+4+i)
  }
  // Turn a short profile into a solid object. The same indexed rings are
  // used for spun lampshades, tea jars, bakery goods and enamel cups.
  function vessel(material:number,x:number,y:number,z:number,r:number,d:number,profile:Pair[],tint=0){
    const n=pos.length/3,sides=8
    for(const [u,h] of profile){
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides
        vertex(material,x+r*u*Math.sin(a),y+h,z+d*u*Math.cos(a),tint,'opening',x)
      }
    }
    const last=n+sides*(profile.length-1)
    for(let j=0;j<sides;j++){
      const k=(j+1)%sides
      for(let i=n;i<last;i+=sides)quad(i+j,i+k,i+k+sides,i+j+sides)
      if(j>0&&k)indices.push(n,n+k,n+j,last,last+j,last+k)
    }
  }
  function hanging(x:number,tint:number){
    const cloth:Pair[]=[[-.039,0],[-.041,.152],[-.052,.115],[-.065,.132],[-.051,.235],
      [-.016,.26],[0,.246],[.016,.26],[.051,.235],[.065,.132],[.052,.115],[.041,.152],[.039,0]]
    const n=pos.length/3,size=cloth.length
    for(const z of [.108,.171]){
      for(const [u,v] of cloth)vertex(stock,x+u,.44+v,z,tint)
    }
    const faces=T.ShapeUtils.triangulateShape(cloth.map(([u,v])=>new T.Vector2(u,v)),[])
    for(const [a,b,c] of faces)indices.push(n+a,n+b,n+c,n+a+size,n+b+size,n+c+size)
    for(let i=0;i<size;i++)quad(n+i,n+(i+1)%size,n+size+(i+1)%size,n+size+i)
    block(brass,x,.736,.132,.003,.101,.02)
    block(ivory,x,.566,.173,.003,.24,.009)
    block(iron,x,.683,.175,.019,.014,.012)
    block(brass,x+.021,.601,.174,.024,.005,.01)
    // Small details move with the hanger when the display is very wide.
    for(let i=n*4+3;i<finish.length;i+=4)finish[i]=x
  }

  function foldedSteel(leaves:number,bottom:number,height:number){
    for(let j=0;j<leaves;j++){
      let last=-1
      for(const [u,z] of [[0,.112],[.15,.156],[.33,.162],[.88,.139],[1,.112]]){
        const i=pos.length/3
        const y=bottom+(j+u)*height/leaves
        for(const x of [.019,.981])vertex(slat,x,y,z,j)
        if(last>=0)quad(last,last+1,i+1,i)
        last=i
      }
    }
  }

  if(model==='counter'||model==='hatch'){
    // Narrow serving windows under the observation-wheel pavilion.
    block(model==='hatch'?iron:lining,.5,.5,.014,.991,.997,.051)
    for(const x of [.021,.979])block(iron,x,.5,.102,.041,1,.15)
    block(oak,.5,.04,.094,.998,.075,.166)
    block(brass,.5,.046,.177,.975,.016,.006)
    block(frame,.5,.975,.109,.989,.05,.139)
    if(model==='hatch'){
      foldedSteel(19,.088,.886)
      block(frame,.5,.102,.105,.933,.054,.146)
      block(iron,.5,.139,.164,.154,.045,.026)
    }else{
      block(lamp,.5,.937,.121,.857,.019,.094)
      block(oak,.5,.319,.099,.931,.025,.145)
      block(brass,.5,.319,.172,.931,.009,.008)
      // An enamel price board and brass clips hang behind the tea tins.
      block(oak,.5,.663,.056,.77,.423,.032)
      block(board,.5,.663,.076,.717,.377,.014)
      for(let j=0;j<4;j++){
        block(ivory,.411,.759-j*.067,.086,.359-.05*(j%3),.013,.009)
        block(brass,.708,.759-j*.067,.086,.084,.013,.009)
      }
      for(const x of [.257,.739])block(brass,x,.86,.081,.033,.068,.02)
      for(let j=0;j<4;j++){
        const x=.174+j*.218
        vessel(stock,x,.077,.104,.069,.06,[[1,0],[1,.151],[.81,.172]],j)
        vessel(brass,x,.249,.104,.065,.061,[[1,0],[1,.019]])
        vessel(amber,x,.331,.123,.087,.051,[[.79,0],[1,.028],[.8,.052],[.49,.068]],j)
      }
    }
  }else if(model==='glass'){
    // One non-overlapping pane across the two display bays. The middle
    // mullion, door and lockset stand forward of the glazing.
    for(const [x,y] of [[.03,.272],[.653,.272],[.653,.966],[.03,.966]]){
      vertex(pane,x,y,.224,0)
    }
    quad(0,1,2,3)
  }else if(model==='shutter'){
    // Interlocking steel curtain. The leading lip of each leaf folds out
    // and back into the next groove, including at a grazing view.
    block(iron,.5,.5,.032,.998,1.012,.077)
    foldedSteel(37,.094,.912)
    for(const x of [.018,.982]){
      block(iron,x,.523,.133,.035,.975,.222)
      block(frame,x,.523,.245,.021,.968,.025)
    }
    for(const x of [.245,.755]){
      block(iron,x,.551,.174,.009,.901,.029)
      block(frame,x,.237,.196,.021,.081,.021)
    }
    block(stone,.5,-.338,.103,.998,1.204,.189,0,'floor')
    block(frame,.5,.102,.158,.964,.035,.142)
    block(iron,.5,.128,.211,.065,.062,.054)
    block(brass,.5,.124,.247,.026,.033,.021)
    block(iron,.5,.126,.259,.005,.013,.006)
    block(trim,.5,.329,.134,.998,.678,.241,0,'head')
    block(frame,.5,.028,.218,.995,.073,.073,0,'head')
  }else if(model==='entry'||model==='lobby'||model==='case'){
    const shop=model==='case',lobby=model==='lobby'
    block(shop?lining:lobby?pane:stone,.5,.499,.022,.998,1.017,.077)
    block(shop?sign:frame,.5,.337,.153,.998,.69,.24,0,'head')
    block(stone,.5,-.33,.103,.998,1.21,.181,0,'floor')
    block(frame,.5,.271,.15,.99,.067,.157,0,'floor')
    const divisions=shop?3:lobby?5:4
    for(let j=0;j<=divisions;j++){
      const edge=j===0||j===divisions
      block(frame,.016+.968*j/divisions,.5,.15,edge?.029:.012,1.009,.224)
    }
    if(shop){
      // A deep opaque cabinet hides the old ground-floor survey skin.
      // The joinery stays in place as the individual goods leave view.
      block(oak,.337,.174,.125,.62,.169,.19)
      block(brass,.337,.262,.149,.62,.015,.149)
      block(iron,.338,.875,.133,.62,.014,.143)
      block(lamp,.338,.966,.138,.62,.014,.16)
      block(pane,.823,.52,.112,.297,.865,.086)
      block(trim,.823,.861,.143,.298,.043,.14)
      block(frame,.751,.437,.233,.009,.207,.052)
      for(const y of [.338,.536])block(iron,.751,y,.195,.012,.016,.094)
      block(trim,.5,.724,.333,.998,.14,.613,0,'head')
      block(iron,.5,.658,.623,.998,.14,.047,0,'head')
      block(lamp,.5,.631,.435,.917,.037,.102,0,'head')
    }else if(lobby){
      block(frame,.5,.72,.157,.984,.027,.145)
      block(lamp,.5,.951,.171,.924,.012,.111)
    }else{
      for(const x of [.381,.619]){
        block(pane,x,.52,.111,.225,.866,.079)
        block(frame,x<.5?.467:.533,.432,.195,.009,.216,.096)
      }
      block(iron,.5,.913,.141,.486,.046,.139)
    }
  }else{
    // The detail pass is shared by all nearby instances of each business
    // family. Every object sits on a support within the glazed cabinet.
    for(let bay=0;bay<2;bay++){
      const c=.177+.32*bay
      const shelf=(y:number)=>{
        block(oak,c,y,.14,.294,.014,.153)
        block(brass,c,y+.002,.216,.294,.006,.008)
      }
      block(lamp,c,.863,.141,.263,.01,.088)
      if(model==='cafe'){
        const x=c+(bay?-.073:.073)
        block(iron,x,.763,.169,.003,.206,.012)
        vessel(brass,x,.619,.163,.036,.048,[[1,0],[.82,.029],[.25,.049]])
        vessel(lamp,x,.611,.163,.027,.035,[[.81,0],[1,.01]])
        const menu=c+(bay?.071:-.071)
        block(oak,menu,.687,.079,.127,.246,.032)
        block(board,menu,.687,.098,.113,.224,.012)
        for(let j=0;j<5;j++){
          block(ivory,menu-.009,.747-j*.032,.107,.069-j%3*.006,.006,.006)
          block(brass,menu+.04,.747-j*.032,.107,.01,.006,.006)
        }
        shelf(.406)
        for(let j=-2;j<=2;j++){
          const u=c+j*.053
          vessel(amber,u,.27,.142,.023,.061,[[.76,0],[1,.021],[.89,.041],[.35,.055]],j+bay*7)
        }
        for(let j=-1;j<=1;j++){
          const u=c+j*.079
          vessel(ivory,u,.413,.143,.03,.056,[[.8,0],[1,.009]])
          vessel(j===0?stock:ivory,u,.422,.143,.021,.047,[[.67,0],[1,.061]],bay+2)
          vessel(board,u,.483,.143,.018,.038,[[1,0],[1,.002]])
        }
      }else if(model==='fashion'){
        block(brass,c,.784,.132,.306,.012,.035)
        for(const s of [-1,1])hanging(c+.068*s,bay*2+s)
        for(let j=0;j<3;j++){
          block(stock,c-.071,.286+j*.032,.139,.106,.031,.132,bay*4+j)
          block(stock,c+.071,.286+j*.032,.14,.11,.031,.123,bay*4+j+1)
        }
      }else if(model==='market'){
        for(let row=0;row<3;row++){
          const y=.27+.193*row
          if(row)shelf(y-.007)
          for(let j=0;j<5;j++){
            const x=c+(j-2)*.052,tint=bay*15+row*5+j
            if((row+bay)%2){
              block(stock,x,y+.063,.141,.043,.126,.111,tint)
              block(ivory,x,y+.044,.198,.04,.035,.009)
            }else{
              vessel(stock,x,y,.139,.021,.057,[[1,0],[1,.095],[.62,.109]],tint)
              vessel(brass,x,y+.109,.139,.014,.038,[[1,0],[1,.018]])
            }
          }
        }
      }else{
        for(let row=0;row<3;row++){
          const y=.27+.193*row
          if(row)shelf(y-.007)
          for(let j=0;j<8;j++){
            const x=c+(j-3.5)*.033,tint=bay*24+row*8+j
            const h=.076+.014*(tint%5)
            block(stock,x,y+h*.5,.138,.029,h,.091+.009*(j%3),tint)
            block(brass,x,y+.023,.191+.0045*(j%3),.027,.006,.018)
          }
        }
      }
    }
  }
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('finish',new T.Float32BufferAttribute(finish,4))
  geometry.setIndex(indices)
  geometry.instanceCount=0
  return geometry
}
