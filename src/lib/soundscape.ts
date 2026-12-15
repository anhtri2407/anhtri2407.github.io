// Cutoff, stream level and the higher rush of water along the bank.
const banks: Record<string, [number, number, number]> = {
  pond: [530,.095,.009], rong: [760,.105,.014], thanglong: [650,.12,.018],
  thap: [480,.12,.009], chuong: [850,.078,.018], tuong: [420,.092,.007],
  vac: [980,.075,.012], sen: [700,.1,.016], gom: [480,.075,.006],
  sao: [590,.062,.013], quiet: [400,.06,.005],
};

function createScore() {
  const audio = new AudioContext();
  const master = audio.createGain();
  master.gain.value = 0;
  master.connect(audio.destination);
  const stream = audio.createGain();
  stream.gain.value = .08;
  stream.connect(master);
  const noise = audio.createBuffer(2, audio.sampleRate * 7, audio.sampleRate);
  for (let c=0;c<2;c++) {
    const channel = noise.getChannelData(c);
    for (let i=0;i<channel.length;i++) channel[i]=Math.random()*2-1;
  }
  const water = audio.createBufferSource();
  water.buffer = noise;
  water.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 720;
  filter.Q.value = -.8;
  const lowCut = audio.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 105;
  water.connect(lowCut).connect(filter).connect(stream);
  const bank = audio.createBiquadFilter();
  bank.type = 'bandpass';
  bank.frequency.value = 1640;
  bank.Q.value = 1.6;
  const rush = audio.createGain();
  rush.gain.value = .008;
  water.connect(bank).connect(rush).connect(master);
  water.start();
  const swell = audio.createOscillator();
  const depth = audio.createGain();
  depth.gain.value = 135;
  swell.frequency.value = .093;
  swell.connect(depth).connect(filter.frequency);
  swell.start();
  const eddy = audio.createOscillator();
  const drift = audio.createGain();
  eddy.frequency.value = .157;
  drift.gain.value = 340;
  eddy.connect(drift).connect(bank.frequency);
  eddy.start();

  // A single, filtered reflection leaves space between the notes.
  const reflection = audio.createDelay(.5);
  reflection.delayTime.value = .185;
  const shade = audio.createBiquadFilter();
  shade.frequency.value = 1500;
  const echo = audio.createGain();
  echo.gain.value = .13;
  reflection.connect(shade).connect(echo).connect(master);

  let phrase = audio.createGain();
  phrase.connect(master);
  function note(bus: GainNode, hz:number, delay:number, duration:number, level:number, attack=.012, bend=1, vibrato=false) {
    const t = audio.currentTime+delay;
    const osc = audio.createOscillator();
    const envelope = audio.createGain();
    osc.frequency.setValueAtTime(hz*bend,t);
    osc.frequency.exponentialRampToValueAtTime(hz,t+Math.min(duration*.6,.15));
    if (vibrato && duration>.75) {
      const tremor = audio.createOscillator();
      const amount = audio.createGain();
      tremor.frequency.value = 4.7;
      amount.gain.setValueAtTime(0,t+.23);
      amount.gain.linearRampToValueAtTime(7,t+.58);
      tremor.connect(amount).connect(osc.detune);
      tremor.start(t);
      tremor.stop(t+duration);
    }
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(level,t+attack);
    if (attack>.05) envelope.gain.linearRampToValueAtTime(level*.78,t+duration*.61);
    envelope.gain.exponentialRampToValueAtTime(.00001,t+duration);
    osc.connect(envelope).connect(bus);
    osc.start(t);
    osc.stop(t+duration+.02);
  }
  function drop(hz:number, delay=0) {
    note(master,hz,delay,.23,.043,.013,.46);
    note(master,hz*1.51,delay+.032,.13,.012,.009,.68);
  }
  function play(id:string, music=true) {
    const [cutoff, flow, hiss] = banks[id] ?? banks.quiet;
    const now = audio.currentTime;
    filter.frequency.setTargetAtTime(cutoff,now,.72);
    stream.gain.setTargetAtTime(flow,now,.56);
    rush.gain.setTargetAtTime(hiss,now,.65);
    const previous = phrase;
    previous.gain.setTargetAtTime(0,audio.currentTime,.093);
    window.setTimeout(()=>previous.disconnect(),650);
    phrase = audio.createGain();
    phrase.connect(master);
    phrase.connect(reflection);
    if (!music) return;
    if (['thanglong','thap','tuong','vac','chuong'].includes(id)) {
      const pitch = {thanglong:370,thap:330,tuong:440,vac:560,chuong:660}[id]!;
      note(phrase,pitch,.36,.34,.022,.018,.58);
      note(phrase,pitch*1.48,1.53,.26,.014,.02,.52);
      return;
    }
    if (id==='sao') {
      // Breath noise and a scooped attack on a short pentatonic melody.
      for (const [hz,delay,length] of [[392,0,.85],[440,.71,.49],[523.25,1.1,1.28],[587.33,2.56,.48],[523.25,2.92,.64],[440,3.45,.51],[392,3.87,1.68]]) {
        note(phrase,hz,delay,length,.068,.105,.965,true);
        note(phrase,hz*2.002,delay,length,.009,.08,.982);
        const breath = audio.createBufferSource();
        breath.buffer = noise;
        const air = audio.createBiquadFilter();
        air.type = 'bandpass';
        air.frequency.value = hz*3;
        const gain = audio.createGain();
        const t = audio.currentTime + delay;
        gain.gain.setValueAtTime(0,t);
        gain.gain.linearRampToValueAtTime(.022,t+.07);
        gain.gain.linearRampToValueAtTime(0,t+length);
        breath.connect(air).connect(gain).connect(phrase);
        breath.start(t,delay,length);
      }
    } else if (id==='sen' || id==='pond') {
      [510,760,648].forEach((hz,i)=>note(phrase,hz,.15+i*.42+.085*Math.sin(i),.39,.037,.016,.4));
    } else if (id==='rong' || id==='gom') {
      const bronze = id==='rong';
      const fundamental = bronze ? 196 : 784;
      const partials = bronze ? [1,1.007,2.03,2.71,4.13,5.42] : [1,1.51,2.38,3.11];
      partials.forEach((ratio,i)=>{
        note(phrase,fundamental*ratio,.12,(bronze?6:1.8)/(1+i*.52),(bronze?.041:.065)/(i+1),.035);
        if (!bronze) note(phrase,587.33*ratio,.74,1.88/(1+i*.65),.046/(i+1));
      });
    }
  }
  return {audio,master,play,drop};
}

export function soundscape() {
  let score: ReturnType<typeof createScore> | undefined;
  let enabled = false, current = '', timer = 0, lastDrop = 0, suspendTimer = 0;
  let volume = .55;
  const levels = document.querySelectorAll<HTMLInputElement>('[data-level]');
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-audio]');
  const speech = document.querySelector<HTMLAudioElement>('#declaration');
  speech?.addEventListener('play',()=>{ if (enabled) stop(); });
  const folios = Array.from(document.querySelectorAll<HTMLElement>('[data-folio]'));
  const pond = document.getElementById('top-pond')!;
  function scene() {
    const open = document.querySelector('dialog[open]');
    if (open) return open.closest<HTMLElement>('[data-folio]')?.dataset.folio ?? 'quiet';
    const visible = folios.find(f=>{
      const b = f.getBoundingClientRect();
      return b.top < innerHeight*.58 && b.bottom > innerHeight*.42;
    });
    return visible?.dataset.folio ?? (pond.getBoundingClientRect().bottom > innerHeight*.5 ? 'pond' : 'quiet');
  }
  function sync() {
    if (!score || !enabled || document.hidden) return;
    const id = scene();
    if (id!==current) {
      current=id;
      score.play(id);
    }
  }
  function update() {
    clearTimeout(timer);
    if (!enabled || !score || document.hidden) return;
    timer=window.setTimeout(sync,document.querySelector('dialog[open]') ? 90 : 390);
  }
  const status = document.querySelector('.listen span')!;
  function display() {
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(enabled)));
    status.textContent=document.documentElement.lang==='en' ? (enabled?'Listening':'Sound') : (enabled?'Đang nghe':'Âm thanh');
  }
  function fadeOut() {
    clearTimeout(timer);
    clearTimeout(suspendTimer);
    if (!score) return;
    const {audio,master}=score;
    master.gain.setTargetAtTime(0,audio.currentTime,.03);
    suspendTimer=window.setTimeout(()=>{
      if (!enabled || document.hidden) void audio.suspend();
    },220);
  }
  function stop() {
    enabled=false;
    fadeOut();
    display();
  }
  function mix() {
    if (enabled && score && !document.hidden)
      score.master.gain.setTargetAtTime(volume*.82,score.audio.currentTime,.09);
  }
  for (const level of levels) level.oninput=()=>{
    volume=level.valueAsNumber/100;
    for (const input of levels) { input.value=level.value; input.style.setProperty('--fill',`${level.value}%`); }
    mix();
  };
  async function start(music:boolean) {
    clearTimeout(suspendTimer);
    score ??= createScore();
    const {audio,master}=score;
    await audio.resume();
    if (!enabled || document.hidden) return;
    current=scene();
    score.play(current,music);
    master.gain.setTargetAtTime(volume*.82,audio.currentTime,.24);
  }
  for (const b of buttons) b.onclick = async () => {
    try {
      if (enabled) return stop();
      enabled=true;
      display();
      speech?.pause();
      await start(true);
    } catch {
      stop();
      status.textContent=document.documentElement.lang==='en' ? 'No sound' : 'Không có âm thanh';
    }
  };
  const observer = new MutationObserver(update);
  for (const page of document.querySelectorAll('dialog')) observer.observe(page,{attributes:true,attributeFilter:['open']});
  window.addEventListener('scroll',update,{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) speech?.pause();
    if (!enabled) return;
    if (document.hidden) fadeOut();
    else void start(false).catch(stop);
  });
  document.addEventListener('river-touch',()=>{
    if (enabled && score && performance.now()-lastDrop>450) {
      lastDrop=performance.now();
      score.drop(520+Math.random()*330);
    }
  });
  document.querySelector('.lotus')?.addEventListener('click',()=>{
    if (enabled && score) { score.drop(659); score.drop(988,.16); }
  });
}
