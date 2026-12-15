// Fly the single painted dragonfly from the pond to each caption. Positions are
// document coordinates, so fast scrolling never leaves a fixed overlay on text.
export function guideFlight(guide: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector<HTMLElement>('.hero')!;
  const perches = Array.from(document.querySelectorAll('[data-perch], [data-crown]'));
  const guardian = hero.querySelector<HTMLElement>('.hero-nghe')!;
  const koi = document.querySelector<SVGGElement>('.koi')!;
  const ear = document.querySelector<SVGGElement>('[data-folio="sao"] [data-gesture]')!;
  let frame = 0, nearEar = false;
  function draw() {
    frame = 0;
    if (reduced.matches || document.querySelector('dialog[open]')) return;
    const base = guardian.getBoundingClientRect();
    const besideVerse = innerWidth>innerHeight && innerWidth<innerHeight*1.65;
    const stops = [{
      x:base.left+base.width*(besideVerse ? .68 : .87),
      y:base.top+base.height*(besideVerse ? .035 : .09),
      scroll:0, scene:'pond',
    }];
    for (const perch of perches) {
      const anchor = perch.getBoundingClientRect();
      const x=anchor.x+anchor.width/2, y=anchor.y-(perch.hasAttribute('data-crown') ? 5 : 0);
      const figure = perch.closest('figure')!;
      const art = figure.getBoundingClientRect();
      const center=scrollY+art.top+art.height*.5-innerHeight*.5;
      stops.push({x,y,scene:figure.dataset.folio!,scroll:Math.max(1,Math.min(center,document.documentElement.scrollHeight-innerHeight))});
    }
    let i=1;
    while (i<stops.length-1 && scrollY>stops[i].scroll) i++;
    const from=stops[i-1], to=stops[i];
    const t=Math.min(1,Math.max(0,(scrollY-from.scroll)/Math.max(1,to.scroll-from.scroll)));
    const f=t*t*(3-2*t);
    const arc=Math.sin(f*Math.PI);
    let x=from.x+(to.x-from.x)*f+arc*innerWidth*(i%2?.08:-.09);
    let y=from.y+(to.y-from.y)*f-arc*42;
    // Pass just over the fish and the buffalo before settling at the caption.
    const atFish=to.scene==='sen', atBuffalo=to.scene==='sao';
    if (atFish || atBuffalo) {
      const target = atFish ? koi : ear;
      const box = target.getBoundingClientRect();
      const approach=Math.sin(Math.PI*Math.max(0,(t-.2)/.8))**2;
      x+=(box.left+box.width*(atFish?.22:.55)-x)*approach;
      y+=(box.top-(atFish?8:24)-y)*approach;
    }
    const fish = koi.getBoundingClientRect();
    const eyeDistance=Math.hypot(x-fish.left-fish.width*.22,y-fish.top);
    koi.classList.toggle('watching',atFish && eyeDistance<fish.width*.38);
    const buffalo=ear.getBoundingClientRect();
    const distance=Math.hypot(x-buffalo.left-buffalo.width*.55,y-buffalo.top);
    if (atBuffalo && distance<56 && !nearEar) {
      nearEar=true;
      ear.closest('figure')!.dispatchEvent(new Event('guide-arrival'));
    } else if (distance>110) nearEar=false;
    const scale=i===1 ? 1-.35*f : .65;
    const direction=to.x<from.x ? -1 : 1;
    const transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${scale*direction},${scale}) rotate(${arc*20}deg)`;
    guide.style.transform=transform;
  }
  function update() {
    if (!frame && !reduced.matches) frame=requestAnimationFrame(draw);
  }
  function setup() {
    koi.classList.remove('watching');
    if (reduced.matches) {
      delete guide.dataset.flying;
      guide.removeAttribute('style');
      hero.querySelector('[data-pond]')!.append(guide);
    } else {
      guide.dataset.flying='';
      document.body.append(guide);
      guide.style.cssText='position:fixed;left:0;top:0;z-index:3;pointer-events:none';
      update();
    }
  }
  const size = new ResizeObserver(update);
  size.observe(document.body);
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update);
  document.addEventListener('close',update,true);
  reduced.addEventListener('change',setup);
  setup();
}
