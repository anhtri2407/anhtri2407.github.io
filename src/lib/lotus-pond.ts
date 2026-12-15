import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const tau = Math.PI * 2;
const gold = 0xe6ac48, tile = 0xba4428, wood = 0x74301d, jade = 0x237765;
const point = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

// Build the timber frame and tile courses in local units, then batch by pigment.
function pavilion() {
  const house = new T.Group();
  const parts = new Map<number, T.BufferGeometry[]>();
  const add = (color: number, geo: T.BufferGeometry) => {
    if (!parts.has(color)) parts.set(color, []);
    parts.get(color)!.push(geo);
  };
  function beam(color: number, a: T.Vector3, b: T.Vector3, radius: number) {
    const dir = b.clone().sub(a);
    const mid = a.clone().lerp(b, .5);
    const geo = new T.CylinderGeometry(radius, radius, dir.length(), 8);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(point(0,1,0), dir.normalize()));
    add(color, geo.translate(mid.x, mid.y, mid.z));
  }
  function floor(y: number, half: number, height: number, color: number) {
    add(color, new T.BoxGeometry(half * 2, height, half * 2).translate(0,y,0));
  }
  add(0xbfa97a, new T.CylinderGeometry(.105,.13,.85,16).translate(0,.415,0));
  for (const y of [.04,.12,.49,.67]) add(gold, new T.CylinderGeometry(.14,.15,.04,16).translate(0,y,0));
  floor(.77,.58,.08,wood);
  floor(.825,.65,.055,gold);
  floor(.87,.64,.05,tile);
  floor(1.085,.39,.42,0x174c45);
  floor(1.285,.59,.07,wood);
  floor(1.34,.66,.038,gold);
  for (let side = 0; side < 4; side++) {
    const at = (x:number, y:number, z:number) => point(x,y,z).applyAxisAngle(point(0,1,0), side*tau/4);
    for (const s of [-1,1]) {
      beam(wood, at(0,.37,.065), at(.4*s,.77,.45),.034);
      beam(gold, at(0,.51,.12), at(.26*s,.77,.46),.016);
      beam(tile, at(.48*s,.89,.48), at(.48*s,1.35,.48),.043);
    }
    for (let i=-6;i<=6;i++) {
      beam(gold,at(i*.061,.96,.397),at(i*.061,1.25,.397),.009);
      beam(wood,at(i*.1,.89,.608),at(i*.1,1.015,.608),.013);
      add(gold,new T.SphereGeometry(.021,8,5).translate(...at(i*.1,1.022,.608).toArray()));
    }
    beam(tile,at(-.64,1,.608),at(.64,1,.608),.021);
    const roof = (u:number,v:number) => {
      const edge = .13 + .81*v;
      return at(u*edge,1.435+.48*(1-v)**2+.22*u**6*v**3,edge);
    };
    const surface = new T.PlaneGeometry(1,1,28,12);
    const p = surface.attributes.position;
    for(let i=0;i<p.count;i++) {
      const v = roof(p.getX(i)*2,.5-p.getY(i));
      p.setXYZ(i,v.x,v.y,v.z);
    }
    surface.computeVertexNormals();
    add(tile,surface);
    for(let i=-12;i<=12;i++) {
      const curve = new T.CatmullRomCurve3(Array.from({length:9},(_,j)=>roof(i/12,j/8)));
      add(i%12===0 ? gold : 0xe57842,new T.TubeGeometry(curve,12,i%12===0?.022:.009,5));
    }
    const edge = new T.CatmullRomCurve3(Array.from({length:25},(_,i)=>roof(i/12-1,1)));
    add(gold,new T.TubeGeometry(edge,30,.028,8));
    const tip = new T.CatmullRomCurve3([roof(1,.9),roof(1,1),at(1,1.73,1),at(.995,1.81,.995)]);
    add(gold,new T.TubeGeometry(tip,10,.022,7));
    beam(gold,at(.87,1.52,.87),at(.87,1.39,.87),.007);
    add(gold,new T.CylinderGeometry(.016,.045,.069,10).translate(...at(.87,1.375,.87).toArray()));
  }
  add(jade,new T.CylinderGeometry(.07,.21,.1,8).translate(0,1.96,0));
  add(gold,new T.LatheGeometry([[0,0],[.048,.04],[.097,.1],[.055,.155],[0,.245]].map(([x,y])=>new T.Vector2(x,y)),16).translate(0,1.98,0));
  for(const [color, pieces] of parts) {
    const mesh = new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({
      color, side:T.DoubleSide, roughness:.68, metalness:color===gold?.29:0,
    }));
    house.add(mesh);
  }
  return house;
}

function petal() {
  const geo = new T.PlaneGeometry(1,1,8,10);
  const p = geo.attributes.position;
  for(let i=0;i<p.count;i++) {
    const u = p.getX(i)*2, v = p.getY(i)+.5;
    const width = Math.sin(v*Math.PI)**.72;
    p.setXYZ(i,u*.35*width,v,.18*Math.sin(v*Math.PI)-.1*u*u*width+.24*v*v);
  }
  geo.computeVertexNormals();
  return geo;
}

function flower() {
  const plant = new T.Group();
  const petals: T.Mesh[] = [];
  const leaf = new T.Mesh(new T.CylinderGeometry(1.1,1.04,.065,48,1,false,.4,tau-.4),new T.MeshStandardMaterial({color:jade}));
  leaf.scale.z=.77;
  plant.add(leaf);
  const stem = new T.Mesh(new T.CylinderGeometry(.024,.032,.55),leaf.material);
  stem.position.y=.28;
  plant.add(stem);
  const geometry = petal();
  const colors = [0xd34553,0xff8180,0xffb1a1].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide}));
  for(let i=0;i<21;i++) {
    const layer = Math.floor(i/7);
    const m = new T.Mesh(geometry,colors[layer]);
    m.rotation.order='YXZ';
    m.rotation.y = i*tau/7+layer*.43;
    m.position.set(0,.47,0);
    m.scale.setScalar(1-layer*.12);
    plant.add(m);
    petals.push(m);
  }
  const heart = new T.Mesh(new T.SphereGeometry(.21),new T.MeshStandardMaterial({color:gold}));
  heart.position.y=.92;
  plant.add(heart);
  return {plant, petals};
}

function addPlinth(root: T.Group, y: number) {
  const bronze = new T.MeshStandardMaterial({color:gold,metalness:.34,roughness:.48});
  const enamel = new T.MeshStandardMaterial({color:jade});
  for(const [offset,r,h,material] of [[-.028,.82,.052,bronze],[-.11,.74,.13,enamel],[-.19,.70,.045,bronze]] as const) {
    const part = new T.Mesh(new T.CylinderGeometry(r,r,h,64),material);
    part.position.y=y+offset;
    root.add(part);
  }
  const petals = new T.InstancedMesh(petal(),new T.MeshStandardMaterial({color:0x77b390,side:T.DoubleSide}),24);
  const pivot = new T.Object3D();
  for(let i=0;i<24;i++) {
    const a=i*tau/24;
    pivot.position.set(.738*Math.sin(a),y-.174,.738*Math.cos(a));
    pivot.rotation.set(.32,a,0,'YXZ');
    pivot.scale.set(.26,.13,.12);
    pivot.updateMatrix();
    petals.setMatrixAt(i,pivot.matrix);
  }
  root.add(petals);
}

function light(scene:T.Scene) {
  const sun=new T.DirectionalLight(0xffe1b5,2.3);
  sun.position.set(-4,8,4);
  scene.add(sun,new T.HemisphereLight(0xfff7e9,0xc6dcd9,1.88));
}

// A second camera lets the landscape recede independently of the draggable guardian.
export function createPond(guardian: HTMLCanvasElement) {
  const host=document.querySelector<HTMLElement>('[data-pond]')!;
  const button=host.querySelector('button')!;
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.setAttribute('aria-hidden','true');
  host.prepend(canvas);
  const scene=new T.Scene();
  light(scene);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10000);
  const temple=pavilion();
  const {plant,petals}=flower();
  scene.add(temple,plant);
  const bloom=flower();
  scene.add(bloom.plant);
  const pads=new T.Group();
  scene.add(pads);
  const lily = new T.CircleGeometry(1,40,.22,tau-.34);
  const blades = [0x2a775a,0x36886a,0x759c5e].map(color=> new T.MeshStandardMaterial({color,side:T.DoubleSide}));
  const lilies = Array.from({length:22},(_,i)=>{
    const pad = new T.Mesh(lily, blades[i%3]);
    pad.rotation.set(-1.47,i*.13,i*2.3,'YXZ');
    pads.add(pad);
    return pad;
  });
  const mirror = new T.WebGLRenderTarget(640,360);
  const reflected = camera.clone();
  const resolution = new T.Vector2();
  const hills = Array.from({length:16},(_,i)=>{
    const geo=new T.SphereGeometry(1,30,23);
    const p=geo.attributes.position;
    for(let j=0;j<p.count;j++) {
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const k=1+.07*Math.sin(10*x+3*z+i)+.043*Math.cos(18*z+4*y);
      p.setXYZ(j,x*k+.21*y*y*Math.cos(i),y*(1+.075*Math.sin(7*x+2*y+i)),z*k);
    }
    geo.computeVertexNormals();
    const hill=new T.Mesh(geo,new T.MeshStandardMaterial({color:i%4<2?0xc1d4c1:0x80ae99,roughness:1,
      transparent:true,opacity:.52,depthWrite:false}));
    scene.add(hill);
    return hill;
  });
  const water = new T.Mesh(new T.PlaneGeometry(1,1), new T.ShaderMaterial({
    transparent:true, uniforms:{time:{value:0}, resolution:{value:resolution}, reflection:{value:mirror.texture}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st; uniform float time;uniform vec2 resolution;uniform sampler2D reflection;
      void main(){
        vec2 screen=gl_FragCoord.xy/resolution;
        vec2 p=vec2(screen.x*resolution.x/resolution.y,screen.y);
        float t=time*.7;
        float y=screen.y;
        float sway=sin(p.x*17.+t+cos(29.*y))+sin(p.x*27.-t*1.7+2.*sin(33.*y));
        float wobble=sin(y*170.+sway)*.005+cos(y*618.-t+sway)*.003;
        float line=sin(333.*y+sway*1.7+sin(p.x*6.-t)*2.);
        float glint=smoothstep(.89,1.,line)*smoothstep(.49,.96,cos(36.*p.x+t+sin(y*345.)*3.));
        vec3 water=mix(vec3(.09,.39,.37),vec3(.77,.88,.78),smoothstep(.06,.41,y));
        vec4 ref=texture2D(reflection,vec2(screen.x+wobble,1.-y+wobble*.52));
        water=mix(water,ref.rgb,.51*ref.a);
        water+=glint*vec3(.66,.49,.28)+.013*line+.017*sway;
        float alpha=smoothstep(.0,.105,y)*(1.-smoothstep(.34,.44,y));
        gl_FragColor=vec4(water,alpha);
        #include <colorspace_fragment>
      }`,
  }));
  water.rotation.x=-Math.PI/2;
  water.renderOrder=1;
  scene.add(water);
  const pitch=.245;
  const depth=(y:number,h:number)=>(y-.5)*h/Math.sin(pitch);
  let w=0,h=0,px=0,py=0,pan=0,lift=0,open=0,refresh=true;
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  host.parentElement!.addEventListener('pointermove',e=>{
    if(still) return;
    px=e.clientX/window.innerWidth-.5;
    py=e.clientY/window.innerHeight-.5;
  });
  function resize() {
    w=host.clientWidth; h=host.clientHeight;
    const tall=matchMedia('(max-aspect-ratio:1/1)').matches;
    const x=tall?.78:.82;
    camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;
    camera.updateProjectionMatrix();
    mirror.setSize(Math.round(.65*w),Math.round(.65*h));
    refresh=true;
    temple.position.set((x-.5)*w,0,depth(.665,h));
    temple.scale.setScalar(tall?Math.min(.139*w,.088*h):Math.min(.085*w,.102*h));
    plant.position.set(((tall?.69:.48)-.5)*w,1,depth(tall?.831:.805,h));
    plant.scale.setScalar(Math.min(.074*w,.052*h));
    bloom.plant.position.set(-.433*w,1,depth(.898,h));
    bloom.plant.scale.setScalar(Math.min(.053*w,.039*h));
    lilies.forEach((l,i)=>{
      const side = i%2===0 ? 1 : -1;
      const edge = i%11;
      l.position.set(side*(.51-.019*edge)*w,1.6+i*.05,depth(.855+.037*Math.cos(i*8)+.018*Math.sin(i*4.8),h));
      l.scale.setScalar(Math.min(w*.077,h*.06)*(.55+.35*Math.cos(i*5)));
    });
    water.scale.set(2*w,h/Math.sin(pitch),1);
    water.position.z=depth(.92,h);
    hills.forEach((hill,i)=>{
      const k=i%8;
      const x=(k*.047-.065);
      hill.position.set((i<8?x-.5:.5-x)*w,-.106*h,depth(.525+.017*(k%4),h));
      hill.scale.set(w*(.09+.037*Math.cos(i*1.4)),h*(.265-.019*k+.049*Math.sin(i*1.98)),h*.082);
    });
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  resize();
  return {
    canvas,
    setup(guardianScene:T.Scene,root:T.Group,sole:number){
      light(guardianScene);
      addPlinth(root,sole-.007);
    },
    draw(renderer:T.WebGLRenderer,t:number){
      if(!w || !h) return;
      if (!host.hasAttribute('data-depth')) {
        host.dataset.depth='';
        guardian.parentElement!.dataset.depth='';
      }
      pan+=(px-pan)*.06;
      lift+=(py-lift)*.06;
      const angle=pitch+lift*.018;
      camera.position.set(pan*115,Math.sin(angle)*3200,Math.cos(angle)*3200);
      camera.lookAt(0,0,0);
      temple.rotation.y=-.29+pan*.21;
      open+=(Number(button.getAttribute('aria-pressed')==='true')-open)*(still?1:.074);
      petals.forEach((m,i)=>{
        m.rotation.x=.11+.17*(2-Math.floor(i/7))+.81*open;
        bloom.petals[i].rotation.x=.34+.28*(2-Math.floor(i/7));
      });
      plant.rotation.z=Math.sin(t*1.35)*.072;
      bloom.plant.rotation.z=Math.cos(t)*.13;
      pads.position.y=.7*Math.sin(t*1.4);
      water.material.uniforms.time.value=t;
      renderer.getDrawingBufferSize(resolution);
      if (refresh || Math.abs(pan-px)>.01 || Math.abs(lift-py)>.01) {
        reflected.copy(camera);
        reflected.position.y*=-1;
        reflected.lookAt(0,0,0);
        water.visible=false;
        renderer.setRenderTarget(mirror);
        renderer.clear();
        renderer.render(scene,reflected);
        renderer.setRenderTarget(null);
        water.visible=true;
        refresh=false;
      }
      renderer.setViewport(0,0,w,h);
      renderer.render(scene,camera);
      renderer.clearDepth();
      const box=guardian.getBoundingClientRect(), area=host.getBoundingClientRect();
      renderer.setViewport(box.left-area.left,area.bottom-box.bottom,box.width,box.height);
    },
  };
}
