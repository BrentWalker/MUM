// The turntable. Key lock off: plain varispeed. Key lock on: WSOLA time stretch, pitch stays put. Hand on the record: it follows the thumb, backwards too.
const W=1764,HS=882,SR=440,PULL=1/22050;
class Deck extends AudioWorkletProcessor{
  constructor(){super();this.F=this.V=null;this.n=0;this.pos=0;this.on=false;this.rate=1;this.bend=0;this.lock=true;this.full=false;
    this.win=new Float32Array(W);for(let i=0;i<W;i++)this.win[i]=.5-.5*Math.cos(2*Math.PI*i/W);
    this.tl=new Float32Array(HS);this.tr=new Float32Array(HS);this.hl=new Float32Array(HS);this.hr=new Float32Array(HS);this.hi=HS;this.prev=-1;
    this.ll=this.lr=0;this.dl=this.dr=0;this.brk=false;this.tick=0;
    this.hand=false;this.tgt=this.mv=this.vel=this.slip=this.g=0;this.spin=0;
    this.port.onmessage=e=>{const m=e.data;
      if(m.load){this.F=m.load.F;this.n=m.load.n;this.V=[new Int16Array(this.n),new Int16Array(this.n)];this.done=new Uint8Array(Math.ceil(this.n/HS)+1);this.pos=0;this.on=false;this.hand=false;this.spin=0;this.cut();}
      if('F'in m){this.F=m.F;this.cut();} // the full track comes and goes, the vocals stay
      if(m.part){this.V[0].set(m.part.L,m.part.at);this.V[1].set(m.part.R,m.part.at);const a=Math.floor(m.part.at/HS),b=Math.ceil((m.part.at+m.part.L.length)/HS);this.done.fill(1,a,b);}
      if('seek'in m){this.pos=Math.max(0,Math.min(this.n-1,m.seek));this.tgt=this.slip=this.pos;this.spin=0;this.cut();}
      if('grab'in m){this.hand=true;this.vel=this.spin?this.vel:this.on?this.rate:0;this.tgt=this.slip=this.pos;this.mv=0;this.spin=0;this.g=1;this.cut();}
      if('move'in m&&this.hand){this.tgt+=m.move-this.mv;this.mv=m.move;}
      if('drop'in m&&this.hand){this.hand=false;if(m.drop){this.pos=this.slip;}else this.spin=176400;this.cut();}
      if('on'in m){this.on=m.on;if(m.on)this.cut();}
      if('rate'in m)this.rate=m.rate;
      if('bend'in m)this.bend=m.bend;
      if('lock'in m&&m.lock!==this.lock){this.lock=m.lock;this.cut();}
      if('full'in m&&m.full!==this.full){this.full=m.full;this.cut();}
      this.tick=1e9;};}
  cut(){this.brk=true;this.hi=HS;this.prev=-1;}
  at(c,i){if(i<0||i>=this.n)return 0;const v=this.done[(i/HS)|0];return this.F&&(this.full||!v)?this.F[c][i]/32768:v?this.V[c][i]/32768:0;}
  // next 20 ms of stretched sound
  hop(){const t=Math.round(this.pos);let s=t;
    if(this.prev<0){for(let i=0;i<HS;i++){const w=1-this.win[i];this.tl[i]=this.at(0,t+i)*w;this.tr[i]=this.at(1,t+i)*w;}}
    else{const nat=this.prev+HS;
      if(Math.abs(nat-t)<=2)s=nat;
      else{const m=i=>this.at(0,i)+this.at(1,i),q=[];for(let i=0;i<HS;i+=4)q.push(m(nat+i));
        const sc=o=>{let c=0,e=1e-6;for(let i=0,j=0;i<HS;i+=4,j++){const v=m(t+o+i);c+=q[j]*v;e+=v*v;}return c/Math.sqrt(e);};
        let b=-1e9,bo=0;for(let o=-SR;o<=SR;o+=4){const v=sc(o);if(v>b){b=v;bo=o;}}
        const mid=bo;for(let o=mid-3;o<=mid+3;o++){const v=sc(o);if(v>b){b=v;bo=o;}}
        s=t+bo;}}
    for(let i=0;i<HS;i++){const w=this.win[i],w2=this.win[i+HS];
      this.hl[i]=this.tl[i]+this.at(0,s+i)*w;this.hr[i]=this.tr[i]+this.at(1,s+i)*w;
      this.tl[i]=this.at(0,s+HS+i)*w2;this.tr[i]=this.at(1,s+HS+i)*w2;}
    this.prev=s;this.hi=0;}
  cub(c,p){const i=Math.floor(p),f=p-i,a=this.at(c,i-1),b=this.at(c,i),d=this.at(c,i+1),e=this.at(c,i+2);
    return b+.5*f*(d-a+f*(2*a-5*b+4*d-e+f*(3*(b-d)+e-a)));}
  process(_,out){const l=out[0][0],r=out[0][1]||l,N=l.length,sp=this.rate*(1+this.bend);
    for(let i=0;i<N;i++){let a=0,b=0;
      if(this.hand&&this.n){ // a quick, damped chase after the thumb. It goes quiet as the record stops
        const k=.0025;this.vel+=(this.tgt-this.pos)*k*k-2*k*this.vel;this.vel=Math.max(-20,Math.min(20,this.vel));this.pos+=this.vel;
        if(this.pos<0||this.pos>this.n-1){this.pos=Math.max(0,Math.min(this.n-1,this.pos));this.vel=0;this.tgt=Math.max(0,Math.min(this.n-1,this.tgt));}
        this.g+=(Math.min(1,Math.abs(this.vel)*6)-this.g)*.01;a=this.cub(0,this.pos)*this.g;b=this.cub(1,this.pos)*this.g;
        if(this.on)this.slip=Math.min(this.n-1,this.slip+sp);}
      else if(this.spin&&this.n){ // let go: the record keeps the push from the hand, and the platter drags it back to speed, or to a stop. PULL is copied in index.html
        const q=(this.on?sp:0)-this.vel,m=Math.abs(q);this.vel+=Math.sign(q)*Math.min(m,PULL*(1+1.2*m)*Math.min(1,m/.15+.06));if(m<.004)this.spin=1;this.pos=Math.max(0,Math.min(this.n-1,this.pos+this.vel));
        this.g+=(Math.min(1,Math.abs(this.vel)*6)-this.g)*.01;a=this.cub(0,this.pos)*this.g;b=this.cub(1,this.pos)*this.g;if(!--this.spin)this.cut();}
      else if(this.on&&this.n){
        if(this.lock){if(this.hi>=HS)this.hop();a=this.hl[this.hi];b=this.hr[this.hi];this.hi++;}
        else{a=this.cub(0,this.pos);b=this.cub(1,this.pos);}
        this.pos+=sp;if(this.pos>=this.n){this.pos=this.n-1;this.on=false;this.brk=true;}}
      // smooth over every jump, so cues never click
      if(this.brk||(!this.on&&!this.hand&&!this.spin&&(this.ll||this.lr))){if(this.brk||!this.off){this.dl=this.ll-a;this.dr=this.lr-b;}this.brk=false;this.off=!this.on;}
      if(this.on||this.hand||this.spin)this.off=false;
      a+=this.dl;b+=this.dr;this.dl*=.985;this.dr*=.985;if(Math.abs(this.dl)<1e-5)this.dl=0;if(Math.abs(this.dr)<1e-5)this.dr=0;
      this.ll=l[i]=a;this.lr=r[i]=b;}
    if((this.tick+=N)>(this.hand?500:1000)){this.tick=0;this.port.postMessage({pos:this.pos,on:this.on,vel:this.hand||this.spin?this.vel:null,slip:this.slip});}
    return true;}
}
registerProcessor('deck',Deck);
