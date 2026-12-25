// Strips the beat: runs the UVR MDX-Net vocal model over the clip in ~2.8 s sections (short ones keep memory low on phones), in a module worker.
// Tries the graphics chip first, then the processor.
const NF=6144,H=1024,FR=128,BINS=2048,C=H*(FR-1),T=NF/2,G=C-2*T,COMP=1.03;

/* complex FFT of 6144 = 3 x 2048 */
const M=NF/3,rev=new Uint16Array(M),c2=new Float64Array(M/2),s2=new Float64Array(M/2),c3=new Float64Array(NF),s3=new Float64Array(NF);
for(let i=0;i<M;i++){let r=0;for(let b=0;b<11;b++)if(i>>b&1)r|=1<<(10-b);rev[i]=r;}
for(let i=0;i<M/2;i++){c2[i]=Math.cos(2*Math.PI*i/M);s2[i]=-Math.sin(2*Math.PI*i/M);}
for(let i=0;i<NF;i++){c3[i]=Math.cos(2*Math.PI*i/NF);s3[i]=-Math.sin(2*Math.PI*i/NF);}
const pr=[0,1,2].map(()=>new Float64Array(M)),pi=[0,1,2].map(()=>new Float64Array(M));
function r2(a,b){for(let s=2;s<=M;s<<=1){const h=s>>1,st=M/s;for(let i=0;i<M;i+=s)for(let j=0,k=0;j<h;j++,k+=st){
  const p=i+j,q=p+h,x=a[q]*c2[k]-b[q]*s2[k],y=a[q]*s2[k]+b[q]*c2[k];a[q]=a[p]-x;b[q]=b[p]-y;a[p]+=x;b[p]+=y;}}}
function fft(re,im){
  for(let r=0;r<3;r++){const a=pr[r],b=pi[r];for(let i=0;i<M;i++){const j=rev[i];a[j]=re[3*i+r];b[j]=im[3*i+r];}r2(a,b);}
  for(let k=0;k<NF;k++){const m=k%M,k2=2*k%NF;
    re[k]=pr[0][m]+pr[1][m]*c3[k]-pi[1][m]*s3[k]+pr[2][m]*c3[k2]-pi[2][m]*s3[k2];
    im[k]=pi[0][m]+pr[1][m]*s3[k]+pi[1][m]*c3[k]+pr[2][m]*s3[k2]+pi[2][m]*c3[k2];}
}
const win=new Float64Array(NF);for(let i=0;i<NF;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/NF);
const norm=new Float64Array(C+NF);for(let f=0;f<FR;f++)for(let i=0;i<NF;i++)norm[f*H+i]+=win[i]*win[i];

async function grab(url,tick){
  const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status);
  if(!r.body)return new Uint8Array(await r.arrayBuffer());
  const rd=r.body.getReader(),parts=[];let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;tick(value.length);}
  const o=new Uint8Array(n);n=0;for(const p of parts){o.set(p,n);n+=p.length;}return o;
}
onmessage=async e=>{try{
  const{L,R}=e.data,N=L.length;let gpu=!!e.data.gpu,ort,s,model;
  if(gpu)try{gpu=!!(self.navigator.gpu&&await navigator.gpu.requestAdapter());}catch(x){gpu=false;}
  const boot=async()=>{
    const all=(gpu?24254953:13479978)+(model?0:29704416);let got=0;const tick=n=>{got+=n;postMessage({t:'dl',p:Math.min(1,got/all)});},f=gpu?'./ort-gpu':'./ort';
    const[lib,wasm,m]=await Promise.all([import(f+'.js'),grab(f+'.wasm',tick),model||grab('./vocals128.onnx',tick)]);
    ort=lib;model=m;ort.env.wasm.numThreads=1;ort.env.wasm.wasmBinary=wasm.buffer;
    s=await ort.InferenceSession.create(model,{executionProviders:[gpu?'webgpu':'wasm']});
  };
  const cpu=async()=>{gpu=false;postMessage({t:'nogpu'});try{s&&await s.release();}catch(x){}await boot();};
  try{await boot();}catch(x){if(!gpu)throw x;await cpu();}
  const re=new Float64Array(NF),im=new Float64Array(NF),x=new Float32Array(4*BINS*FR),bl=new Float64Array(C+NF),br=new Float64Array(C+NF),ol=new Float64Array(C+NF),or=new Float64Array(C+NF);
  postMessage({t:'ready',gpu});
  for(let at=e.data.from||0;at<N;at+=G){
    // section with context either side, mirrored at its edges
    for(let i=0;i<C;i++){const p=at-T+i,ok=p>=0&&p<N;bl[T+i]=ok?L[p]/32768:0;br[T+i]=ok?R[p]/32768:0;}
    for(let i=1;i<=T;i++){bl[T-i]=bl[T+i];br[T-i]=br[T+i];bl[T+C-1+i]=bl[T+C-1-i];br[T+C-1+i]=br[T+C-1-i];}
    for(let f=0;f<FR;f++){
      for(let i=0;i<NF;i++){re[i]=bl[f*H+i]*win[i];im[i]=br[f*H+i]*win[i];}
      fft(re,im);
      for(let k=0;k<BINS;k++){const q=(NF-k)%NF,o=k*FR+f,z=k<3?0:.5; // left and right ride in one transform
        x[o]=z*(re[k]+re[q]);x[BINS*FR+o]=z*(im[k]-im[q]);x[2*BINS*FR+o]=z*(im[k]+im[q]);x[3*BINS*FR+o]=z*(re[q]-re[k]);}
    }
    const go=async()=>{const o=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',x,[1,4,BINS,FR])});return o[s.outputNames[0]].data;};
    let y;
    if(gpu){try{y=await go();let a=0,b=0;for(let i=0;i<y.length;i+=7){a+=y[i]*y[i];b+=x[i]*x[i];}if(!(a<=b*2+1))throw Error('bad output');}catch(x){await cpu();y=await go();}}
    else y=await go();
    ol.fill(0);or.fill(0);
    for(let f=0;f<FR;f++){
      re.fill(0);im.fill(0);
      for(let k=0;k<BINS;k++){const o=k*FR+f,a=y[o],b=y[BINS*FR+o],c=y[2*BINS*FR+o],d=y[3*BINS*FR+o];
        re[k]=a-d;im[k]=-(b+c);if(k){re[NF-k]=a+d;im[NF-k]=-(c-b);}} // conjugated, so a forward FFT inverts
      fft(re,im);
      for(let i=0;i<NF;i++){const w=win[i]/NF;ol[f*H+i]+=re[i]*w;or[f*H+i]-=im[i]*w;}
    }
    const n=Math.min(G,N-at),vl=new Int16Array(n),vr=new Int16Array(n),cl=v=>Math.max(-32768,Math.min(32767,Math.round(v*32768*COMP)));
    for(let i=0;i<n;i++){const p=2*T+i;vl[i]=cl(ol[p]/norm[p]);vr[i]=cl(or[p]/norm[p]);}
    postMessage({t:'part',at,L:vl,R:vr,p:Math.min(1,(at+G)/N)},[vl.buffer,vr.buffer]);
  }
  try{await s.release();}catch(x){}
  postMessage({t:'done',gpu});
}catch(err){postMessage({t:'err',m:String(err&&err.message||err)});}};
