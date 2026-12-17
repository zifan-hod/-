// The five spreads are previews. Only the portal commits a route.
window.createFolio = (canvas, floors) => {
  const $ = id => document.getElementById(id);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const spreads = [
    ['从一页开始','选一门课，把今天的学习排进计划。','#b6d7cb','#204e46','#eaa04e'],
    ['试着解一道题','动手写下答案，再回看每一步。','#f1d5a5','#875739','#e87843'],
    ['知识自有脉络','沿着先修关系，找到相连的知识点。','#bdd4e4','#28516b','#f4ab65'],
    ['读到心动处','打开书架，留下一段摘录和自己的想法。','#ebc6b6','#785056','#e77854'],
    ['回望来时路','在学习档案里，回放自己的知识记忆。','#cecbe2','#434364','#efad68']
  ];
  let index=0, position=0, x=0,y=0,tx=0,ty=0, paused=false,frame=0,w,h,portrait;
  const copy=document.querySelector('.folio-copy');
  function show(n){
    if(!floors[n])return;
    const changed=n!==index;
    index=n;
    $('folioIndex').textContent='0'+(n+1)+'  /  05　 '+floors[n].name;
    $('folioTitle').textContent=spreads[n][0];
    $('folioLine').textContent=spreads[n][1];
    $('beginStudy').textContent='进入'+floors[n].name+'　↗';
    document.querySelectorAll('#floorLinks a').forEach((el,i)=>el.classList.toggle('preview',i===n));
    if(changed&&!reduced.matches)copy.animate?.([{opacity:.35,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:320});
    request();
  }
  function step(d){show((index+d+5)%5)}
  $('folioPrev').onclick=()=>step(-1);
  $('folioNext').onclick=()=>step(1);
  let last=-Infinity,start;
  canvas.parentElement.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaY)<4||e.timeStamp-last<540)return;
    last=e.timeStamp;step(Math.sign(e.deltaY));
  },{passive:true});
  canvas.onpointerdown=e=>{start=e.clientY;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointerup=e=>{if(Math.abs(start-e.clientY)>38)step(Math.sign(start-e.clientY))};
  canvas.onpointermove=e=>{tx=e.offsetX/w-.5;ty=e.offsetY/h-.5;request()};
  canvas.onpointerleave=()=>{tx=ty=0;request()};
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    portrait=w<=680&&h+50>w;
    const d=Math.min(devicePixelRatio,1.6);
    canvas.width=w*d;canvas.height=h*d;ctx?.setTransform(d,0,0,d,0,0);
    request();
  }
  function request(){if(ctx&&!paused&&!frame)frame=requestAnimationFrame(draw)}
  function draw(){
    frame=0;
    if(!w||!h)return;
    const still=reduced.matches;
    position+= (index-position)*(still?1:.095);
    x=still?0:x+(tx-x)*.09;y=still?0:y+(ty-y)*.09;
    const [,,sky,ink,sun]=spreads[index],p=position;
    const cx=w*(portrait?.5:.715),cy=h*(portrait?.645:.49);
    const size=Math.min(w*(portrait?.44:.25),h*(portrait?.32:.48));
    ctx.fillStyle='#faf7ec';ctx.fillRect(0,0,w,h);
    const wash=ctx.createRadialGradient(cx,cy,0,cx,cy,size*2);
    wash.addColorStop(0,sky);wash.addColorStop(1,'#faf7ec');
    ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(cx+x*18,cy+y*12);ctx.scale(size,size);
    ctx.fillStyle=sun;ctx.beginPath();ctx.arc(.23*Math.cos(p*1.7),-.43+.08*Math.sin(p),.34,0,7);ctx.fill();
    // Layered ridges, with a different parallax distance for each plane.
    ctx.fillStyle=ink;
    for(let l=0;l<5;l++){
      ctx.beginPath();ctx.moveTo(-4,3);
      for(let i=-400;i<=400;i++){
        const u=i/100,t=u+p*.31+l*3+x*.04*l;
        const v=.08+l*.16+.19*Math.sin(t*4)+.065*Math.cos(t*11)+.022*Math.sin(t*31)+.007*Math.sin(t*117)+y*.035*l;
        ctx.lineTo(u,v+Math.max(0,-u-.44)*.42);
      }
      ctx.lineTo(4,3);ctx.globalAlpha=.12+l*.085;ctx.fill();
    }
    ctx.globalAlpha=1;
    ctx.translate(x*.135,y*.1);ctx.rotate(-.09+x*.08+.06*Math.sin(p*2));
    // Curved leaves radiating from the spine of an open volume.
    function leaf(side,a,fill,lift=0){
      ctx.save();ctx.scale(side,1);ctx.beginPath();ctx.moveTo(0,.38+a);
      ctx.bezierCurveTo(.25,.06+a-lift,.54,.23+a-lift,.96,.04+a-lift);
      ctx.lineTo(.77,-.39+a-lift);
      ctx.bezierCurveTo(.42,-.24+a-lift,.21,-.41+a-lift,0,-.09+a);
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#785b3c60';ctx.lineWidth=.0025;ctx.stroke();ctx.restore();
    }
    for(const side of [-1,1]){
      leaf(side,.135,ink);
      for(let i=10;i>=0;i--)leaf(side,i*.011,i%2?'#ebd8b3':'#fff9e9',.04*(1-i/10));
      ctx.save();ctx.scale(side,1);ctx.strokeStyle='#75593555';ctx.lineWidth=.004;
      for(let j=0;j<11;j++){
        const v=j*.029;
        ctx.beginPath();ctx.moveTo(.08,-.126+v);ctx.bezierCurveTo(.27,-.32+v,.43,-.2+v,.70+v*.36,-.31+v);ctx.stroke();
      }
      ctx.restore();
    }
    const turn=Math.PI*(p%1);
    if(Math.sin(turn)>.015)leaf(Math.cos(turn),0,'#fffbed',.05+.58*Math.sin(turn));
    ctx.restore();
    if(!still&&(Math.abs(index-p)>.001||Math.abs(x-tx)+Math.abs(y-ty)>.002))request();
  }
  new ResizeObserver(resize).observe(canvas);
  reduced.addEventListener('change',request);
  resize();show(0);
  return {
    get current(){return index+1},
    overview(){show(index)},
    highlight(id){if(id)show(Number(id)-1)},
    select(id){show(Number(id)-1)},
    pause(value){paused=value;if(value){cancelAnimationFrame(frame);frame=0}else request()}
  };
};
