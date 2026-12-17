/* The five compositions are layouts of the same public catalogue. */
window.createFolio = (canvas, floors) => {
  const $=id=>document.getElementById(id);
  const ctx=canvas.getContext('2d');
  const catalogue=window.CodeMentorKnowledgeRegistry;
  const nodes=catalogue?.getRegistry()||[];
  const byID=new Map(nodes.map((node,i)=>[node.id,i]));
  const edges=[];
  function connect(a,b){
    if(byID.has(a)&&byID.has(b))edges.push([byID.get(a),byID.get(b)]);
  }
  for(const n of nodes)for(const id of n.prerequisites)connect(id,n.id);
  for(const pair of catalogue?.getRelations()||[])connect(pair.from,pair.to);
  const editions=[
    ['课程与计划','查看课程','132 233 211'],
    ['练习与错题','去选题','255 192 125'],
    ['关联与先修','查看图谱','143 204 255'],
    ['书架与笔记','打开书架','255 177 153'],
    ['档案与回放','查看档案','195 174 255']
  ];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=Math.PI*2, {sin,cos,sqrt}=Math;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const tone=(rgb,a)=>'rgb('+rgb+' / '+a+')';
  const shapes=editions.map((_,mode)=>nodes.map((node,i)=>{
    const u=(i+.5)/nodes.length,v=2*u-1,t=i*2.39996323,r=sqrt(1-v*v);
    if(!mode)return [r*cos(t),v,r*sin(t)];
    if(mode===1){
      const a=u*3.6*tau+i%2*Math.PI;
      return [v*1.06,.49*cos(a)-.38*v,.49*sin(a)];
    }
    if(mode===2){
      const a=i%14*tau/14,b=Math.floor(i/14)*tau/6+a*.5,q=.79+.31*cos(b);
      return [q*cos(a),.55*q*sin(a)+.31*sin(b),q*sin(a)*.83];
    }
    if(mode===3){
      const a=(i%7+.15)/6.2,b=(Math.floor(i/7)%6)/5-.5;
      return [(i<42?-1:1)*a*(1.08+b*.24),b*.99-.22*sin(a*2.4)+.12,.3*sin(a*3)+b*.32];
    }
    const a=sqrt(u)*5+i%3*tau/3,radius=sqrt(u)*1.12;
    return [radius*cos(a),radius*sin(a)*.49-.22*radius*cos(a)+sin(t)*.08,radius*sin(a)*.87];
  }));
  let mode=0, yaw=0,pitch=0,idle=0,time=0,previous=0,raf=0,paused=false,freeze=reduced.matches;
  let w,h,cx,cy,R,drag=null,pointer=null,lastWheel=-Infinity,selected=-1,settling=true;
  const points=shapes[0].map(([x,y,z])=>[x*.05,y*.05,z*.05]);
  const screen=points.map(()=>[0,0,0]);
  const sky=Array.from({length:320},(_,i)=>[i*.61803399%1,i*.41421356%1,(i%9+2)/13]);
  const palette=editions.map(([, ,rgb])=>Array.from({length:101},(_,i)=>tone(rgb,i/100)));
  const tip=$('atlasTip'),pauseButton=$('atlasPause');
  const shell=canvas.parentElement;
  function schedule(){
    if(ctx&&!paused&&!document.hidden&&!raf)raf=requestAnimationFrame(draw);
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio||1,1.5);
    canvas.width=w*ratio;canvas.height=h*ratio;ctx?.setTransform(ratio,0,0,ratio,0,0);
    const mobile=matchMedia('(max-width:700px) and (orientation:portrait)').matches;
    cx=w*(mobile? .5:.687);cy=h*(mobile? .57:.429);
    R=mobile?Math.min(w*.36,h*.19):Math.min(w*.219,h*.307);
    pointer=null;tip.hidden=true;schedule();
  }
  function show(i){
    if(!floors[i])return;
    const changed=i!==mode;
    mode=i;const [sub,action,color]=editions[i];
    shell.style.setProperty('--light',color);
    $('folioIndex').textContent='0'+(i+1)+'   /   05     '+sub;
    $('folioTitle').textContent=floors[i].name;
    $('folioLine').textContent=['选一门课，查看今天的学习任务。','按知识点选题，回看上次的作答。','从一个知识点出发，查看它的先修和关联。','打开一本书，接着上次的位置读。','查看学习记录和阅读足迹。'][i];
    $('beginStudy').textContent=action+'　→';
    document.querySelectorAll('#floorLinks a').forEach((a,j)=>a.classList.toggle('preview',i===j));
    if(changed){
      yaw=pitch=idle=0;pointer=null;tip.hidden=true;selected=-1;
      if(!freeze&&!paused)$('folioTitle').animate?.([{opacity:.2,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:330,easing:'ease-out'});
    }
    settling=true;schedule();
  }
  function step(d){show((mode+d+5)%5)}
  $('folioPrev').onclick=()=>step(-1);
  $('folioNext').onclick=()=>step(1);
  function syncPause(){
    pauseButton.textContent=freeze?'继续动画':'暂停动画';
    pauseButton.setAttribute('aria-pressed',String(freeze));previous=0;schedule();
  }
  pauseButton.onclick=()=>{freeze=!freeze;syncPause()};
  reduced.addEventListener('change',()=>{freeze=reduced.matches;syncPause()});
  shell.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaY)<5||e.timeStamp-lastWheel<560)return;
    lastWheel=e.timeStamp;step(Math.sign(e.deltaY));
  },{passive:true});
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||!R)return;
    drag={x:e.offsetX,y:e.offsetY,yaw,pitch};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!e.isPrimary||!R)return;
    if(drag){
      yaw=drag.yaw+(e.offsetX-drag.x)/R*1.4;
      pitch=clamp(drag.pitch+(e.offsetY-drag.y)/R,-1.4,1.4);
    }
    pointer=[e.offsetX,e.offsetY];schedule();
  };
  canvas.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    if(Math.hypot(e.offsetX-drag.x,e.offsetY-drag.y)<7&&Math.hypot(e.offsetX-cx,e.offsetY-cy)<R*1.23)
      window.ZhiliaoPortal.navigate(mode+1);
    drag=null;
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.onpointerleave=()=>{pointer=null;tip.hidden=true;schedule()};
  function dot(x,y,r,color){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=color;ctx.fill();
  }
  function draw(now){
    raf=0;if(!w||!h)return;
    if(!freeze&&!settling&&previous&&now-previous<30){schedule();return}
    const dt=previous?Math.min(60,now-previous):16;previous=now;
    if(!freeze){
      time+=dt*.001;
      if(!drag&&selected<0)idle+=dt*.00015;
    }
    const rgb=editions[mode][2],px=pointer?(pointer[0]-cx)/w:0,py=pointer?(pointer[1]-cy)/h:0;
    ctx.clearRect(0,0,w,h);
    for(const [u,v,k] of sky)dot(u*w-px*k*16,v*h-py*k*16,k,'rgba(220,238,255,'+(.2+.18*sin(time+u*32))+')');
    ctx.save();ctx.translate(cx,cy);
    const glow=ctx.createRadialGradient(0,0,0,0,0,R*1.42);
    glow.addColorStop(0,tone(rgb,.15));glow.addColorStop(.7,tone(rgb,.07));glow.addColorStop(1,tone(rgb,0));
    ctx.fillStyle=glow;ctx.fillRect(-2*R,-2*R,4*R,4*R);
    // Thin orbit ribbons, drawn in batches to avoid a full particle simulation.
    for(let j=0;j<3;j++){
      ctx.save();ctx.rotate(-.38+j*.34+.13*sin(time*.31+j+mode));
      const a=R*(1.25+j*.06),b=R*(.27+j*.17+.07*sin(time*.38+j));
      ctx.beginPath();ctx.ellipse(0,0,a,b,0,0,tau);ctx.strokeStyle=tone(rgb,.22);ctx.lineWidth=.8;ctx.stroke();
      for(let k=0;k<80;k++){
        const t=time*(.42+j*.08)+j*2.2-k*.004;
        dot(a*cos(t),b*sin(t),k===0?2.7:1,tone(rgb,.9-k/90));
      }
      ctx.restore();
    }
    const a=yaw+(mode===0?idle:.26*sin(idle*2)),b=pitch+.12*sin(idle*2);
    const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
    // Fine meridians trace the globe without adding any selectable nodes.
    if(mode===0){
      for(let m=0;m<28;m++){
        const az=m*tau/28+a;
        for(let k=0;k<76;k++){
          const lat=(k+.5)*Math.PI/76, l=sin(lat), y=cos(lat);
          const d=l*sin(az),z=y*sb+d*cb;
          const scale=R*(1+.016*sin(lat*12+az*3-time*2))/(1-z*.115);
          const crest=Math.pow(.5+.5*cos(lat*7-time*1.6+az*2),8);
          ctx.fillStyle=palette[mode][Math.round((17+13*z+crest*38)*(freeze?1:Math.min(1,time*2+.15)))];
          ctx.fillRect(l*cos(az)*scale,(y*cb-d*sb)*scale,1+crest,1+crest);
        }
      }
    }
    let nearest=19*19;selected=-1;settling=false;
    for(let i=0;i<points.length;i++){
      const pt=points[i],dest=shapes[mode][i];
      for(let k=0;k<3;k++){
        const delta=dest[k]-pt[k];pt[k]+=freeze?delta:delta*(1-Math.exp(-dt/175));
        if(!freeze&&Math.abs(delta)>.012)settling=true;
      }
      const [x,y,z]=pt,depth=z*ca-x*sa,zz=y*sb+depth*cb;
      const scale=R/(1-zz*.115),p=screen[i];
      p[0]=(x*ca+z*sa)*scale;p[1]=(y*cb-depth*sb)*scale;p[2]=zz;
      if(pointer&&!drag){
        const dist=(p[0]+cx-pointer[0])**2+(p[1]+cy-pointer[1])**2;
        if(dist<nearest){nearest=dist;selected=i}
      }
    }
    // Fine points are decorative. Only catalogue entries have labels and links.
    ctx.fillStyle=tone(rgb,.4);
    for(let i=0;i<screen.length;i++){
      const [x,y,z]=screen[i],next=screen[(i+(mode===0?13:1))%screen.length];
      for(let j=0;j<21;j++){
        const f=j/21,phi=i*37+j*4.6+time*.45;
        const scatter=(mode===4?11:5)*sin(j*9.3);
        ctx.fillRect(x+(next[0]-x)*f+cos(phi)*scatter,y+(next[1]-y)*f+sin(phi)*scatter,1.1+z*.42,1.1+z*.42);
      }
    }
    for(const [i,j] of edges){
      const p=screen[i],q=screen[j],hot=selected===i||selected===j;
      ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);
      ctx.strokeStyle=tone(rgb,hot? .95:mode===2? .26:.105);ctx.lineWidth=hot?1.6:.7;ctx.stroke();
    }
    for(let i=0;i<screen.length;i++){
      const [x,y,z]=screen[i],r=2.3+z*.93,hot=i===selected;
      dot(x,y,hot?15:r*2.6,tone(rgb,hot? .26:.105));
      dot(x,y,hot?5:r,hot?'#fff1ba':tone(rgb,.76+z*.18));
    }
    ctx.restore();
    tip.hidden=selected<0;
    if(selected>=0){
      const p=screen[selected];
      tip.textContent=nodes[selected].name;
      tip.style.left=clamp(cx+p[0],95,w-95)+'px';
      tip.style.top=Math.max(50,cy+p[1]-17)+'px';
    }
    if(!freeze)schedule();
  }
  $('atlasCount').textContent=nodes.length?nodes.length+' 个知识点　·　'+edges.length+' 条关系':'知了数字图书馆';
  new ResizeObserver(resize).observe(canvas);
  resize();show(0);syncPause();
  return {get current(){return mode+1},overview(){show(mode)},select(id){show(id-1)},
    highlight(id){if(id)show(id-1)},pause(value){
      paused=value;previous=0;pointer=null;drag=null;tip.hidden=true;
      if(value){cancelAnimationFrame(raf);raf=0}else schedule();
    }};
};
