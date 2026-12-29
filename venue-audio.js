// Mobile browser audio: trusted DOM release unlock and independent Web Audio mix.
// Desktop browsers and native Godot retain the original Godot audio engine.
(() => {
  const mobile = (navigator.maxTouchPoints > 0 || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent));
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const stems = ['room','music','kitchen','crowd','beat'];
  const mixes = [[1,1,0,0,0],[1,0,1,1,0],[.72,0,0,.8,1]];
  let ctx, mode = 1, volume = .7, muted = false, failed = false, configured = false;
  let media = null, compatibility = false, errorText = "", mediaMode = -1, bridgeCalls = 0;
  let players = new Map(), loading = new Map();
  const desired = i => configured && !muted ? mixes[mode][i]*volume*.78 : 0;
  function adjust(p, target) {
    const now = ctx.currentTime;
    p.gain.gain.cancelScheduledValues(now);
    p.gain.gain.setValueAtTime(p.gain.gain.value,now);
    p.gain.gain.linearRampToValueAtTime(target,now+.9);
    p.target = target;
    clearTimeout(p.timer);
    if (!target) p.timer = setTimeout(() => {
      if (!desired(p.i) && players.get(p.i) === p) {
        p.source.stop(); p.source.disconnect(); p.gain.disconnect(); players.delete(p.i);
      }
    }, 1000);
  }
  async function load(i) {
    try {
      const response = await fetch('audio-mobile/'+stems[i]+'.mp3');
      if (!response.ok) throw Error(response.status);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (compatibility || !desired(i)) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer; source.loop = true; gain.gain.value = 0;
      source.connect(gain); gain.connect(ctx.destination);
      const p = {source,gain,i,target:-1}; players.set(i,p);
      source.start(); adjust(p,desired(i));
    } catch (e) { failed = true; errorText = String(e); console.warn('Venue audio:',e); }
    finally { loading.delete(i); }
  }
  function sync() {
    if (compatibility || !ctx || ctx.state !== 'running' || !configured) return;
    stems.forEach((_,i) => {
      const target = desired(i), p = players.get(i);
      if (p) { if (p.target !== target) adjust(p,target); }
      else if (target && !loading.has(i)) loading.set(i,load(i));
    });
  }
  function unlock() {
    if (compatibility) { playMedia(); return; }
    if (!mobile || !configured || !AudioCtx) { if (mobile && !AudioCtx) failed = true; return; }
    try {
      if (!ctx) {
        ctx = new AudioCtx();
        ctx.addEventListener('statechange',sync);
      }
      failed = false;
      // Call resume and start a silent sample synchronously within a trusted gesture.
      if (ctx.state !== 'running') {
        const silent = ctx.createBufferSource();
        silent.buffer = ctx.createBuffer(1,1,ctx.sampleRate);
        silent.connect(ctx.destination);
        silent.onended = () => silent.disconnect();
        silent.start();
        ctx.resume().then(sync).catch(e => { failed=true; errorText=String(e); });
      } else sync();
    } catch (e) { failed = true; errorText=String(e); console.warn('Venue audio unlock:',e); }
  }
  function playMedia() {
    if (!media || !compatibility || !configured) return;
    if (mediaMode !== mode) {
      mediaMode = mode;
      media.src = 'audio-mobile/scene-'+mode+'.mp3';
    }
    media.muted = muted || volume <= 0;
    // iOS Safari may ignore element volume; hardware volume remains available.
    media.volume = volume;
    if (media.muted) {media.pause();return;}
    if (media.paused) {
      const p=media.play(); if(p) p.catch(e=>{errorText=String(e);failed=true;});
    }
  }
  function enableCompatibility() {
    if (!mobile) return;
    compatibility = true; configured=true; failed=false; errorText='';
    if (ctx) ctx.suspend().catch(()=>{});
    for (const p of players.values()) { clearTimeout(p.timer);try{p.source.stop();}catch(e){} p.source.disconnect();p.gain.disconnect(); }
    players.clear();
    if (!media) {
      media = document.createElement('audio');
      media.loop=true;media.preload='auto';media.playsInline=true;media.style.display='none';
      media.addEventListener('playing',()=>{failed=false;errorText='';});
      media.addEventListener('error',()=>{failed=true;errorText='Media error '+(media.error?.code||'unknown');});
      document.body.appendChild(media);
    }
    // Called directly from a native HTML button user gesture.
    playMedia();
  }
  window.W11Audio = {
    mobile, unlock, enableCompatibility,
    enableFromGesture(){configured=true;unlock();},
    details() {return {configured,bridgeCalls,compatibility,context:ctx?.state||"not created",active:[...players.keys()].map(i=>stems[i]),loading:[...loading.keys()].map(i=>stems[i]),error:errorText,media:media?{paused:media.paused,time:media.currentTime,ready:media.readyState,volume:media.volume,muted:media.muted}:null,mode,volume,muted};},
    setMix(m,v,off) { mode=m; volume=v; muted=off; configured=true; bridgeCalls++; if(compatibility) playMedia(); else sync(); },
    status() {
      if (failed) return 'error';
      if (compatibility) { if(muted||!volume)return 'muted'; return media && !media.paused && media.readyState>=2 ? 'playing' : 'waiting'; }
      if (!ctx || ctx.state !== 'running') return 'waiting';
      if (muted || !volume) return 'muted';
      if (loading.size) return 'loading';
      return 'playing';
    }
  };
  if (mobile) {
    // iOS may grant activation only on touchend, never on touchstart.
    for (const type of ['touchend','pointerup','click','keydown'])
      document.addEventListener(type, e => { if (e.isTrusted && !compatibility) unlock(); }, {capture:true,passive:true});
  }
})();
