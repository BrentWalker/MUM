// Sends an app's video window (picture only, no sound) to the big screen page on a computer. The same file is used by MUM and VBM-16.
// The two sides find each other by a six digit number through PeerJS's free matching service. The picture itself goes from the phone to the computer.
{const BASE=new URL('./',document.currentScript.src).href;
window.BeatCast=({app,button,stream,bitrate})=>{
  const LOCAL=location.hostname==='127.0.0.1',NET={...(LOCAL?{host:'127.0.0.1',port:9000,path:'/'}:{}),config:{iceServers:LOCAL?[]:[{urls:'stun:stun.l.google.com:19302'}]}};
  const dev=Math.random().toString(36).slice(2),store=v=>{try{if(v===undefined)return localStorage.beatScreen||'';localStorage.beatScreen=v;}catch(e){return'';}};
  let peer=null,call=null,media=null,want=false,timer=0,said='';
  const sheet=document.createElement('div');sheet.id='cast';sheet.hidden=true;
  sheet.innerHTML=`<style>#cast{position:fixed;inset:0;z-index:60;display:grid;place-items:start center;padding:calc(70px + env(safe-area-inset-top)) 16px 16px;background:rgba(49,48,67,.94);color:#fff;font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}#cast[hidden]{display:none}
#cast>div{width:100%;max-width:360px;display:grid;gap:12px}#cast b{font-size:18px;color:#ADCFDE}#cast p{margin:0}#cast i{font-style:normal;color:#ADCFDE;overflow-wrap:anywhere}
#cast input{width:100%;height:64px;font:700 32px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.2em;text-align:center;color:#fff;background:#313043;border:2px solid #ADCFDE;border-radius:12px;outline:0}
#cast button{height:50px;border:0;border-radius:12px;background:#424C60;color:#fff;font:700 14px ui-monospace,SFMono-Regular,Menlo,monospace}#cast .go{background:#7EB3D2;color:#313043}#cast .go.stop{background:#DC7B78}#cast output{min-height:42px;color:#ADCFDE}</style>
<div><b>BIG SCREEN</b><p>On the computer, open <i>brentwalker.github.io/MUM/screen</i> and type its number here.</p><input type="text" inputmode="numeric" autocomplete="off" maxlength="7" aria-label="Screen number"><button class="go">START</button><output></output><button class="no">CLOSE</button></div>`;
  document.body.append(sheet);
  const q=s=>sheet.querySelector(s),box=q('input'),go=q('.go');
  function say(t,live){said=t;q('output').textContent=t;go.textContent=want?'STOP':'START';go.classList.toggle('stop',want);button.classList.toggle('on',!!live);button.classList.toggle('wait',want&&!live);}
  const load=()=>window.Peer?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=BASE+'peerjs.min.js';s.onload=ok;s.onerror=()=>no(Error('load'));document.head.append(s);});
  // H.264 first: phones encode it in hardware, so it stays cool
  const h264=sdp=>sdp.replace(/^(m=video \S+ \S+ )(.+)$/gm,(_,a,l)=>{const hw=[...sdp.matchAll(/^a=rtpmap:(\d+) H264\//gm)].map(m=>m[1]),p=l.trim().split(' ');return a+[...p.filter(x=>hw.includes(x)),...p.filter(x=>!hw.includes(x))].join(' ');});
  const again=(t,ms=3000)=>{if(!want)return;say(t);clearTimeout(timer);timer=setTimeout(dial,ms);};
  function hang(){clearTimeout(timer);const c=call;call=null;if(c)try{c.close();}catch(e){}}
  async function dial(){if(!want)return;hang();
    try{await load();}catch(e){again('No internet. The phone needs it to find the computer.');return;}if(!want)return;
    if(peer&&(peer.destroyed||peer.disconnected)){peer.destroy();peer=null;}
    if(!peer){const p=peer=new Peer(NET);p.on('open',()=>{if(p===peer)ring();});
      p.on('error',e=>{if(p!==peer)return;if(e.type==='peer-unavailable')again('Looking for the screen. Is its page open, with this number?');else if(!call||!call.live){p.destroy();peer=null;again('Could not reach the matching service. Trying again.');}});
      again('Connecting',12000);}
    else ring();}
  function ring(){if(!want||!peer)return;clearTimeout(timer);const c=call=peer.call('beatsmith-screen-'+store(),media,{metadata:{app,dev},sdpTransform:h264});if(!c){again('Connecting');return;}
    say('Connecting');timer=setTimeout(()=>{if(call===c&&!c.live)again('The screen was found, but the picture cannot get through. Check that both are on the same hotspot.',2000);},12000);
    const pc=c.peerConnection;if(pc)pc.addEventListener('connectionstatechange',()=>{if(call!==c)return;const s=pc.connectionState;
      if(s==='connected'){c.live=true;clearTimeout(timer);say('On the big screen.',true);
        for(const x of pc.getSenders())if(x.track&&x.getParameters){const p=x.getParameters();if(p.encodings&&p.encodings[0]){p.encodings[0].maxBitrate=bitrate?bitrate():8e6;p.encodings[0].maxFramerate=30;x.setParameters(p).catch(()=>{});}}
        if(!sheet.hidden)setTimeout(()=>{if(call===c&&c.live)sheet.hidden=true;},900);}
      if(s==='failed'||s==='closed'||s==='disconnected'){c.live=false;again('Lost the screen. Reconnecting.',s==='disconnected'?4000:1500);}});
    c.on('close',()=>{if(call===c){c.live=false;again('Lost the screen. Reconnecting.');}});}
  function start(){const n=box.value.replace(/\D/g,'');if(n.length!==6){say('The number has six digits.');box.focus();return;}store(n);box.blur();
    try{media=stream.start();}catch(e){media=null;}if(!media){say('This browser cannot send its picture.');return;}
    want=true;dial();}
  function stop(){want=false;hang();if(peer){peer.destroy();peer=null;}if(media){media.getTracks().forEach(t=>t.stop());media=null;}stream.stop();say('');}
  go.onclick=()=>want?stop():start();q('.no').onclick=()=>{sheet.hidden=true;};box.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')start();};
  box.oninput=()=>{const n=box.value.replace(/\D/g,'').slice(0,6);box.value=n.length>3?n.slice(0,3)+' '+n.slice(3):n;};
  sheet.addEventListener('pointerdown',e=>e.stopPropagation());
  button.onclick=()=>{box.value=store();box.oninput();sheet.hidden=false;say(said,button.classList.contains('on'));};
  // back from another app: pick the line up again if it dropped
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&want&&(!call||!call.live))dial();});
  return{get live(){return!!(call&&call.live);},get on(){return want;}};
};}
