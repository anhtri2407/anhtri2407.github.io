// The banks are the same SVG curves that are printed when animation is disabled.
// Cache them in screen pixels, indexed by distance downstream, not by scroll Y.
type Sample = { x: number; y: number; radius: number };
type Ripple = { x: number; y: number; born: number; size: number };
const step = 3;
const tau = Math.PI * 2;
const fract = (n: number) => n - Math.floor(n);

// A school shares its heading, but each fry turns and flicks its tail separately.
function minnow(pen: CanvasRenderingContext2D, x:number, y:number, angle:number, size:number, phase:number) {
  pen.save();
  pen.translate(x,y);
  pen.rotate(angle);
  pen.scale(size,size);
  const flick = Math.sin(phase)*3;
  pen.globalAlpha = .72;
  pen.fillStyle = '#387263';
  pen.beginPath();
  pen.moveTo(10,0);
  pen.bezierCurveTo(7,-6,-3,-3,-8,flick*.5);
  pen.lineTo(-15,flick-3);
  pen.quadraticCurveTo(-13,flick,-15,flick+3);
  pen.lineTo(-8,flick*.5+1);
  pen.bezierCurveTo(-3,2,8,6,10,0);
  pen.fill();
  pen.strokeStyle = '#f2d788';
  pen.lineWidth = 1;
  pen.beginPath();
  pen.moveTo(-5,0);
  pen.quadraticCurveTo(0,-2,6,-1);
  pen.stroke();
  pen.restore();
}

function sampleBanks(host: HTMLElement, mobile: boolean) {
  const data = host.querySelector<SVGGElement>(mobile ? '.narrow' : '.wide')!.dataset;
  const mid: number[][] = JSON.parse(data.mid!);
  const edge: number[][] = JSON.parse(data.edge!);
  const sx = host.clientWidth / 1200, sy = host.clientHeight / 500;
  const samples: Sample[] = [];
  let previous = { x:mid[0][0]*sx, y:mid[0][1]*sy, radius:(edge[0][0]-mid[0][0])*sx };
  let distance = 0;
  samples.push(previous);
  for (let k=0;k<mid.length-1;k+=3) {
    for (let i=1;i<=160;i++) {
      const t=i/160, u=1-t;
      const cubic = (v:number[][], axis:number) => u**3*v[k][axis]+3*u*u*t*v[k+1][axis]
        +3*u*t*t*v[k+2][axis]+t**3*v[k+3][axis];
      const x=cubic(mid,0)*sx, y=cubic(mid,1)*sy, radius=cubic(edge,0)*sx-x;
      const segment=Math.hypot(x-previous.x,y-previous.y);
      while (samples.length*step <= distance+segment) {
        const f=(samples.length*step-distance)/segment;
        samples.push({
          x:previous.x+(x-previous.x)*f, y:previous.y+(y-previous.y)*f,
          radius:previous.radius+(radius-previous.radius)*f,
        });
      }
      previous={x,y,radius};
      distance+=segment;
    }
  }
  samples.push(previous);
  return samples;
}

function reach(host: HTMLElement) {
  const canvas = host.querySelector('canvas')!;
  const pen = canvas.getContext('2d')!;
  let samples: Sample[] = [];
  let mirror = 1, scale = 1, start = 0, width = 0, height = 0;
  let ripples: Ripple[] = [];
  const surface = {
    host, visible: false,
    setVisible(visible:boolean) {
      surface.visible = visible;
      // Keep distance samples across seams, not a full bitmap for every scene.
      if (!visible) canvas.width = canvas.height = 0;
    },
    measure(offset: number, mobile: boolean) {
      samples = sampleBanks(host, mobile);
      mirror = host.classList.contains('reverse') && !mobile ? -1 : 1;
      start = offset;
      width = host.clientWidth;
      height = host.clientHeight;
      scale = Math.min(1.5, devicePixelRatio, 4096 / Math.max(width, height));
      ripples = [];
      return offset + (samples.length - 1) * step;
    },
    touch(e: PointerEvent, now: number) {
      const box = host.getBoundingClientRect();
      const y = e.clientY - box.top;
      if (y < 0 || y > box.height || !samples.length) return false;
      const x = mirror === 1 ? e.clientX - box.left : box.right - e.clientX;
      let lo = 0, hi = samples.length - 1;
      while (hi - lo > 1) {
        const mid = (hi + lo) >> 1;
        if (samples[mid].y > y) hi = mid;
        else lo = mid;
      }
      const p = samples[lo];
      if (Math.abs(x - p.x) > p.radius) return false;
      ripples.push({ x, y, born: now, size: e.type === 'pointerdown' ? 78 : 43 });
      if (ripples.length > 9) ripples.shift();
      return true;
    },
    draw(time: number, travel: number, blossom: number, bank: number) {
      if (!samples.length) return;
      if (canvas.width !== Math.ceil(width*scale) || canvas.height !== Math.ceil(height*scale)) {
        canvas.width = Math.ceil(width*scale);
        canvas.height = Math.ceil(height*scale);
        pen.lineCap = 'round';
      }
      pen.setTransform(scale,0,0,scale,0,0);
      const end = start + (samples.length - 1) * step;
      pen.clearRect(0, 0, width, canvas.height / scale);
      ripples = ripples.filter(r => time - r.born < 1.65);
      // Each filament wanders in its own lane. The centre outruns the shallows.
      function position(s: number, lane: number) {
        const n = Math.max(0, Math.min(samples.length - 1, (s - start) / step));
        const a = samples[Math.floor(n)], b = samples[Math.ceil(n)];
        const bend = .043 * Math.sin(s * .031 - travel * .021 + lane * 8)
          + .019 * Math.sin(s * .072 - travel * .067 + lane * 4);
        const y = a.y + (b.y - a.y) * fract(n);
        let x = a.x + (b.x - a.x) * fract(n) + mirror * a.radius * (lane + bend);
        for (const r of ripples) {
          const front = Math.hypot(x-r.x, (y-r.y)*2) - (time-r.born)*r.size;
          if (Math.abs(front) < 20) x += 4 * Math.sin(front * .19) * (1 - Math.abs(front)/20);
        }
        return {x,y};
      }
      const lanes = width < 760 ? 12 : 20;
      // Swim against the current, leaving enough space between shoals for the prints.
      for (let i=0;i<4;i++) {
        const interval = width<760 ? 860 : 1060;
        const phase = interval*.54 - time*28 + 19*i + 9*Math.sin(time+i);
        for (let s=phase+Math.ceil((start-phase)/interval)*interval; s<end; s+=interval) {
          const lane = .34*Math.cos(i*2.3)+.13*Math.sin(time*1.28+i);
          const p = position(s,lane);
          const a = position(s-7,lane), b = position(s+7,lane);
          let escape=0;
          for (const r of ripples) {
            const distance=Math.hypot(p.x-r.x,p.y-r.y);
            const age=(time-r.born)/1.65;
            if (distance<100) escape+=(p.x<r.x?-1:1)*(1-distance/100)*Math.sin(Math.PI*Math.sqrt(age));
          }
          escape=Math.max(-1,Math.min(1,escape));
          minnow(pen,p.x+escape*24,p.y-Math.abs(escape)*13,
            Math.atan2(a.y-b.y,a.x-b.x)+escape*.6,(width<760?.66:1)*(1-i*.095),time*9+i*3);
        }
      }
      for (let i = 0; i < lanes; i++) {
        const lane = (i+.5)/lanes*1.83-.915;
        const speed = .95 - lane*lane*.47 + .1*Math.sin(i*4);
        const period = 185 + 112*fract(i*.618);
        const phase = travel*speed + i*91;
        const first = Math.floor((start - phase)/period);
        for (let j = first; j*period + phase < end; j++) {
          const from = j*period + phase;
          const size = period * (.24+.44*fract(i*.48+j*.723));
          if (from + size < start) continue;
          pen.beginPath();
          for (let d = Math.max(0,start-from); d < size+6; d+=6) {
            const p = position(Math.min(end,from+d),lane);
            pen.lineTo(p.x,p.y);
            if (from+d >= end) break;
          }
          pen.strokeStyle = i%3 === 0 ? '#398479' : '#fffdf0';
          pen.lineWidth = i%4===1 ? 3.4 : 1.35;
          pen.globalAlpha = i%3===0 ? .31 : .75;
          pen.stroke();
          if (from < start) continue;
          const p = position(from,lane);
          pen.beginPath();
          pen.ellipse(p.x,p.y,4+3*Math.sin(time*2+j+i),1,0,0,tau);
          pen.fillStyle = i%5===0 ? '#cda254' : '#fffdf4';
          pen.fill();
        }
      }
      // One shared downstream coordinate keeps petals crossing chapter boundaries.
      for (let i=0;i<3;i++) {
        const main = i===0;
        const phase = main ? blossom : travel*(.58+.115*i)+i*316;
        const period = main ? Infinity : 1250+i*97;
        const first = main ? blossom : phase+Math.ceil((start-phase)/period)*period;
        if (first < start || (main && !blossom)) continue;
        for (let s=first;s<end;s+=period) {
          const moored=main ? Math.max(0,1-(bank-s)/135) : 0;
          const lane=main ? .18*Math.sin(s*.008)+moored*.79 : (i-1)*.49+.12*Math.sin(s*.009);
          const {x,y} = position(s,lane);
          pen.save();
          pen.globalAlpha = .87;
          pen.translate(x,y);
          pen.rotate(Math.sin(time*.78+i)*.65*(1-moored)+s*.005);
          pen.scale(mirror*(width<760?.73:1),width<760?.73:1);
          if (main) pen.scale(1.42,1.42);
          pen.fillStyle = main ? '#c85a56' : i===1 ? '#d39e41' : '#d97455';
          pen.beginPath();
          pen.moveTo(-9,1);
          pen.bezierCurveTo(-2,-9,7,-4,10,2);
          pen.quadraticCurveTo(-4,8,-9,1);
          pen.fill();
          pen.strokeStyle='#ffe1a4';
          pen.lineWidth=1;
          pen.beginPath();
          pen.moveTo(-7,1);
          pen.quadraticCurveTo(-1,-2,7,1);
          pen.stroke();
          pen.restore();
        }
      }
      for (const r of ripples) {
        for (let i=0;i<3;i++) {
          const age = (time-r.born-i*.16)/1.32;
          if (age<=0 || age>1) continue;
          const radius = r.size*age;
          pen.strokeStyle = i===1 ? '#fff8d0' : '#367d71';
          pen.lineWidth = 1.6-age;
          pen.globalAlpha = (1-age)**1.5;
          pen.beginPath();
          pen.ellipse(r.x,r.y+age*9,radius,radius*.36,0,0,tau);
          pen.stroke();
        }
      }
      pen.globalAlpha = 1;
    },
  };
  return surface;
}

export function animateRiver() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px)');
  const reaches = Array.from(document.querySelectorAll<HTMLElement>('[data-river]'),reach);
  let last = 0, time = 0, travel = 0, surge = 0, lastTouch = 0, frame = 0;
  let scroll = scrollY, dirty = true;
  let bank = 0, blossom = 0, fieldBottom = 0;
  const lotus = document.querySelector<HTMLElement>('.lotus')!;
  const fall = document.createElement('span');
  fall.setAttribute('aria-hidden','true');
  fall.style.cssText='position:absolute;width:19px;height:10px;border-radius:95% 0 95% 0;background:linear-gradient(145deg,#b43b39,#fa9380 56%,#ffe6af);pointer-events:none;left:50%;top:45%;opacity:0';
  lotus.append(fall);
  let falling = false;
  function release() {
    if (falling || blossom || reduced.matches) return;
    falling=true;
    const source = reaches[0].host.getBoundingClientRect();
    const origin = lotus.getBoundingClientRect();
    const dx=source.left+source.width*.26-origin.left-origin.width*.5;
    const dy=source.top+source.height*.06-origin.top-origin.height*.45;
    const drift=fall.animate([
      {opacity:0,transform:'translate(0,0)'},
      {opacity:1,transform:`translate(${dx*.28}px,${dy*.32}px) rotate(60deg)`},
      {opacity:1,transform:`translate(${dx}px,${dy}px) rotate(-26deg)`},
    ],{duration:2100,easing:'ease-in-out'});
    drift.onfinish=()=>{ falling=false; blossom=1; };
    drift.oncancel=()=>{ falling=false; };
  }
  lotus.addEventListener('click',release);
  reduced.addEventListener('change',()=>fall.getAnimations().forEach(a=>a.cancel()));
  function tick(now: number) {
    frame = 0;
    if (dirty) {
      let distance=0;
      for (const item of reaches) {
        const next=item.measure(distance,mobile.matches);
        if (item.host.hasAttribute('data-field')) {
          fieldBottom=scrollY+item.host.getBoundingClientRect().bottom;
          const stop=distance+(next-distance)*(mobile.matches?.74:.59);
          if (bank) blossom=blossom/bank*stop;
          bank=stop;
        }
        distance=next;
      }
      dirty=false;
    }
    const dt = Math.min(.05,(now-last)/1000);
    last=now;
    time+=dt;
    surge = Math.min(72,surge + Math.abs(scrollY-scroll)*.17)*Math.exp(-dt*2.8);
    scroll=scrollY;
    travel+=(34+surge)*dt;
    if (!blossom && !falling && scrollY>24) release();
    if (blossom) {
      const progress=Math.min(1,scrollY/Math.max(1,fieldBottom-innerHeight));
      const drift=Math.max(0,progress*bank-blossom);
      blossom=Math.min(bank,blossom+(46+drift*1.5)*dt);
    }
    for (const r of reaches) if (r.visible) r.draw(time,travel,blossom,bank);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    const active = !reduced.matches && !document.hidden && !document.querySelector('dialog[open]')
      && reaches.some(r=>r.visible);
    if (!active) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!frame) {
      scroll=scrollY;
      last=performance.now();
      frame=requestAnimationFrame(tick);
    }
  }
  const visibility = new IntersectionObserver(entries=>{
    for (const e of entries) {
      const r = reaches.find(r=>r.host===e.target);
      if (r) r.setVisible(e.isIntersecting);
    }
    sync();
  });
  const scenes = new IntersectionObserver(entries=>{
    for (const e of entries) e.target.toggleAttribute('data-sleep',!e.isIntersecting);
  },{rootMargin:'100px 0px'});
  document.querySelectorAll('.hero,.threshold,.chapter').forEach(el=>scenes.observe(el));
  const resize = new ResizeObserver(()=>{dirty=true;});
  for (const r of reaches) {
    visibility.observe(r.host);
    resize.observe(r.host);
  }
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  for (const dialog of document.querySelectorAll('dialog')) {
    new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
  }
  function ripple(e: PointerEvent) {
    if (e.target instanceof Element && e.target.closest('#quy-dien .enlarge')) return;
    if (!frame || (e.type==='pointermove' && (e.pointerType!=='mouse' || time-lastTouch<.14))) return;
    if (reaches.some(r=>r.visible && r.touch(e,time))) {
      lastTouch=time;
      if (e.type==='pointerdown') document.dispatchEvent(new Event('river-touch'));
    }
  }
  document.addEventListener('pointermove',ripple,{passive:true});
  document.addEventListener('pointerdown',ripple,{passive:true});
}
