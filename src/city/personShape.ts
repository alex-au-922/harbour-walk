import * as T from 'three'
import {type Hair,type HairColor,type Appearance,type Body,type Frame,defaultHair} from '../avatar.ts'
import {renderStyle} from './renderStyle.ts'
import {haircut,hairShades} from './personHair.ts'
import {portrait} from './personFace.ts'
import {roundContour} from './roundContour.ts'
import {layers} from './winterLayers.ts'
import {palettes,garmentHem} from './appearance.ts'
import {cut,fitBody,joinRings} from './garmentCut.ts'
import {fitFrame,shoulderFit} from './frame.ts'

export type Look='jacket'|'parka'|'coat'
type V=[number,number,number]
type Row=[y:number,x:number,z:number,rx:number,rz:number,shade?:number]
type Skin=number|[bone:number,second:number,weight:number]
type Binding=Skin|((x:number,y:number,z:number)=>Skin)
const pi=Math.PI,tau=2*pi
export const hipY=.897,kneeY=.488,ankleY=.083,hipX=.094
export const shoulderY=1.376,elbowY=1.086,wristY=.821
export const handBase=wristY-.084
export const leg=(i:number)=>5+3*i
export const arm=(i:number)=>11+12*i
export const coatFront=(i:number)=>38+i
export function shoulder(style:Look,body:Body=0,frame:Frame=0){
  return baseShoulder(style,body)*shoulderFit(frame)
}
function baseShoulder(style:Look,body:Body){
  if(body===1)return style==='parka'?.211:style==='coat'?.201:.206
  if(body===2)return style==='parka'?.179:style==='coat'?.168:.172
  return style==='coat'?.175:style==='parka'?.19:.198
}
export const fingers=[.0305,.0101,-.0101,-.0295]
export const lengths=[.079,.087,.08,.063]
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const curve=(n:number,p:number)=>Math.sign(n)*Math.pow(Math.abs(n),p)
const cream=0xebe5d4,brass=0xd8a560
const shade=(col:number,amount:number)=>new T.Color(col).multiplyScalar(amount).getHex()
const contrast=(col:number)=>new T.Color(col).getHSL({h:0,s:0,l:0}).l>.55?0x243048:cream

// Vertex positions are authored in standing body space. The same bone
// indices work for all three outfits. Only the two weights at a seam vary.
export class Pattern {
  p:number[]=[]
  rgb:number[]=[]
  ids:number[]=[]
  weights:number[]=[]
  ix:number[]=[]
  hairFlow:number[]=[]
  faceData:number[]=[]
  aperture?:[number,number]
  skinUV:number[]=[]
  // Portrait-only material classes share the single skinned draw call.
  // Windbreaker, wool, knit, leather, denim and hands, respectively.
  fabric=0
  private fabricType:number[]=[]
  private dye=new T.Color()
  v(bind:Binding,col:number,x:number,y:number,z:number,value:number){
    const id=this.p.length/3
    if(this.fabric)this.fabricType[id]=this.fabric
    const key=typeof bind==='function'?bind(x,y,z):bind
    if(typeof key==='number'){
      this.ids.push(key,0,0,0)
      this.weights.push(255,0,0,0)
    }else{
      const q=Math.round(255*clamp(key[2]))
      this.ids.push(key[0],key[1],0,0)
      this.weights.push(255-q,q,0,0)
    }
    const dye=this.dye.setHex(col)
    this.rgb.push(clamp(dye.r*value),clamp(dye.g*value),clamp(dye.b*value))
    this.p.push(x,y,z)
    return id
  }
  private shell(start:number,n:number,m:number,cap=true){
    for(let j=1;j<m;j++)for(let i=0;i<n;i++){
      const a=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n
      this.ix.push(a,b,a+n,a+n,b,b+n)
    }
    if(cap)for(let i=1;i<n-1;i++){
      const top=start+(m-1)*n
      this.ix.push(start,start+i+1,start+i,top,top+i,top+i+1)
    }
  }
  loft(bind:Binding,col:number,rows:Row[],n=12,power=1,fold=0){
    const start=this.p.length/3
    for(let j=0;j<rows.length;j++){
      const [y,x,z,w,d,l=1]=rows[j]
      for(let i=0;i<n;i++){
        const a=tau*i/n,ripple=Math.sin(a*5+.37*j),f=1+fold*ripple
        this.v(bind,col,x+w*f*curve(Math.sin(a),power),y,z+d*f*curve(Math.cos(a),power),l*(1+fold*ripple*3))
      }
    }
    this.shell(start,n,rows.length)
  }
  surface(bind:Binding,col:number,n:number,m:number,fn:(a:number,v:number)=>[number,number,number,number],cap=false){
    const start=this.p.length/3
    for(let j=0;j<m;j++)for(let i=0;i<n;i++)this.v(bind,col,...fn(tau*i/n,j/(m-1)))
    this.shell(start,n,m,cap)
  }
  oval(bind:Binding,col:number,x:number,y:number,z:number,w:number,h:number,d:number,n=8,m=5){
    const rows:Row[]=[]
    for(let j=0;j<=m;j++){
      const a=pi*j/m,r=Math.max(.045,Math.sin(a))
      rows.push([y-h*Math.cos(a),x,z,w*r,d*r,.93-.07*Math.cos(a)])
    }
    this.loft(bind,col,rows,n)
  }
  panel(bind:Binding,col:number,points:V[],back=false){
    const start=this.p.length/3
    for(const [x,y,z] of points)this.v(bind,col,x,y,z,1)
    const [a,b,c]=points
    const sign=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    for(let i=1;i<points.length-1;i++){
      if((sign>0)===back)this.ix.push(start,start+i,start+i+1)
      else this.ix.push(start,start+i+1,start+i)
    }
  }
  // A continuous swept section keeps seams, fingers and laces joined
  // through changes in direction. The reference frame travels with it.
  cord(bind:Binding,col:number,points:V[],radius:number|number[],n=6){
    const start=this.p.length/3,t=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
    for(let j=0;j<points.length;j++){
      const [x,y,z]=points[j],r=typeof radius==='number'?radius:radius[j]
      t.set(...points[Math.min(points.length-1,j+1)]).sub(b.set(...points[Math.max(0,j-1)])).normalize()
      if(!j)a.set(0,Math.abs(t.y)<.85?1:0,Math.abs(t.y)<.85?0:1)
      a.addScaledVector(t,-a.dot(t)).normalize()
      b.crossVectors(t,a)
      for(let i=0;i<n;i++){
        const c=Math.cos(tau*i/n)*r,s=Math.sin(tau*i/n)*r
        this.v(bind,col,x+a.x*c+b.x*s,y+a.y*c+b.y*s,z+a.z*c+b.z*s,1)
      }
    }
    this.shell(start,n,points.length)
  }
  // Open surfaces for lids, lips and irises. In local head coordinates
  // a front-facing patch looks down -Z. Mirror its winding on the left.
  patch(bind:Binding,cols:number,rows:number,
        point:(u:number,v:number)=>[number,number,number,number,number],mirror=false){
    const first=this.p.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [x,y,z,col,light]=point(i/cols,j/rows)
      this.v(bind,col,x,y,z,light)
      if(!i||!j)continue
      const d=first+j*(cols+1)+i,c=d-1,b=d-cols-1,a=b-1
      if(mirror)this.ix.push(a,b,c,b,d,c)
      else this.ix.push(a,c,b,b,c,d)
    }
  }
  // Wide shots share the moving mesh. One byte identifies the surface,
  // without the portrait's full face, anisotropic hair and cloth attributes.
  walkRegions(face:number,head:number){
    const region=new Uint8Array(this.p.length/3)
    for(let i=0;i<face;i++){
      const part=this.faceData[3*i]
      region[i]=part===2?2:part===3?3:part===1.875?4:this.skinUV[2*i]?1:0
    }
    region.fill(5,face,head)
    // Reuse the region byte for fabrics 7–11. No second vertex buffer
    // on a moving player. 6 remains the skin on exposed hands.
    for(let i=head;i<region.length;i++){
      const fabric=this.fabricType[i]
      if(fabric)region[i]=fabric===6?6:6+fabric
    }
    return new T.BufferAttribute(region,1)
  }
  finish(close=false){
    const g=new T.BufferGeometry()
    if(this.aperture)g.userData.aperture=this.aperture
    if(close){
      const flow=new Float32Array(this.p.length)
      for(let i=0;i<this.hairFlow.length;i++)flow[i]=this.hairFlow[i]??0
      g.setAttribute('hairFlow',new T.BufferAttribute(flow,3))
      const face=new Float32Array(this.p.length)
      for(let i=0;i<this.faceData.length;i++)face[i]=this.faceData[i]??0
      g.setAttribute('faceData',new T.BufferAttribute(face,3))
      const fabric=new Uint8Array(this.p.length/3)
      fabric.set(this.fabricType)
      g.setAttribute('fabricType',new T.BufferAttribute(fabric,1))
    }
    if(this.skinUV.length){
      const skinUV=new Uint16Array(this.p.length/3*2)
      for(let i=0;i<this.skinUV.length;i++)skinUV[i]=Math.round((this.skinUV[i]??0)*65535)
      g.setAttribute('skinUV',new T.BufferAttribute(skinUV,2,true))
    }
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Uint16BufferAttribute(this.rgb.map(c=>Math.round(c*65535)),3,true))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.ids,4))
    g.setAttribute('skinWeight',new T.Uint8BufferAttribute(this.weights,4,true))
    g.setIndex(this.ix)
    g.computeVertexNormals()
    return g
  }
}

function dress(k:Pattern,style:Look,coat:number,pants:number,a:Appearance,detail:number,lapBones:boolean){
  const long=style==='coat',puff=style==='parka',fine=detail>0
  const dark=shade(coat,.47),trim=contrast(coat)
  const hem=garmentHem(style,a.tailoring)
  // The player can sit. A packed pedestrian only walks and keeps the
  // original thigh weights and 38-joint animation palette.
  const support=(i:number)=>long&&lapBones?coatFront(i):leg(i)
  const binding=(x:number,y:number,z:number):Skin=>{
    if(y>.98)return [0,1,clamp((y-.98)/.17)]
    if(long&&Math.abs(x)<.0001&&z<0&&y<.824)return [support(0),support(1),.5]
    const lap=clamp((.974-y)/.24)*clamp((.13-z)/.21)
    const side=x<0?0:1
    return [long?36+side:4,support(side),lap]
  }
  k.fabric=5
  // Curve the seat up into both thighs. Its bottom edge tucks into
  // the inseams instead of hanging below the short jacket as a shelf.
  k.surface(0,pants,12,4,(angle,v)=>{
    const j=Math.round(v*3),side=curve(Math.sin(angle),.91)
    const y=[.789,.816,.883,.956][j]+(.021*side*side+.021*clamp(-Math.cos(angle)))*(1-v)**2
    const fit=long?.57:1-.266*clamp((y-.816)/.068)
    return [side*[.05,.133,.171,.15][j]*fit,y,
      .008*(1-v)+curve(Math.cos(angle),.91)*[.034,.098,.128,.108][j]*fit,j===0?.76:1]
  },true)
  const {at,heights}=cut(k,style,a,coat,trim,hem,binding,arm,shoulder(style),elbowY,wristY,detail)
  layers({k,bind:binding,coat,trim,dark,style,tailoring:a.tailoring,hem,detail,at,heights})
  if(style==='jacket'&&a.tailoring===0){
    // A flat leather sling wraps around the shoulder and hip. Give
    // both edges a slight bevel and darken the fabric beneath them.
    k.fabric=4
    function sling(u:number,y:number,back:boolean,offset=0):V{
      // Burnish the turned edges on the back. Keep the centre and the
      // shoulder grip at their original depth for the curled fingertips.
      const index=Math.round(5*u)
      const along=back?[0,.065,.131,.869,.935,1][index]:u
      const x=.012-.674*(y-1.17)+.012*clamp((y-1.339)/.054)**2+(along-.5)*.044-.022*clamp((1.096-y)/.126)**2
      const depth=back?[.003,.009,.008,.008,.009,.003][index]:.01+offset+.004*Math.min(1,5*u,5*(1-u))
      return at(x,y,depth,back)
    }
    const leather=0x654430
    for(const back of [false,true]){
      k.patch(binding,5,fine?17:10,(u,v)=>{
        const light=back?[.32,1.48,.74,.74,1.48,.32][Math.round(5*u)]:u===0||u===1?.36:u<.25||u>.75?1.06:.87
        return [...sling(u,.968+.417*v,back),leather,light]
      },back)
    }
    k.patch(1,5,fine?10:5,(u,v)=>{
      const start=sling(u,1.385,false),end=sling(u,1.385,true)
      const lift=Math.sin(Math.PI*v)
      return [start[0]+v*(end[0]-start[0])-.005*lift,1.385+(.034+.01*u)*lift**.62,start[2]+v*(end[2]-start[2]),
        leather,u===0||u===1?.39:.94]
    })
    k.patch(binding,5,8,(u,v)=>{
      const start=sling(u,.968,false)
      const x=start[0]+(.183-start[0])*Math.sin(v*pi*.637)+.013*(u-.5)*Math.sin(v*pi)
      const y=.968-.041*Math.sin(v*pi)*(.96-.61*(u-.5))+.035*v+.048*(u-.5)*v
      return [x,y,start[2]+(.144-start[2])*(v*v*(3-2*v)),leather,
        u===0||u===1?.41:.85]
    },true)
    k.loft(binding,0x492d26,[[.871,.06,.162,.124,.041,.64],[.885,.061,.171,.145,.053,.93],
      [.924,.061,.17,.149,.058],[1.033,.061,.151,.151,.056],[1.068,.062,.145,.132,.05]],12,.45)
    // A rolled flap curves down over the pouch. Sew its border and
    // the clasp to the same section rather than a flat plane in front.
    const section=[
      [.911,.127,.215,.42],[.918,.14,.236,.77],[.922,.142,.239,1.47],
      [.946,.146,.241,.94],[1.021,.146,.226,1.07],[1.051,.141,.212,1.06],[1.066,.126,.187,.62]
    ]
    k.patch(binding,8,section.length-1,(u,v)=>{
      const [y,r,z,light]=section[Math.round(v*(section.length-1))]
      const across=[-1,-.97,-.937,-.62,0,.62,.937,.97,1][Math.round(8*u)]
      const edge=Math.abs(across)
      const depth=z-.018*edge**3-.019*edge**48-.005*edge**5*v
      return [.061+r*across,y+.01*edge**4*(1-2*v),depth,0x8c5035,
        light*(edge===1?.47:edge===.97?1.31:edge===.937?.81:1)]
    },true)
    k.patch(binding,3,5,(u,v)=>{
      const j=Math.round(5*v)
      const [y,z]=[[.894,.22],[.911,.237],[.922,.243],[.946,.246],[.978,.24],[.986,.229]][j]
      return [.061+.041*(u-.5),y,z,0x4d3229,u===0||u===1?.66:1.02]
    },true)
    k.fabric=0
    k.oval(binding,brass,.061,.942,.247,.013,.013,.004,7,3)
    const loop:V[]=[]
    for(const [u,v] of [[0,0],[.5,0],[1,0],[1,1],[.5,1],[0,1],[0,0]]){
      loop.push(sling(u,1.278+.021*u+.023*v,false,.004))
    }
    k.cord(1,0xb8905f,loop,.0025,5)
  }else if(puff&&a.tailoring===2){
    k.fabric=0
    const centre:V=at(.099,1.29,.011)
    for(let i=0;i<6;i++){
      const u=i*tau/6,dx=Math.cos(u),dy=Math.sin(u)
      const flake=(r:number,side=0):V=>{
        const x=dx*r-dy*side
        return [centre[0]+x,centre[1]+dy*r+dx*side,centre[2]+x*.46]
      }
      k.cord(1,trim,[centre,flake(.033)],.0023,3)
      k.cord(1,trim,[flake(.027,-.008),flake(.019),flake(.027,.008)],.002,3)
    }
    k.oval(1,brass,centre[0],centre[1],centre[2]-.004,.008,.008,.004,5,2)
  }
}

function trousers(k:Pattern,i:number,a:Appearance,pants:number,style:Look){
  const s=i*2-1,x=s*hipX,thigh=leg(i),shin=thigh+1,shoe=shin+1
  k.fabric=5
  const slim=a.bottom===1,cargo=a.bottom===2,jog=a.bottom===3,long=style==='coat'
  const w=slim?.055:cargo?.074:jog?.063:.068
  // Let the front tuck under the hem as the thigh rises. Retain the
  // underside on the thigh so sitting still rests on the same seat.
  const limb=(_x:number,y:number,z:number):Skin=>{
    const hip=.688+.066*clamp((z+.015)/.097)
    return y>.719?[thigh,0,clamp((y-hip)/.193)]:[shin,thigh,clamp((y-.423)/.123)]
  }
  const denim:Row[]=[[.105,x,0,w*.91,.067,.79],[.142,x,.002,w,.075],[.161,x,-.003,w*.91,.07,.77],
    [.207,x,.003,w*(slim?.85:.94),.069],[.328,x,.005,w*1.015,.082],[.411,x,-.001,w*.973,.075,.94],
    [.455,x,-.004,w,.078,.87],[.481,x,-.005,w*1.025,.083],[.529,x,-.004,w*1.03,.079],
    [.624,x,-.003,w*1.125,.093],[.738,x*.92,-.002,.078,.091],[.829,x*.82,.002,.075,.082],
    [.926,x*.72,0,.054,.071,.81]]
  if(jog)for(const row of denim){
    if(row[0]<.205){row[3]*=.77;row[4]*=.84}
    else if(row[0]>.32&&row[0]<.72){row[3]*=1.065;row[4]*=1.07}
  }
  // Taper the hidden part inside the coat lining. During a high kick
  // the front of the coat rises with the thigh while its back hangs free.
  if(long)for(const row of denim){
    const t=clamp((row[0]-.55)/.18)
    row[3]*=1-t*.37
    row[4]*=1-t*.45
  }
  // Tuck the hem into a boot; a loose cuff must not break through its shaft.
  const tall=a.shoes===1||a.shoes===3,leather=a.shoes===2
  if(tall){
    for(const row of denim)if(row[0]<(a.shoes===1?.23:.19)){row[3]*=.84;row[4]*=.86}
  }else{
    // The trouser opening sits around the collar of a low shoe.
    denim[0]=[.119,x,-.002,Math.max(.06,w*.92),.081,.78]
    denim[1]=[.142,x,0,Math.max(.061,w),.08]
    if(leather&&!slim&&!jog){
      denim[0]=[.154,x,0,w*.96,.075,.71]
      denim[1]=[.162,x,0,w*.978,.076]
      denim[2]=[.181,x,.002,w*.965,.074,.96]
    }else if(jog){
      denim[0]=[.116,x,0,.049,.068,.68]
      denim[1]=[.138,x,0,.051,.073]
      denim[2]=[.154,x,0,.057,.074,.89]
    }
    if(a.body&&!jog){
      const opening=slim?.861:a.body===1?.957:.936
      for(const row of denim)if(row[0]<.236){
        row[3]=Math.max(.056,row[3]*opening)
        row[4]*=a.body===1?.978:.944
      }
    }
  }
  // Break at the ankle and bunch the fabric behind the knee. The
  // diagonal ridges are deliberately softer along the front crease.
  const legPoint=(angle:number,j:number):[number,number,number,number]=>{
    const [y,c,z,w,d,value=1]=denim[j]
    const front=-Math.cos(angle),side=Math.sin(angle)
    const bent=clamp(1-Math.abs(y-kneeY)/.092)
    const ankle=tall?0:clamp(1-Math.abs(y-.165)/.055)
    const skew=(.023*bent+(leather||jog?.003:.013)*ankle)*(.63*s*side+.36*front)
    const fold=Math.sin(3*angle-2.4*j+.54*s)
    const gather=Math.sin(5*angle+j*.43)*.016+(ankle+.61*bent)*(1.23-front)*.024*fold
    const crease=(jog||cargo?0:.055)*clamp((y-.15)/.1)*clamp((.78-y)/.22)*clamp(front)**8
    return [c+w*curve(side,.95)*(1+gather),y+skew,z-d*curve(front,.95)*(1+gather+crease),
      value*(1+gather*2.9-.13*bent*clamp(-front)+1.7*crease)]
  }
  k.surface(limb,pants,12,denim.length,(angle,v)=>legPoint(angle,Math.round(v*(denim.length-1))),true)
  // At sprint flexion the two skin matrices draw the front of the
  // trouser leg inward. A small hidden kneecap preserves the outside arc.
  k.oval(thigh,pants,x,kneeY,-.004,w*.87,.068,.068,8,5)
  const seam=shade(pants,1.55)
  k.patch(limb,2,10,(u,v)=>{
    const [x,y,z]=legPoint(s*pi*.5,Math.round(v*10))
    return [x+s*.001,y,z+(u-.5)*(jog?.014:.004),jog?contrast(pants):seam,u===.5?1:.69]
  },s<0)
  // A knee-length overcoat covers the utility pockets.
  if(cargo&&!long){
    // Follow the side-front of the thigh. The flap sits over the
    // bellows and clears the hand when the arm hangs by the pocket.
    const pocket=(u:number,v:number,lift:number):V=>{
      // Interpolate the actual trouser triangles. The analytic curve
      // lies visibly outside the twelve-sided leg at the pocket edges.
      const theta=s*(pi-.29-1.14*u),j=v<.5?8:9,t=v*2-(j-8)
      const sector=(theta+tau)*12/tau,i=Math.floor(sector),f=sector-i
      const left=i*tau/12,right=(i+1)*tau/12
      const a=legPoint(left,j),b=legPoint(right,j),c=legPoint(left,j+1),d=legPoint(right,j+1)
      const axis=(k:number)=>a[k]+(b[k]-a[k])*f+(c[k]-a[k])*t+Math.max(0,t+f-1)*(a[k]-b[k]-c[k]+d[k])
      return [axis(0)+Math.sin(theta)*lift,axis(1),axis(2)+Math.cos(theta)*lift]
    }
    k.patch(limb,6,5,(u,v)=>{
      const pleat=.0105*Math.min(1,6*u,6*(1-u),5*v,5*(1-v))
      return [...pocket(u,.103+.731*v,pleat+.0005),pants,u===.5?.81:.71+24*pleat]
    },s<0)
    k.patch(limb,6,3,(u,v)=>{
      const h=.61+.176*v+.036*Math.abs(2*u-1)
      const lift=[.014,.018,.016,.007][Math.round(3*v)]*Math.min(1,6*u,6*(1-u))
      return [...pocket(u,h,lift+.0007),pants,v===0?.71:1.095]
    },s<0)
    k.fabric=0
    k.oval(limb,0x82674c,...pocket(.5,.61+.176/3,.019),.005,.006,.005,4,2)
  }
  if(jog&&!tall){
    k.fabric=3
    k.loft(shin,shade(pants,.74),[[.114,x,-.002,.053,.071,.68],[.137,x,0,.055,.076],
      [.15,x,0,.059,.078,.84]],12)
  }
  k.fabric=4
  const boot=palettes.shoeColor[a.shoeColor][1],footStart=k.p.length
  const snow=a.shoes===1,high=a.shoes===3
  const sole=leather?0x231e23:snow?0x3c302b:high?0xf0e6d5:0xd6d3c4
  k.loft(shoe,sole,[[.003,x,-.051,.059,.142,.68],[.012,x,-.051,.064,.145],
    [.033,x,-.05,.064,.146],[.039,x,-.05,.061,.145,.85]],14,.69)
  // The sole is visible to a following camera during the heel kick.
  const tread=leather?0x463a37:snow?0x604632:0x887667
  for(const z of [-.15,-.12,-.09,-.06,.014,.045]){
    const width=z===-.15?.034:.046
    k.loft(shoe,tread,[[.001,x,z,width,.01],[.005,x,z,width,.01]],4,.62)
  }
  k.loft(shoe,boot,[[.035,x,-.05,.063,.143,.75],[.056,x,-.05,.062,.143],
    [.073,x,-.042,.061,.132],[.099,x,-.017,.058,.105],[.122,x,.001,.054,.073],
    [.137,x,.002,.048,.059,.84]],14,.74)
  if(leather){
    // The shaft follows the lower leg. The foot can roll through a
    // stride without pulling the top through the cropped denim.
    k.loft(shin,boot,[[.071,x,.003,.053,.078,.69],[.102,x,.002,.054,.079],
      [.129,x,.002,.051,.066],[.187,x,.002,.047,.055,.73]],12,.87)
  }
  if(snow||high){
    const height=snow?.223:.184
    k.loft(shin,boot,[[.079,x,0,.061,.081,.72],[.111,x,0,.072,.084],
      [.149,x,0,.081,.085],[height,x,0,.085,.089]],12,.9,.014)
    k.loft(shin,snow?cream:contrast(boot),[[height-.024,x,0,.087,.091],
      [height-.005,x,0,.09,.094],[height+.009,x,0,.086,.09]],12,.91,.01)
    if(high)k.oval(shin,cream,x+s*.083,.145,.01,.006,.021,.021,6,3)
  }
  if(!leather){
    const trim=snow?0x302a2a:high?contrast(boot):0x2e4765
    k.cord(shoe,trim,[[x+s*.055,.079,-.10],[x+s*.062,.056,-.04],[x+s*.056,.082,.035],[x+s*.038,.091,.078]],.008)
    for(let n=0;n<4;n++){
      const y=.087+n*.009,z=-.15+n*.0188
      k.cord(shoe,a.shoeColor===0?0xbeb9aa:cream,[[x-.032,y,z+.008],[x,y,z-.002],[x+.032,y,z+.008]],.0028,5)
    }
  }else{
    k.cord(shoe,shade(boot,.56),[[x-.052,.061,-.142],[x-.032,.085,-.142],[x,.091,-.143],
      [x+.032,.085,-.142],[x+.052,.061,-.142]],.0023,5)
  }
  // The last narrows towards the heel. Keep the tread and laces
  // together without changing the stride, heel contact or toe length.
  for(let j=footStart;j<k.p.length;j+=3){
    const heel=clamp((k.p[j+2]+.094)/.144)
    k.p[j]=x+(k.p[j]-x)*(.946-.058*heel)
  }
}

function hands(k:Pattern,i:number,style:Look,skin:number,detail:number,grasp:boolean){
  const s=i*2-1,x=shoulder(style)*s,hand=arm(i)+2
  k.fabric=6
  // The heel of the palm blends into a smaller wrist inside the turned
  // cuff. Roll the knuckle line back on the little finger side.
  const palm:Row[]=[
    [handBase-.013,.003,-.002,.032,.008,.76],[handBase-.005,.001,0,.04,.0132,.92],
    [handBase+.005,0,.001,.041,.0155],[handBase+.024,0,.001,.039,.017],
    [wristY-.037,.002,-.001,.036,.0185],[wristY-.019,.001,-.001,.030,.019],
    [wristY-.003,0,0,.029,.021,.97],[wristY+.027,0,0,.03,.022,.62],
  ]
  const blend=(_x:number,y:number):Skin=>[hand,hand-1,clamp((y-wristY+.009)/.038)]
  const n=16,centre=s>0?5:11,rings:number[][]=[]
  for(let j=0;j<palm.length;j++){
    const [y,bias,z,w,d,l=1]=palm[j],v=j/(palm.length-1),ring:number[]=[]
    for(let t=0;t<n;t++){
      if(j===4&&t===centre){ring.push(-1);continue}
      const angle=tau*t/n,horizontal=curve(Math.sin(angle),.84),side=horizontal*s,front=-Math.cos(angle)
      const pad=clamp(side+.26)*clamp(front)*Math.sin(Math.PI*v)
      // The knuckles form an arc, highest at the long finger. Slim
      // the little finger side of the hand towards the heel.
      const roll=(.007*clamp(.12-side)**2+.003*clamp(side-.25))*clamp(1-v*2.1)
      const ridge=.0014*front**2*Math.cos((horizontal*w+.01)*310)*clamp(1-v*1.7)
      ring.push(k.v(blend,skin,x+s*bias+w*horizontal,y+roll,z-d*curve(front,.91)-.008*pad+ridge,l*(1-.055*front*(1-pad))))
    }
    if(j)joinRings(k,rings[j-1],ring)
    rings.push(ring)
  }
  const bottom=rings[0],top=rings[rings.length-1]
  for(let j=1;j<n-1;j++)k.ix.push(bottom[0],bottom[j+1],bottom[j],top[0],top[j],top[j+1])

  // The thumb shares its root with the palm. Each row rolls across the
  // pad as the thumb folds inward.
  let rim=[rings[3][centre-1],rings[3][centre],rings[3][centre+1],rings[4][centre+1],
    rings[5][centre+1],rings[5][centre],rings[5][centre-1],rings[4][centre-1]]
  const axis=new T.Vector3(),across=new T.Vector3(),along=new T.Vector3()
  const thumb=[
    [.043,.048,.017,.0145,.23],[.048,.057,.022,.0127,.68],[.052,.065,.025,.0115,.91],
    [.054,.076,.028,.0108,1],[.053,.083,.032,.0095,1],[.051,.087,.035,.0054,1],
  ]
  if(grasp){
    thumb.splice(3,0,[.0535,.069,.026,.0119,1])
    thumb.push([.050,.088,.0358,.002,1])
  }
  for(let j=0;j<thumb.length;j++){
    const [dx,dy,dz,r,bend]=thumb[j],ring:number[]=[]
    const u=thumb[j-1]??[.029,.038,.009],v=thumb[j+1]??thumb[j]
    axis.set(s*(v[0]-u[0]),u[1]-v[1],u[2]-v[2]).normalize()
    across.set(-.49,0,-.87*s)
    across.addScaledVector(axis,-across.dot(axis)).normalize()
    along.crossVectors(across,axis)
    for(let t=0;t<8;t++){
      const a=tau*(t-1)/8,c=r*Math.cos(a),d=r*Math.sin(a)
      ring.push(k.v(bend===1?hand+9:[hand,hand+9,bend],skin,x+s*dx+c*along.x+d*across.x,
        wristY-dy+c*along.y+d*across.y,-dz+c*along.z+d*across.z,1-.06*(1-bend)))
    }
    joinRings(k,rim,ring)
    rim=ring
  }
  for(let j=1;j<7;j++)k.ix.push(rim[0],rim[j],rim[j+1])
  for(let j=0;j<4;j++){
    const bone=hand+1+j*2,fx=x+s*fingers[j],len=lengths[j],r=[.0092,.0101,.00935,.00775][j]
    const bind=(_x:number,y:number):Skin=>y>handBase-.013?
      [hand,bone,clamp((handBase+.006-y)/.019)]:[bone,bone+1,clamp((handBase-y-len*.399)/(len*.25))]
    const tip=handBase-len
    const finger:Row[]=[
      [tip,fx,-.004,r*.36,r*.4,.98],[tip+.002,fx,-.004,r*.71,r*.74],
      [tip+.006,fx,-.004,r*.856,r*.882],[tip+len*.275,fx,-.003,r*.82,r*.887,.964],
      [tip+len*.409,fx,-.002,r*.963,r*1.068],[tip+len*.55,fx,-.001,r*.995,r*1.084,.973],
      [handBase-.014,fx,-.0004,r*.974,r*1.005,.952],[handBase+.006,fx,0,r*1.067,r*1.19,.76],
    ]
    if(grasp){
      // Support the bent joint through its full radius and taper into
      // the phalanx. Use the same two bones in the open hand.
      finger.splice(5,0,[tip+.48*len,fx,-.0018,1.053*r,1.179*r,.98])
      finger.splice(7,0,[tip+.656*len,fx,-.0008,.887*r,.921*r,.96])
    }
    if(detail>=2)finger.splice(3,0,[tip+.012,fx,-.0039,r*.824,r*.881])
    k.loft(bind,skin,finger,detail>=2?10:grasp?8:7,.97)
    if(detail>=2)k.patch(bone+1,3,3,(u,v)=>{
      const t=u*2-1
      const width=r*(.39+.18*Math.sin(v*pi))
      return [fx+width*t,tip+.0037+.011*v,-.0038+r*(.96-.151*t*t),
        skin,v<.2?1.19:1.055]
    },true)
  }
}

export function garment(style:Look,hair:Hair=defaultHair(style),tone:HairColor='black',styleCode?:string,close=false,
                        accessory?:(k:Pattern)=>void,lapBones=true){
  const k=new Pattern(),a=renderStyle(styleCode,style)
  const coat=palettes.topColor[a.topColor][1]
  const pants=palettes.bottomColor[a.bottomColor][1]
  const skin=palettes.skin[a.skin][1]
  portrait(k,a,skin,hairShades[tone][1],hair,close)
  const finishContour=close?roundContour(k):undefined
  const face=k.p.length/3
  const hood=style==='parka'||(style==='jacket'&&!a.tailoring&&['wolf','lob','halfup','hime'].includes(hair))
  haircut(k,hair,tone,hood,a.festive,close,skin)
  // Allocate optional folds, nail beds and buttonholes from the remaining
  // portrait budget. All levels keep the complete wrist-to-wrist topology.
  const head=k.p.length/3
  const detail=!close||head>19200?0:head<17700?2:1
  dress(k,style,coat,pants,a,detail,lapBones)
  const dressed=k.p.length/3
  for(let i=0;i<2;i++){
    trousers(k,i,a,pants,style)
    hands(k,i,style,skin,detail,close&&style==='jacket'&&!a.tailoring&&i===0)
  }
  if(a.body){
    const span=shoulder(style,a.body,a.frame)
    fitBody(k,style,a.body,face,head,dressed,shoulder(style),span,hipX,arm)
    if(a.frame)fitFrame(k,a.frame,head,dressed,span,hipX,arm)
  }
  accessory?.(k)
  const geometry=k.finish(close)
  // The coarser leather sits slightly flatter. At the finest level,
  // the nail beds and rounder fingertips need another millimetre.
  if(style==='jacket'&&!a.tailoring)geometry.userData.slingEase=[-.00136,0,.00118][detail]
  if(!close)geometry.setAttribute('walkRegion',k.walkRegions(face,head))
  finishContour?.(geometry.getAttribute('normal'))
  return geometry
}
