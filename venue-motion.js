// Browser device orientation, with explicit iOS permission fallback.
// Device back normal transformed by intrinsic Z-X'-Y'' rotation.
(() => {
  const D = Math.PI / 180;
  let enabled = false, sample = null, status = 'idle', permission = 'unknown', asking = false, timer;
  let button, events=0, valid=0, lastError="", bridgeCalls=0;
  function setStatus(value) {
    status = value;
    if (button) button.hidden = !(enabled && value === 'permission') || !!window.W11Setup;
  }
  function waitForSample() {
    clearTimeout(timer);
    setStatus('waiting');
    timer = setTimeout(() => { if (enabled && !sample) setStatus('unavailable'); }, 2500);
  }
  function direction(alpha,beta,gamma) {
    const a=alpha*D,b=beta*D,g=gamma*D;
    const x=-(Math.cos(a)*Math.sin(g)+Math.sin(a)*Math.sin(b)*Math.cos(g));
    const y=-(Math.sin(a)*Math.sin(g)-Math.cos(a)*Math.sin(b)*Math.cos(g));
    const z=-Math.cos(b)*Math.cos(g);
    return [Math.atan2(-x,y),Math.atan2(z,Math.hypot(x,y)),Math.hypot(x,y)];
  }
  function onOrientation(e) {
    events++;
    if (![e.alpha,e.beta,e.gamma].every(Number.isFinite)) return;
    valid++;
    if (!enabled) return;
    const [yaw,pitch,horizontal] = direction(e.alpha,e.beta,e.gamma);
    sample = {yaw,pitch,horizontal,time:performance.now()};
    clearTimeout(timer);setStatus('active');
  }
  async function request() {
    if (asking) return;
    if (permission === 'granted') { if (enabled && !sample) waitForSample(); return; }
    const Device = window.DeviceOrientationEvent;
    if (!Device) {setStatus('unavailable');return;}
    if (typeof Device.requestPermission !== 'function') {permission='granted';if(enabled)waitForSample();return;}
    asking=true;
    try {
      const answer = await Device.requestPermission();
      permission = answer;
      if (enabled) { if(answer==='granted') { if (!sample) waitForSample(); } else setStatus('denied'); }
    } catch (e) {
      lastError=String(e);
      if (enabled) setStatus('permission'); // retry directly via the real DOM button
    } finally {asking=false;}
  }
  function ensureButton() {
    if (button) return;
    button=document.createElement('button');
    button.type='button';button.textContent='Enable motion';button.hidden=true;
    Object.assign(button.style,{position:'fixed',bottom:'max(70px, calc(env(safe-area-inset-bottom) + 58px))',left:'50%',transform:'translateX(-50%)',zIndex:'100',background:'#222b36',color:'white',border:'1px solid #c5c8ce',borderRadius:'8px',padding:'12px 18px',font:'600 15px system-ui',touchAction:'manipulation'});
    button.addEventListener('click',request);
    document.body.appendChild(button);
  }
  window.addEventListener('deviceorientation',onOrientation,{passive:true});
  window.W11Motion = {
    enable(on) {
      bridgeCalls++;enabled=on;sample=null;clearTimeout(timer);
      if (!on) {setStatus('idle');return;}
      ensureButton();
      if (!window.DeviceOrientationEvent || !window.isSecureContext) {setStatus('unavailable');return;}
      if (typeof window.DeviceOrientationEvent.requestPermission === 'function' && permission !== 'granted') {
        setStatus('permission');
        if (window.W11Setup) window.W11Setup.show();
        if (navigator.userActivation && navigator.userActivation.isActive) request();
      } else waitForSample();
    },
    requestPermission:request,
    details() {return {enabled,status,permission,events,valid,bridgeCalls,error:lastError,secure:window.isSecureContext};},
    read() {
      return JSON.stringify({status, sample});
    },
    // Pure math exported for regression testing.
    direction
  };
})();
