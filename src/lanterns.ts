import * as T from 'three'
import { make } from './model'
import { tower } from './world'

// Original stars and garlands projected onto actual surfaces. Every panel shares
// world time for a continuous pattern along the Cultural Centre's sloping roof.
export function lanterns(scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  const timer = { value: 0 }
  const curtain = new T.ShaderMaterial({
    uniforms: { time: timer },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
    varying vec2 p;
    uniform float time;
    #define PI 3.14159265359
    float hash(vec2 st){return fract(sin(dot(st,vec2(47.63,5.6)))*1211.32);}
    float falloff(float a){return 1./(1.+a*a);}
    float star(vec2 q,float h){
      float a=atan(q.y,q.x);
      float r=length(q)*h;
      float spokes=pow(abs(cos(4.*a)),8.);
      float l=pow(abs(cos(2.*a)),13.);
      return falloff((r*14.)/(.26+spokes*.47+l*1.4))*(1.-smoothstep(.18,.56,r));
    }
    vec3 sparkles(vec2 p,float scale){
      vec2 q=scale*p;
      vec2 tile=floor(q);
      float k=hash(tile);
      vec2 f=fract(q)-.5+.54*(vec2(k,hash(tile+37.))-.5);
      float brightness=.5+.5*sin(k*43.+time*1.32);
      return mix(vec3(.43,.72,1.),vec3(1.,.58,.13),k)*smoothstep(.05,.85,k)*(.1+.87*brightness)*star(f,1.5);
    }
    void main(){
      bool tower=p.y<0.;
      vec2 P=vec2(p.x,abs(p.y));
      float t=time*.16;
      float a= .5+.5*sin(P.x*.48+P.y*.25+sin(P.y*.94+t*1.3)+t);
      vec3 col=mix(vec3(.046,.034,.27),vec3(.30,.045,.013),a);
      col+=sparkles(P,.56)+sparkles(P,1.72)*.92+sparkles(P,3.65)*.48;
      vec2 s=P;
      if(tower){
        if(length(P-vec2(0.,16.385))<1.28)discard;
        s.x=abs(s.x)-1.962;
        s.y=mod(s.y,4.32)-2.16;
      }else{
        s.x=mod(s.x+1.5,7.)-3.5;
        s.y-=5.75+1.35*cos(floor((P.x+1.5)/7.)*6.9);
      }
      float angle=atan(s.x,s.y);
      float r=length(s);
      float point=.592+.29*cos(8.*angle);
      vec3 gold=vec3(.88,.52,.12);
      if(tower){
        col+=gold*star(s,.57);
        col+=vec3(.035,.096,.23)*falloff(3.*(abs(P.x)-1.96));
        col+=gold*.47*falloff(33.*(s.x+.28*sin(s.y*1.41)));
      }else{
        float k=cos(P.x*.34+t*.7);
        col+=gold*(.77*star(s,.32)+falloff((r-point)*29.)+.55*falloff((r-point*.71)*36.));
        col+=gold*.55*falloff((r-1.29)*25.)*(.76+.22*sin(angle*32.+t));
        col+=gold*.52*falloff(s.x*50.)*step(1.29,s.y);
        col+=gold*.53*falloff(12.*(P.y-2.31-k*.86));
        col+=vec3(.52,.61,.88)*.44*falloff(19.*(P.y-2.02-k*.93));
        vec2 bulb=vec2(fract(P.x*1.4)-.5,P.y-2.31-.86*k);
        col+=gold*falloff(length(bulb)*9.);
      }
      gl_FragColor=vec4(col,.79);
    }`,
  })
  function add(pos: number[], uv: number[], idx: number[]) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    const m = make(root, g, curtain)
    m.renderOrder = 1
    return m
  }
  const points: number[] = [],
    coords: number[] = [],
    idx: number[] = []
  for (let j = 0; j <= 74; j++) {
    const t = j / 74,
      x = 17 - t * 73,
      h = 12.2 + 14 * Math.pow(Math.abs(t - 0.48) * 2, 2.25)
    points.push(x, 4.18, 23.165, x, h, 24.775)
    coords.push(x, 0, x, h - 4.18)
    if (j !== 74) idx.push(j * 2, j * 2 + 2, j * 2 + 1, j * 2 + 2, j * 2 + 3, j * 2 + 1)
  }
  add(points, coords, idx)
  for (let i = 0; i < 4; i++) {
    const mesh = add(
      [-2.739, 1.1, 2.968, 2.739, 1.1, 2.968, -2.739, 19.75, 2.968, 2.739, 19.75, 2.968],
      [-2.739, -1.1, 2.739, -1.1, -2.739, -19.75, 2.739, -19.75],
      [0, 1, 2, 2, 1, 3],
    )
    mesh.position.set(tower[0], 0, tower[1])
    mesh.rotation.y = (Math.PI * i) / 2
  }
  return (time: number, enabled: boolean, reduced: boolean) => {
    root.visible = enabled
    timer.value = reduced ? 0 : time
  }
}
