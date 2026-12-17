/* Retained world coordinates, perspective camera, single batched canvas. */
window.ZhiliaoMemoryScene=function(host,nodes,buttons,pick,reduced){
  const canvas=document.createElement('canvas'),tip=document.createElement('output');
  canvas.setAttribute('aria-label','拖动旋转，滚轮或双指缩放，双击聚焦。也可使用右侧知识点选择框。');
  host.prepend(canvas);host.append(tip);
  const ctx=canvas.getContext('2d'),tau=2*Math.PI;
  const points=new Map(),world=[],touches=new Map();
  let lastTap,birthDuration=1200;
  let yaw=-.24,pitch=.24,zoom=1,center=[0,0,0],target=null,w=0,h=0,frame=0,visible=false,dead=false;
  let marked=new Set(),pulse=new Set(),hits=[],stars=[],lines=[],selected,chosen,active=new Set(),fresh=new Set(),intro=0,start=0,press,moved=false;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function hash(s){let v=2166136261;for(let i=0;i<s.length;i++)v=Math.imul(v^s.charCodeAt(i),16777619);return (v>>>0)/4294967296}
  // Split, tapered ellipsoids. Contour strokes are guides, never event dots or edges.
  function surface(side,t,a,r=1){
    const q=Math.sqrt(Math.max(0,1-t*t)),fold=1+.045*Math.sin(5*a+7*t)+.024*Math.cos(13*t-3*a);
    return [side*(.055+q*.47*(1+r*Math.cos(a))*fold),.72*t+.05*Math.sin(4*a)*q,.72*r*q*Math.sin(a)*fold];
  }
  for(let i=0;i<nodes.length;i++){
    const j=i%42,t=(Math.floor(j/7)-2.5)/3+.07*Math.sin(j*9);
    const p=surface(i<42?-1:1,t,j*2.39996,.62+.36*hash(nodes[i].id));
    world.push(p);points.set(nodes[i].id,p);
  }
  const guides=[],geometry=new WeakMap();
  for(const side of [-1,1])for(let i=0;i<13;i++)
    guides.push(Array.from({length:49},(_,j)=>surface(side,Math.cos(j*Math.PI/48),i*tau/13+.23*Math.sin(j*.37+i))));
  // Contours follow the hemispheres. They carry no events or semantic links.
  for(const side of [-1,1])for(let i=1;i<12;i++){
    const t=i/6-1;
    guides.push(Array.from({length:65},(_,j)=>{
      const a=tau*j/64;
      return surface(side,t+.052*Math.sin(4*a+t*8)+.027*Math.cos(7*a),a,.99);
    }));
  }
  function render(now){
    frame=0;if(!visible||dead||document.hidden||!host.isConnected)return;
    if(!intro)intro=now;
    if(!start)start=now;
    const entry=reduced.checked?1:Math.min(1,(now-intro)/720);
    const birth=reduced.checked?1:Math.min(1,(now-start)/birthDuration);
    if(target){
      const f=reduced.checked?1:.16;
      center=center.map((x,i)=>x+(target.p[i]-x)*f);zoom+=(target.z-zoom)*f;
      yaw+=(target.y-yaw)*f;pitch+=(target.x-pitch)*f;
      if(Math.abs(zoom-target.z)+Math.abs(yaw-target.y)+Math.abs(pitch-target.x)+Math.hypot(...center.map((x,i)=>target.p[i]-x))<.002)target=null;
    }
    const a=yaw-.35*(1-entry)**2,b=pitch,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    const scale=Math.min(w*.43,h*.55)*zoom*(.88+.12*entry);
    function project(p){
      const x=p[0]-center[0],y=p[1]-center[1],z=p[2]-center[2],d=z*ca-x*sa;
      const s=scale*4/(4-d*cb-y*sb);
      return [w/2+(x*ca+z*sa)*s,h/2+(y*cb-d*sb)*s,s/scale];
    }
    ctx.clearRect(0,0,w,h);
    function stroke(path,color,width){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
      for(const p of path)ctx.lineTo(p[0],p[1]);ctx.stroke();
    }
    for(const path of guides){
      const projected=path.map(project);
      for(let i=0;i<projected.length-1;i+=8){
        const depth=projected[i+4][2];
        const alpha=clamp(.075+(depth-1)*.42,.018,.25);
        stroke(projected.slice(i,i+9),'rgba(157,211,193,'+alpha+')',depth*.83);
      }
    }
    const screen=new Map();
    for(const [id,p] of points)screen.set(id,project(p));
    // Only active registry edges get a fibre and a travelling highlight.
    for(const [u,v,type] of lines){
      const left=points.get(u),right=points.get(v),seed=hash(u+'|'+v);
      const reach=Math.min(.32,Math.hypot(...left.map((x,i)=>x-right[i]))*.28);
      const bend=[Math.cos(seed*tau),-.75,Math.sin(seed*tau)];
      const control=project(left.map((x,i)=>(x+right[i])/2+bend[i]*reach));
      const a=screen.get(u),b=screen.get(v),accent=selected===u||selected===v;
      const color=type==='先修'?'#91e0cd':'#e8bf80';
      const flowing=birth<1&&(pulse.has(u)||pulse.has(v));
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(control[0],control[1],b[0],b[1]);
      if(accent||flowing){ctx.strokeStyle=color+'1a';ctx.lineWidth=5;ctx.stroke()}
      ctx.strokeStyle=color+(accent||flowing?'cc':'58');ctx.lineWidth=accent?1.55:.9;ctx.stroke();
      if(flowing){
        const t=pulse.has(u)?birth:1-birth;
        const at=i=>(1-t)**2*a[i]+2*t*(1-t)*control[i]+t*t*b[i];
        dot(at(0),at(1),4,color+'40');dot(at(0),at(1),1.7,'#fff8da');
      }
    }
    function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()}
    hits=[];
    nodes.forEach((n,i)=>{
      const [x,y,s]=screen.get(n.id),b=buttons[i],on=active.has(n.id);
      b.style.transform='translate('+x+'px,'+y+'px)';b.style.opacity=b.disabled?.08:on?1:.42;
      b.style.zIndex=String(Math.round(s*100));b.hidden=x<0||y<0||x>w||y>h;
      if(b.disabled)return;
      const r=(on?4.2:2.3)*s;
      ctx.globalAlpha=clamp(.8+(s-1)*1.5,.36,1);
      if(birth<1&&pulse.has(n.id))dot(x,y,10+22*birth,'rgba(154,255,216,'+(.3*Math.sin(birth*Math.PI))+')');
      if(on||n.id===selected){
        const halo=ctx.createRadialGradient(x,y,0,x,y,28*s);
        halo.addColorStop(0,n.id===selected?'#ffd28e77':'#76e5c343');halo.addColorStop(1,'#76e5c300');
        dot(x,y,28*s,halo);
      }
      if(marked.has(n.id)){
        ctx.beginPath();ctx.arc(x,y,r+8,0,tau);ctx.strokeStyle='#f1b56b';ctx.lineWidth=1.8;ctx.stroke();
      }
      dot(x,y,r,n.id===selected?'#ffe7aa':on?'#94e0c4':'#859e96');
      ctx.globalAlpha=1;hits.push({x,y,n,label:n.name});
    });
    const dense=stars.length>500,batches=new Map();
    for(const star of stars){
      const {p,m,id}=star,f=fresh.has(m.memory_id)?(1-birth)**3:0;
      const [x,y,s]=project(f?p.map((v,i)=>v+f*star.fly[i]):p);
      if(x<0||y<0||x>w||y>h)continue;
      const c=star.color,r=(chosen===m?5:2.7)*s;
      if(stars.length<500||chosen===m){
        const [cx,cy]=screen.get(id),curve=.18;
        ctx.beginPath();ctx.moveTo(cx,cy);
        ctx.quadraticCurveTo((cx+x)/2+(y-cy)*curve,(cy+y)/2-(x-cx)*curve,x,y);
        ctx.strokeStyle=c+(chosen===m?'de':'55');ctx.lineWidth=chosen===m?1.6:.85;ctx.stroke();
      }
      if(dense&&chosen!==m){
        if(!batches.has(c))batches.set(c,new Path2D());
        const path=batches.get(c);path.moveTo(x+r,y);path.arc(x,y,r,0,tau);
      }else{
        ctx.globalAlpha=clamp(.8+(s-1)*1.8,.35,1);
        dot(x,y,r+3+f*8,c+'33');dot(x,y,r,c);
        if(chosen===m||fresh.has(m.memory_id)&&birth<1)dot(x,y,r*.55,'#fffbe1');
        ctx.globalAlpha=1;
      }
      hits.push({x,y,m,id,label:star.label});
    }
    for(const [color,path] of batches){ctx.fillStyle=color;ctx.fill(path)}
    if(target||entry<1||birth<1&&fresh.size)draw();
  }
  function draw(){if(!frame&&!dead&&visible)frame=requestAnimationFrame(render)}
  const resize=new ResizeObserver(()=>{
    w=host.clientWidth;h=host.clientHeight;const ratio=Math.min(1.6,devicePixelRatio||1);
    canvas.width=w*ratio;canvas.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);draw();
  });
  resize.observe(host);
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)draw()});io.observe(host);
  const resume=()=>{if(!document.hidden)draw()};document.addEventListener('visibilitychange',resume);
  function hit(e){
    const rect=host.getBoundingClientRect();let closest=e.pointerType==='touch'?19:11,out;
    for(const item of hits){
      const d=Math.hypot(item.x-e.clientX+rect.left,item.y-e.clientY+rect.top);
      if(d<=closest){out=item;closest=d}
    }
    return out;
  }
  function distance(){const [a,b]=touches.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
  host.onpointerdown=e=>{
    host.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);target=null;tip.hidden=true;
    if(touches.size===1){press=e;moved=false}else moved=true;
  };
  host.onpointermove=e=>{
    const old=touches.get(e.pointerId);
    if(!old){
      const item=hit(e);tip.hidden=!item;if(item)tip.textContent=item.label;return;
    }
    if(touches.size===2){
      const d=distance();touches.set(e.pointerId,e);zoom=clamp(zoom*distance()/Math.max(1,d),.55,6);
    }else{
      if(Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>4)moved=true;
      if(moved){yaw+=(e.clientX-old.clientX)*.009;pitch=clamp(pitch-(e.clientY-old.clientY)*.009,-1.55,1.55)}
      touches.set(e.pointerId,e);
    }
    draw();
  };
  host.onpointerleave=()=>tip.hidden=true;
  host.onpointercancel=e=>{touches.delete(e.pointerId);moved=true};
  host.onpointerup=e=>{
    if(!touches.delete(e.pointerId)||moved)return;
    const item=hit(e);
    if(item){
      const id=item.n?.id||item.id;
      pick(id,item.m);
      if(e.pointerType==='touch'&&lastTap?.id===id&&e.timeStamp-lastTap.time<350)focus(id);
      lastTap={id,time:e.timeStamp};
    }
  };
  host.ondblclick=e=>{const item=hit(e);if(item)focus(item.n?.id||item.id)};
  host.onwheel=e=>{e.preventDefault();target=null;zoom=clamp(zoom*Math.exp(-e.deltaY*.0013),.55,6);draw()};
  function focus(id){
    target=id?{p:points.get(id),z:3,y:yaw,x:pitch}:{p:[0,0,0],z:1,y:-.24,x:.24};draw();
  }
  return {focus,draw,mark(ids){marked=ids;draw()},select(id,m){selected=id;chosen=m;draw()},
    set(events,domain,newIds,duration=1200){
      birthDuration=duration;
      tip.hidden=true;fresh=newIds;start=0;
      active=new Set(events.flatMap(e=>e.knowledge_ids.filter(id=>domain.has(id))));
      lines=ZhiliaoMemory.edges.filter(([u,v])=>active.has(u)&&active.has(v));
      pulse=new Set(events.filter(m=>fresh.has(m.memory_id)).flatMap(m=>m.knowledge_ids));
      stars=events.slice(-2400).map(m=>{
        const id=m.knowledge_ids.find(k=>domain.has(k)),key=m.memory_id;
        const cached=geometry.get(m);
        if(cached?.id===id)return cached;
        const a=tau*hash(key),r=.085+.16*hash('r'+key),t=hash('z'+key)*2-1,q=Math.sqrt(1-t*t);
        const fly=[q*Math.cos(a),q*Math.sin(a),t];
        const star={m,id,fly,p:points.get(id).map((v,i)=>v+r*fly[i]),label:m.memory_type+' · '+new Date(m.created_at).toLocaleDateString(),
          color:{practice:'#f4c587',notes:'#a6c8ff',books:'#a6c8ff',learning:'#a5ffdb'}[m.source_type]};
        geometry.set(m,star);return star;
      });draw();
    },
    dispose(){dead=true;cancelAnimationFrame(frame);io.disconnect();resize.disconnect();document.removeEventListener('visibilitychange',resume)}
  };
};
