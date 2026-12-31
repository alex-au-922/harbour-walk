import { Decorations, type Point, turn } from './christmasLights.ts'
import type { Van } from './avenueSite.ts'

const ivory=0xffedc7,steel=0xa9b5b8,chrome=0xf5e1b7,brass=0xc48741,drink=0xb5682e
const black=0x1f2429,glass=0x28465b,light=0xffdc8f,walnut=0x6c3927

// Local X runs bumper to bumper. Positive Z faces customers. Opaque
// hardware, food and wheels share the same indexed batch as the coachwork.
export class Counter extends Decorations {
  block(tint:number,x:number,y:number,z:number,w:number,h:number,d:number,finish=62){
    const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2,k=z-d/2,m=z+d/2
    this.quad([a,l,m],[b,l,m],[b,u,m],[a,u,m],tint,finish)
    this.quad([b,l,k],[a,l,k],[a,u,k],[b,u,k],tint,finish)
    this.quad([b,l,m],[b,l,k],[b,u,k],[b,u,m],tint,finish)
    this.quad([a,l,k],[a,l,m],[a,u,m],[a,u,k],tint,finish)
    this.quad([a,u,m],[b,u,m],[b,u,k],[a,u,k],tint,finish)
    this.quad([a,l,k],[b,l,k],[b,l,m],[a,l,m],tint,finish)
  }
  disc([x,y,z]:Point,r:number,tint:number,finish=94,n=12){
    const at=(i:number):Point=>[x+r*Math.cos(i*turn/n),y+r*Math.sin(i*turn/n),z]
    for(let i=0;i<n;i++)this.tri([x,y,z],at(i),at(i+1),tint,finish)
  }
  lamp(at:Point,r:number){
    this.disc(at,r,light,255,8)
    this.bulb(at,.45,0xffbd6f)
  }
}

function coach(d:Counter,van:Van,index:number){
  const {paint,trim}=van
  // Streamlined, flat-fronted and split-screen cabs share the wheelbase.
  const slant=[.34,.13,.23][index%3],top=[2.17,2.28,2.21][index%3]
  d.block(black,0,.434,0,4.73,.255,1.44)
  d.block(paint,-.77,.858,0,3.375,.385,1.947,97)
  d.block(paint,1.69,.922,0,1.511,.513,1.84,96)
  d.block(paint,0,.548,0,2.436,.284,1.853)
  for(const s of [-1,1]){
    d.block(paint,s*2.245,.56,0,.419,.288,1.831)
    d.block(steel,s*2.439,.438,0,.151,.133,1.91,133)
    d.block(trim,-.77,.822,s*.981,3.35,.088,.021)
    d.block(ivory,1.695,.852,s*.93,1.497,.041,.033)
    // Window reveals use an inset inner panel with slanting A-pillars.
    d.quad([.944,1.162,s*.908],[2.441,1.162,s*.908],[2.441-slant,top,s*.869],
      [.944,top,s*.869],ivory,68)
    d.quad([1.016,1.229,s*.914],[2.354,1.229,s*.914],[2.354-slant,top-.092,s*.883],
      [1.016,top-.092,s*.883],glass,183)
    d.block(black,1.266,1.646,s*.92,.032,.866,.029)
    d.block(steel,1.106,1.103,s*.942,.166,.039,.036,150)
    d.block(black,2.275,1.356,s*.958,.062,.057,.12)
    d.block(steel,2.275,1.423,s*.993,.112,.195,.045)
    d.block(paint,-2.403,1.719,s*.93,.11,1.346,.09)
    d.block(paint,.882,1.719,s*.93,.105,1.346,.09)
    for(const x of [-1.614,1.64]){
      const z=s*.984
      d.tube([[x,.344,s*.71],[x,.344,z]],.344,black,14,16)
      d.disc([x,.344,z],.344,black,21,16)
      d.disc([x,.344,z+s*.006],.213,steel,122)
      d.disc([x,.344,z+s*.012],.151,ivory,119)
      d.disc([x,.344,z+s*.017],.074,paint)
    }
  }
  d.quad([2.444,1.175,.913],[2.444,1.175,-.913],[2.444-slant,top,-.864],[2.444-slant,top,.864],glass,183)
  for(const a of index%3===2?[-.905,0,.905]:[-.905,.905]){
    d.tube([[2.444,1.175,a],[2.444-slant,top,a*.956]],.039,ivory,74)
  }
  d.block(ivory,1.68-slant*.5,top,0,1.58-slant,.1,1.813,85)
  d.block(black,2.455,.877,0,.044,.297,.868)
  d.block(ivory,2.46,1.151,0,.049,.074,1.819)
  for(const s of [-1,1]){
    d.block(chrome,2.468,.891,s*.649,.057,.205,.293,216)
    d.block(0xe88b26,2.469,1.048,s*.654,.059,.055,.248,169)
    d.block(0xc03c22,-2.469,.862,s*.761,.043,.169,.149,193)
  }
  // The hatch is an opening into a lit galley. Leave the sill and shelf
  // clear between the two pillars, including when viewed from either end.
  d.block(paint,-.77,1.718,-.91,3.38,1.345,.13)
  d.block(paint,-2.402,1.716,0,.109,1.349,1.869)
  d.block(ivory,.876,1.716,0,.114,1.349,1.845)
  d.block(ivory,-.762,2.399,0,3.456,.123,1.994)
  d.block(walnut,-.741,1.076,.951,3.12,.075,.618)
  d.block(chrome,-.741,1.12,.949,3.126,.021,.622)
  d.block(0x562e1f,-.735,1.681,.046,3.149,1.267,.118)
  d.block(0xe5a758,-.735,1.78,.118,3.061,1.022,.042,210)
  d.block(brass,-.741,1.764,.22,3.1,.055,.279)
  // Raised enamel marquee, framed header and striped awning.
  d.block(paint,-.734,2.744,.767,3.29,.573,.202)
  for(const y of [2.474,3.011])d.block(chrome,-.734,y,.877,3.26,.033,.032,124)
  const n=index%2?11:15
  for(let i=0;i<n;i++){
    const a=-2.393+3.31*i/n,b=-2.393+3.31*(i+1)/n
    const colour=i%2?ivory:index%3===0?trim:paint
    d.quad([a,2.272,1.714],[b,2.272,1.714],[b,2.49,.869],[a,2.49,.869],colour)
    d.quad([a,2.19,1.714],[b,2.19,1.714],[b,2.272,1.714],[a,2.272,1.714],colour)
  }
  for(const x of [-2.36,.878])d.tube([[x,1.816,.95],[x,2.269,1.684]],.022,chrome)
  for(const s of [-1,1])for(let i=0;i<3;i++){
    d.lamp([-.734+s*(1.108+i*.189),2.742,.887],.049)
  }
  // The rear doubles as a signpost for people arriving along the deck.
  d.block(0x152b35,-2.468,1.88,0,.049,.484,1.814)
  d.block(paint,-2.47,1.369,0,.046,.546,1.834)
  d.block(chrome,-2.478,1.11,0,.043,.093,1.819)
  d.block(van.paint,-1.81,1.518,.906,.821,.421,.071)
  d.block(black,-1.811,1.454,.873,.033,.739,.053)
  d.endSilhouette()
}

function fittings(d:Counter,van:Van,index:number){
  for(let i=0;i<4;i++)d.block(steel,2.48,.775+i*.067,0,.021,.021,.818,112)
  for(const s of [-1,1]){
    d.block(black,2.211,1.295,s*.461,.032,.047,.63)
    for(const x of [-1.614,1.64]){
      const p:Point[]=[]
      for(let i=0;i<=10;i++){
        const a=.087+2.967*i/10
        p.push([x+.379*Math.cos(a),.344+.379*Math.sin(a),s*.96])
      }
      d.tube(p,.025,ivory,103)
      for(let i=0;i<5;i++){
        const a=i*turn/5
        d.disc([x+.105*Math.cos(a),.344+.105*Math.sin(a),s*1.006],.016,black,65,5)
      }
    }
    d.tube([[s*2.34,.413,-.803],[s*2.34,.413,.803]],.018,black)
  }
  for(const x of [-2.29,.806])d.block(steel,x,1.756,.978,.051,1.217,.051,104)
  for(let i=0;i<4;i++){
    const x=-1.883+i*.758
    d.tube([[x,2.36,.563],[x,2.167,.563]],.013,black)
    d.drum([x,2.135,.563],.095,.061,van.trim,115,9)
    d.drum([x,2.1,.563],.118,.045,ivory,236,10)
    d.bulb([x,2.092,.567],.91,0xffbb65)
  }
  // Stacked cups, tins and syrup bottles on the rear shelf.
  for(let i=0;i<12;i++){
    const x=-2.139+i*.251,h=.126+.041*((index+i)%3),cap=i%3!==2
    d.drum([x,1.793,.274],.06,h,cap?i%2?van.paint:drink:ivory,79,7)
    d.drum([x,1.793+h,.274],cap?.029:.064,.04,cap?steel:van.trim,75,7)
  }
  for(const x of [-1.974,-.348,.497])d.block(brass,x,1.176,.814,.055,.095,.063)
  d.block(black,.528,1.227,1.01,.228,.194,.153)
  d.block(0xd9f7da,.528,1.251,1.092,.18,.088,.015,236)
  d.block(brass,.528,1.14,1.064,.248,.025,.161)
  d.block(chrome,-.741,1.019,1.21,3.118,.046,.052,137)
}

function menu(d:Counter,index:number){
  const enamel=0xf5e8ce,rust=0x9c4829,crust=0xdb892b,butter=0xffdb70
  const y=1.161
  d.block(steel,-.686,1.146,1.064,1.846,.03,.341,111)
  for(let i=0;i<4;i++){
    const x=-1.34+i*.428,z=1.026
    if(index===1||index===7){
      d.drum([x,y,z],.092,.215,index===1?0xc67b3f:0xdb8e22,83,10)
      d.drum([x,y+.212,z],.097,.019,enamel,74,10)
      d.tube([[x,y+.224,z],[x+.043,y+.339,z]],.01,0xe36346)
      if(index===7)d.disc([x+.061,y+.221,z+.046],.053,0xffdb56,91,10)
    }else if(index===2||index===5){
      d.drum([x,y,z],.146,.104,index===2?enamel:0xb87737,81,10)
      d.drum([x,y+.082,z],.15,.021,index===2?rust:butter,86,10)
      for(let j=0;j<5;j++){
        const a=j*turn/5,u=x+.086*Math.sin(a),v=z+.086*Math.cos(a)
        if(index===2)d.orb([u,y+.122,v],.041,crust,6)
        else d.drum([u,y+.091,v],.042,.073,butter,58,7)
      }
      if(index===2)d.tube([[x,y+.081,z],[x+.053,y+.311,z]],.007,brass)
    }else if(index===3||index===6){
      d.drum([x,y,z],.127,.051,rust,62,10)
      if(index===6){
        d.drum([x,y+.042,z],.131,.027,crust,62,12)
        d.drum([x,y+.065,z],.106,.012,butter,74,12)
      }else{
        d.orb([x,y+.047,z],.115,crust,8)
        d.block(butter,x,y+.063,z+.094,.173,.023,.101)
        for(const k of [-1,0,1])d.tube([[x+.105*k,y+.07,z+.085],[x+.073*k,y+.134,z+.045],
          [x+.053*k,y+.15,z-.029]],.008,butter)
      }
    }else if(index===4){
      d.drum([x,y,z],.093,.147,enamel,76,10)
      d.orb([x,y+.166,z],.094,[0xefaba9,0x97c486,0xffbd48,0xf4e4c2][i])
      d.orb([x+.023,y+.248,z],.027,0xcc3726,6)
    }else{
      d.block(crust,x,y+.121,z,.202,.24,.049)
      if(index===0){
        for(let r=0;r<4;r++)for(let k=0;k<3;k++)
          d.orb([x+(k-1)*.062,y+.036+.057*r,z+.024],.032,butter,5)
      }else for(let k=0;k<4;k++){
        d.block(butter,x+(k-1.5)*.054,y+.126,z+.026,.013,.212,.015)
        d.block(butter,x,y+.033+k*.061,z+.026,.184,.013,.015)
      }
      d.block(enamel,x,y+.048,z+.031,.212,.09,.029)
    }
  }
}

export function foodVan(van:Van,index:number){
  const parts=new Counter()
  coach(parts,van,index)
  fittings(parts,van,index)
  menu(parts,index)
  return parts
}
