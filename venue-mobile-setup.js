// Native HTML controls, independent of WASM/game event timing.
(() => {
  if (!(navigator.maxTouchPoints>0 || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent))) return;
  const embedded=window.self!==window.top;
  const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
  const css=(e,s)=>Object.assign(e.style,s);
  const base={background:'#17212a',color:'#fff',border:'1px solid #63717a',borderRadius:'7px',padding:'10px 12px',font:'500 14px system-ui',touchAction:'manipulation'};
  const open=el('button','Mobile setup');
  css(open,{...base,position:'fixed',bottom:'max(64px, calc(env(safe-area-inset-bottom) + 54px))',left:'50%',transform:'translateX(-50%)',zIndex:'101',fontSize:'12px',padding:'5px 10px'});
  const panel=el('section');panel.hidden=true;
  css(panel,{position:'fixed',left:'50%',top:'50%',transform:'translate(-50%,-50%)',width:'min(88vw,420px)',maxHeight:'75vh',overflow:'auto',background:'#121b24',border:'1px solid #63717a',borderRadius:'12px',padding:'14px',zIndex:'102',font:'14px system-ui',color:'#fff',touchAction:'pan-y',boxSizing:'border-box'});
  const title=el('h3','Mobile setup');css(title,{margin:'0 0 8px'});
  panel.appendChild(title);
  const info=el('p','Enable phone features directly in your browser. If the embedded player blocks them, open the standalone viewer.');
  css(info,{fontSize:'13px',margin:'0 0 12px'});panel.appendChild(info);
  const controls=el('div');css(controls,{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'7px'});
  const button=(text,fn)=>{const b=el('button',text);b.type='button';css(b,base);b.addEventListener('click',fn);controls.appendChild(b);return b;};
  button('Enable sound',()=>window.W11Audio?.enableFromGesture());
  button('Enable motion',()=>window.W11Motion?.requestPermission());
  button('Compatible audio',()=>window.W11Audio?.enableCompatibility());
  const direct=el('a','Open standalone');direct.href=location.href;direct.target='_blank';direct.rel='noopener';css(direct,{...base,textAlign:'center',textDecoration:'none',display:'block'});if(embedded)controls.appendChild(direct);
  button('Close',()=>{panel.hidden=true;open.hidden=false;});
  panel.appendChild(controls);
  const report=el('textarea');report.readOnly=true;report.rows=9;report.setAttribute('aria-label','Mobile diagnostics');css(report,{width:'100%',boxSizing:'border-box',marginTop:'12px',background:'#0b1118',color:'#dae6ed',font:'11px monospace',borderRadius:'5px',padding:'6px',touchAction:'pan-y'});panel.appendChild(report);
  function policy(feature){try{const p=document.permissionsPolicy||document.featurePolicy;return p?p.allowsFeature(feature):'unknown';}catch{return 'unknown';}}
  function update(){
    const a=window.W11Audio?.details(),m=window.W11Motion?.details();
    const lines=['W11 0.10.6 | '+(embedded?'embedded':'standalone')+' | secure '+isSecureContext,
      'Policy: audio='+policy('autoplay')+' gyro='+policy('gyroscope')+' accel='+policy('accelerometer'),
      'Audio: '+(window.W11Audio?.status()||'bridge missing'),
      a?'Context '+a.context+'; '+(a.compatibility?'compatible':'Web Audio')+'; game updates '+a.bridgeCalls:'',
      a?'Playing '+a.active.join(',')+'; loading '+a.loading.join(',')+'; volume '+Math.round(a.volume*100)+'%; muted '+a.muted:'',
      a?.media?'Media: '+(a.media.paused?'paused':'playing')+' '+a.media.time.toFixed(1)+'s; ready '+a.media.ready:'',
      a?.error?'Audio error: '+a.error:'',
      m?'Motion '+m.status+'; permission '+m.permission+'; events '+m.valid+'/'+m.events+'; game updates '+m.bridgeCalls:'Motion bridge missing',
      m?.error?'Motion error: '+m.error:''];
    report.value=lines.filter(Boolean).join('\n');
  }
  open.addEventListener('click',()=>{panel.hidden=false;open.hidden=true;update();});
  document.body.append(open,panel);setInterval(()=>{if(!panel.hidden && document.activeElement!==report)update();},500);
  window.W11Setup={show(){panel.hidden=false;open.hidden=true;update();},details:update};
})();
