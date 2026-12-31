// Prefabricated sections. The pitch and storey height still come from the
// surveyed shell's existing pane grid. Depth and pier width are in metres.
// The first four sections are curtain walls, the remainder have masonry piers.
export const facadeSections=[
  // panes, clear height / storey, reveal, pier, anodised metal tint
  [3,.74,.19,.32, .74,.85,.93], // silver fins
  [5,.68,.23,.42, .76,.84,.79], // green ribbon
  [4,.82,.12,.24, .95,.77,.64], // bronze
  [6,.71,.29,.60, 1.0,.83,.64], // paired champagne rails
  [2,.59,.28,.82, .90,.84,.76], // stone
  [1,.65,.18,.56, .76,.81,.82], // punched openings
  [3,.62,.31,.96, .91,.72,.59], // terracotta
  [2,.68,.22,.64, .78,.86,.89]  // ceramic
] as const

// Keep all variants on the shared material, including reflected views.
// The index is the packed component ID, never the chunk or draw order.
const fields=(from:number,to:number)=>facadeSections
  .map(row=>'vec'+(to-from)+'('+row.slice(from,to).map(n=>n.toFixed(2)).join(',')+')').join(',\n')

export const blockFacade=`
float rnd(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float band(float phase,float width,float feather){
  float f=max(.0001,feather);
  return clamp((width+f-abs(fract(phase+.5)-.5))/(2.*f),0.,1.)*min(1.,width*2./f);
}
float bar(float q,float w,float f){return 1.-smoothstep(max(0.,w-.55*f),w+f,abs(q));}
const vec4 sections[8]=vec4[8](${fields(0,4)});
const vec3 fittings[8]=vec3[8](${fields(4,7)});

float aperture(vec2 p,vec2 halfSpan,float px){
  vec2 clear=halfSpan-abs(p);
  return smoothstep(-px,px,min(clear.x,clear.y));
}

// The glass sits behind a stone reveal. From the glass, intersect the
// eye ray with the first of four side planes or the back partition.
// Adjacent panes of a bay look into the same room.
vec3 bayRoom(vec2 pane,vec2 ray,vec2 halfRoom,float pitch,float tenant,float plan,float px,bool office){
  float depth=(office?4.2:2.8)+tenant*1.55;
  vec2 hit=(halfRoom-sign(ray)*pane)/max(abs(ray),vec2(.0001));
  float travel=clamp(min(hit.x,hit.y),0.,depth);
  vec2 p=pane+ray*travel;
  float rear=step(depth,travel);
  float horizontal=(1.-rear)*step(hit.y,hit.x);
  float ceiling=horizontal*step(0.,ray.y);
  float tiles=band(p.x/1.2,.008,px/1.2)+band(travel/.6,.012,px/.6);
  float lamps=band(p.x/(pitch*(1.1+plan*.75)),.22,px/pitch)*band((travel+.3)/1.8,.082,px/1.8);
  float wall=.47+.16*p.y/halfRoom.y+.14*rear;
  wall*=1.-.22*band((rear*p.x+(1.-rear)*travel)/1.2,.014,px/1.2);
  float value=mix(wall,.21+.57*ceiling,horizontal);
  value+=ceiling*(1.23*lamps-.12*tiles);
  // Paint a glazed door or timber shelving on the rear wall. These details
  // occupy a different depth to the desks, partitions and roller blinds.
  vec3 room=vec3(value);
  if(rear>.5){
    vec2 at=p+vec2((plan-.5)*halfRoom.x,halfRoom.y);
    float cabinet=aperture(at-vec2(0.,1.14),vec2(.98,1.14),px);
    float shelf=band(at.y/.37,.059,px/.37);
    float rail=bar(at.x,.044,px);
    vec3 oak=vec3(.46,.34,.23)*(.54+.72*shelf+.21*rail);
    room=mix(room,plan<.36?oak:vec3(.31+.24*rail),cabinet*.81);
  }
  // Furniture occupies a nearer plane. Reject it when the ray hits an
  // end wall first, so desks cannot leak outside a suite at glancing angles.
  float front=1.08+tenant*.92;
  if(travel>front&&px<.22){
    vec2 desk=pane+ray*front;
    desk.y+=halfRoom.y;
    float spacing=1.66+.86*plan;
    float place=desk.x/spacing+tenant;
    float x=(fract(place)-.5)*spacing;
    float seat=fract(floor(place)*.619+plan*13.13);
    float detail=1.-smoothstep(.09,.22,px);
    float counter=bar(desk.y-.79,.048,px)*bar(x,.82,px);
    float chair=bar(desk.y-.57,.45,px)*bar(x+.36,.255,px);
    float stand=bar(desk.y-.96,.15,px)*bar(x-.17,.052,px);
    float monitor=aperture(vec2(x-.17,desk.y-1.21),vec2(.32,.19),px);
    float outline=max(chair,counter);
    if(office&&plan>.37&&seat>.25)outline=max(outline,max(stand,monitor));
    if(!office||plan<.19)outline=max(chair,bar(desk.y-.31,.32,px)*bar(x,.75,px));
    if(seat<.19){
      // A corner reading lamp, including the taper of the shade.
      float shade=bar(x,max(.1,.31-.36*(desk.y-1.38)),px)*bar(desk.y-1.52,.15,px);
      room+=vec3(.71,.54,.35)*shade*detail;
      outline=bar(x,.032,px)*bar(desk.y-.71,.72,px);
    }
    room=mix(room,vec3(.095,.104,.129),outline*detail);
    if(office&&plan>.37&&seat>.64)room+=vec3(.10,.23,.32)*monitor*detail;
  }
  return room;
}

vec3 sectionWall(float buildingID,bool office,vec2 grid,vec2 cell,vec2 ray,vec3 R,vec3 steelGlass,
                 float grazing,float px,float grain,float suite,float n,
                 inout vec3 base,inout float windowMask){
  int style=int(buildingID)%4+(office?0:4);
  vec4 kit=sections[style];
  vec3 alloy=fittings[style];
  vec2 address=vec2(grid.x/kit.x,grid.y);
  vec2 room=cell*vec2(kit.x,1.);
  vec2 p=(fract(address)-.5)*room;
  vec2 opening=.5*vec2(room.x-kit.w,room.y*kit.y);
  vec2 rim=opening-abs(p);
  float edge=min(rim.x,rim.y);
  float face=aperture(p,opening,px);
  vec2 recess=p+ray*kit.z;
  float clear=aperture(recess,opening,px);
  vec2 lot=floor(address)+vec2(mod(buildingID,173.),mod(buildingID,59.));
  float tenant=rnd(lot),shade=rnd(lot+27.3);
  float lit=smoothstep(.42,.61,.62*tenant+.38*suite+(office?.035:-.105));
  float off=1.-sun;
  // Ashlar courses, beds, dressed edges and a return under every sill.
  float stone=band(grid.y*5.,.009,px*5./room.y);
  stone+=band(grid.x*.83+.5*mod(floor(grid.y*5.),2.),.006,px*.83/cell.x);
  vec3 masonry=(base*1.12+vec3(.068,.067,.066)*off)*mix(vec3(1.),alloy,.43);
  masonry*=.95+.10*grain-.24*stone;
  base=masonry;
  vec3 metal=alloy*(.38+.38*sun+.10*grazing);
  vec3 panel=office?mix(masonry,steelGlass,.38):masonry;
  float sill=bar(p.y+opening.y+.105,.083,px);
  float course=band(grid.y,.022,px/room.y);
  panel*=1.-.33*course-.31*bar(p.y+opening.y+.23,.056,px);
  panel+=metal*(.48*sill+.49*bar(edge+.047,.034,px));
  // Paired pilaster highlights flank deeper central recesses. Every few
  // storeys a broader horizontal cornice hides the mechanical services.
  float pier=room.x*.5-abs(p.x);
  float cap=band(grid.y*.25,.014,px/(4.*room.y));
  float blade=bar(pier-kit.w*.29,.046,px);
  panel*=1.-.34*bar(pier,.077,px);
  panel+=metal*(.53*blade+.38*cap);
  panel+=off*alloy*(.22*blade+.16*cap)*step(.43,shade);
  vec3 lining=masonry*(.44+.59*step(rim.x,rim.y)+.84*step(p.y,0.)*step(rim.y,rim.x));
  float trim=bar(edge,.043,px);
  lining+=metal*(.38*trim);
  windowMask=face*clear;
  if(windowMask<=.001)return mix(panel,lining,face);

  float plan=rnd(lot+vec2(.8,61.45));
  vec3 interior=bayRoom(recess,ray,room*.5,cell.x,tenant,plan,px,office);
  // Slatted blinds and curtains are attached to the *inside* of the
  // aperture, while mullions remain fixed to the glazing.
  float blind=shade>.54?smoothstep(-px,px,recess.y-opening.y*(1.18-1.52*shade)):0.;
  float slat=band(recess.y/.086,.083,px/.086);
  interior=mix(interior,vec3(.79,.76,.69)*(.94-.26*slat),blind*.85);
  vec3 lamp=mix(vec3(1.,.65,.35),vec3(.69,.85,1.),smoothstep(.23,.85,plan));
  lamp=mix(lamp,vec3(1.,.93,.79),.28*suite);
  interior*=mix(vec3(.12,.16,.21),lamp*(.59+.41*tenant),lit)*mix(1.,.25,sun);
  // A broken skyline in the lower glass and a sky gradient above it.
  // R is from the active camera, including the harbour reflection camera.
  float bearing=R.x*17.+R.z*11.;
  // Crossfade *coverage*, not the two roof heights. This keeps parapets
  // square without a hard one-pixel jump at each reflected street corner.
  float corner=floor(bearing+.5);
  float width=.135+.16*smoothstep(.05,.28,px);
  float crossing=smoothstep(-width,width,bearing-corner);
  vec2 buildings=vec2(rnd(vec2(corner-1.,12.)),rnd(vec2(corner,12.)));
  float horizon=mix(buildings.x,buildings.y,crossing);
  vec2 above=smoothstep(-.036,.026,R.y-.22*buildings+.05);
  float sky=mix(above.x,above.y,crossing);
  vec3 reflection=steelGlass*(.64+.46*sky+.11*n);
  reflection+=vec3(.064,.10,.142)*(.38+.62*sky)*off;
  reflection+=alloy*off*.12*band(bearing*1.4,.092,width)*horizon*(1.-sky);
  vec3 glass=reflection+interior*(.90-.64*grazing);
  // Slim cap, vertical pressure plates, head transom and gasket shadows.
  float post=band((recess.x/room.x+.5)*kit.x,.026,px/cell.x);
  float transom=bar(recess.y-opening.y+.42,.041,px);
  float framing=max(post,transom);
  float seal=bar(min(opening.x-abs(recess.x),opening.y-abs(recess.y)),.062,px);
  glass*=1.-.62*max(seal,framing);
  glass+=metal*(.41*framing+.19*seal);
  return mix(panel,mix(lining,glass,clear),face);
}

// Streamed geometry and the lower-resolution shell share this address.
// Neither a tile change nor the mirror camera may reroll a light or blind.
vec3 officeFacade(float buildingID,float baseHeight,vec3 N,vec3 V,vec3 R,
                  float footprint,float grain,vec3 glazing,vec3 masonry){
  float id=mod(buildingID-1.,1024.);
  float shift=rnd(vec2(id,.5));
  vec2 cell=vec2(1.44+.41*rnd(vec2(id,16.8)),3.76+shift*.6);
  vec2 axis=abs(N.x)>abs(N.z)?vec2(0.,1.):vec2(1.,0.);
  vec2 grid=vec2(dot(axis,P.xz),P.y-baseHeight)/cell+vec2(shift*3.7,0.);
  vec3 tangent=N-V/max(.075,dot(N,V));
  vec2 ray=vec2(dot(tangent.xz,axis),tangent.y);
  float suite=rnd(vec2(id,floor(floor(grid.y)*.99)));
  float paneNoise=rnd(floor(grid)+vec2(id,7.1));
  float grazing=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float mask=0.;
  return sectionWall(buildingID,true,grid,cell,ray,R,glazing,grazing,
    max(.006,.32*footprint),grain,suite,paneNoise,masonry,mask);
}
`
