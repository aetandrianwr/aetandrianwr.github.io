/* A lightweight, local rigid-square playground. No network or runtime dependencies.
 * Positions are pixels, velocities pixels/second, angles radians. The collision
 * solver uses oriented rectangles, normal impulses and friction. */
(() => {
  const arena = document.querySelector('#project-arena');
  const dialog = document.querySelector('#project-dialog');
  const content = document.querySelector('#project-content');
  if (!arena || !dialog || !content) return;
  const tiles = [...arena.querySelectorAll('.project-tile')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 767px)');
  let opener;
  function openProject(tile) {
    const template = document.getElementById(`project-${tile.dataset.project}`);
    if (!template || dialog.open) return;
    opener = tile;
    content.replaceChildren(template.content.cloneNode(true));
    dialog.showModal();
    content.querySelector('.project-close').focus({preventScroll:true});
  }
  content.addEventListener('click', e => { if (e.target.closest('.project-close')) dialog.close(); });
  dialog.addEventListener('close', () => opener?.focus({preventScroll:true}));

  const V = (x=0,y=0) => ({x,y});
  const add = (a,b) => V(a.x+b.x,a.y+b.y);
  const sub = (a,b) => V(a.x-b.x,a.y-b.y);
  const mul = (a,s) => V(a.x*s,a.y*s);
  const dot = (a,b) => a.x*b.x+a.y*b.y;
  const cross = (a,b) => a.x*b.y-a.y*b.x;
  const spin = (w,r) => V(-w*r.y,w*r.x);
  const magnitude = a => Math.hypot(a.x,a.y);
  const clamp = (n,lo,hi) => Math.min(hi,Math.max(lo,n));
  const rotate = (a,t) => V(a.x*Math.cos(t)-a.y*Math.sin(t),a.x*Math.sin(t)+a.y*Math.cos(t));
  const limit = (a,max) => magnitude(a)>max ? mul(a,max/magnitude(a)) : a;
  let W=0,H=0,size=0,active=false,initialized=false,drag=null,frame=0,last=0,accumulator=0;
  const bodies = tiles.map(el => ({el,p:V(),v:V(),a:0,w:0}));
  const axes = b => [V(Math.cos(b.a),Math.sin(b.a)),V(-Math.sin(b.a),Math.cos(b.a))];
  const radius = (b,n) => { const [u,v]=axes(b); return size*.5*(Math.abs(dot(n,u))+Math.abs(dot(n,v))); };
  const vertices = b => [V(-size/2,-size/2),V(size/2,-size/2),V(size/2,size/2),V(-size/2,size/2)].map(v=>add(b.p,rotate(v,b.a)));
  // The middle of the support face is a stable contact point for flat tiles.
  function support(b,n) {
    const vs=vertices(b), max=Math.max(...vs.map(v=>dot(v,n)));
    const edge=vs.filter(v=>max-dot(v,n)<1.2);
    return mul(edge.reduce(add,V()),1/edge.length);
  }
  function collision(a,b) {
    const delta=sub(b.p,a.p);
    let depth=Infinity,normal;
    for(const axis of [...axes(a),...axes(b)]) {
      const d=dot(delta,axis), overlap=radius(a,axis)+radius(b,axis)-Math.abs(d);
      if(overlap<=0) return;
      if(overlap<depth){depth=overlap;normal=mul(axis,d<0?-1:1);}
    }
    // Approximate contact along the overlapping support faces, with stable
    // tangential coordinates for aligned blocks and corners.
    const tangent=V(-normal.y,normal.x);
    const ar=radius(a,tangent),br=radius(b,tangent),at=dot(a.p,tangent),bt=dot(b.p,tangent);
    const tc=(Math.max(at-ar,bt-br)+Math.min(at+ar,bt+br))/2;
    const nc=(dot(a.p,normal)+radius(a,normal)+dot(b.p,normal)-radius(b,normal))/2;
    const sA=support(a,normal),sB=support(b,mul(normal,-1));
    const point=add(mul(normal,nc),mul(tangent,clamp((dot(sA,tangent)+dot(sB,tangent)+tc)/3,Math.max(at-ar,bt-br),Math.min(at+ar,bt+br))));
    solve(a,b,normal,depth,point);
  }
  function solve(a,b,n,depth,point) {
    const invI=6/(size*size),total=b?2:1;
    const correction=mul(n,Math.max(depth-.02,0)*.76/total);
    a.p=sub(a.p,correction); if(b) b.p=add(b.p,correction);
    const ra=sub(point,a.p),rb=b?sub(point,b.p):V();
    const relative=()=>sub(b?add(b.v,spin(b.w,rb)):V(),add(a.v,spin(a.w,ra)));
    const speed=dot(relative(),n);
    if(speed>=0) return;
    const restitution=speed < -100 ? .34 : 0;
    const denom=axis=>total+invI*(cross(ra,axis)**2+(b?cross(rb,axis)**2:0));
    const impulse=-(1+restitution)*speed/denom(n);
    const apply=(axis,j)=>{
      const force=mul(axis,j);
      a.v=sub(a.v,force); a.w-=cross(ra,force)*invI;
      if(b){b.v=add(b.v,force);b.w+=cross(rb,force)*invI;}
    };
    apply(n,impulse);
    const tangent=V(-n.y,n.x);
    const friction=clamp(-dot(relative(),tangent)/denom(tangent),-.55*impulse,.55*impulse);
    apply(tangent,friction);
  }
  const walls=()=>[[V(-1,0),0],[V(1,0),W],[V(0,-1),0],[V(0,1),H]];
  function wallCollisions(b) {
    for(const [n,boundary] of walls()){
      const depth=dot(b.p,n)+radius(b,n)-boundary;
      if(depth>0)solve(b,null,n,depth,support(b,n));
    }
  }
  function confine(b) {
    // A final containment pass also handles a viewport resize mid-throw.
    const rx=radius(b,V(1,0)),ry=radius(b,V(0,1));
    b.p.x=clamp(b.p.x,rx,W-rx); b.p.y=clamp(b.p.y,ry,H-ry);
  }
  function paint() {
    for(const b of bodies) b.el.style.transform=`translate3d(${(b.p.x-size/2).toFixed(3)}px,${(b.p.y-size/2).toFixed(3)}px,0) rotate(${b.a.toFixed(5)}rad)`;
  }
  const dt=1/120;
  function simulate() {
    for(const b of bodies){
      b.v.y+=1300*dt;
      if(drag?.body===b){
        const arm=rotate(drag.anchor,b.a);
        const at=add(b.p,arm);
        const velocity=add(b.v,spin(b.w,arm));
        const force=limit(sub(mul(sub(drag.target,at),145),mul(velocity,19)),10000);
        b.v=add(b.v,mul(force,dt)); b.w+=cross(arm,force)*6/(size*size)*dt;
      }
      b.v=limit(mul(b.v,.998),2000); b.w=clamp(b.w*.996,-12,12);
      b.p=add(b.p,mul(b.v,dt)); b.a+=b.w*dt;
    }
    for(let i=0;i<5;i++){
      for(let j=0;j<bodies.length;j++){
        for(let k=j+1;k<bodies.length;k++)collision(bodies[j],bodies[k]);
        wallCollisions(bodies[j]);
      }
    }
    for(const b of bodies) confine(b);
  }
  function animate(now){
    if(!active){frame=0;return;}
    // Pause during modal reading or navigation; resume without a time jump.
    if(dialog.open || document.hidden || document.body.classList.contains('menu-open')) {last=now;accumulator=0;}
    else {
      accumulator+=Math.min(.045,Math.max(0,(now-last)/1000)); last=now;
      while(accumulator>=dt){simulate();accumulator-=dt;}
      paint();
    }
    frame=requestAnimationFrame(animate);
  }
  function cancelDrag(){
    if(!drag)return;
    const {body,id}=drag; drag=null;
    body.el.classList.remove('is-grabbed');
    if(body.el.hasPointerCapture(id))body.el.releasePointerCapture(id);
  }
  function resize(){
    const oldW=W,oldH=H,oldSize=size;
    W=arena.clientWidth; H=arena.clientHeight;
    const preferred=small.matches?100:200;
    const next=Math.floor(Math.min(preferred,W/2,H/2,Math.sqrt(W*H/Math.max(1,bodies.length)*.45)));
    const enable=!reduced.matches && next>=64 && bodies.length<=32;
    arena.style.setProperty('--tile-size',`${enable?next:Math.min(preferred,Math.max(80,W-30))}px`);
    arena.classList.toggle('physics-active',enable);arena.classList.toggle('static-mode',!enable);
    cancelDrag();
    if(!enable){active=false;initialized=false;cancelAnimationFrame(frame);frame=0;for(const b of bodies)b.el.style.removeProperty('transform');return;}
    size=next;
    if(!initialized){
      const cols=Math.max(1,Math.min(bodies.length,Math.floor(W/(size*1.13)),4));
      bodies.forEach((b,i)=>{
        const count=Math.min(cols,bodies.length-Math.floor(i/cols)*cols);
        b.p=V(W/2+(i%cols-(count-1)/2)*size*1.04+(Math.random()-.5)*size*.12,Math.min(H-size/2,size*.75+Math.floor(i/cols)*size*1.05+Math.random()*size*.24));
        b.v=V((Math.random()-.5)*50,0);b.a=(Math.random()-.5)*.24;b.w=(Math.random()-.5)*.3;confine(b);
      });
      initialized=true;
    }else{
      for(const b of bodies){
        b.p=V(b.p.x*W/Math.max(oldW,1),b.p.y*H/Math.max(oldH,1));
        b.v=mul(b.v,size/Math.max(oldSize,1));confine(b);
      }
    }
    active=true;paint();
    if(!frame){last=performance.now();accumulator=0;frame=requestAnimationFrame(animate);}
  }
  function position(e){const r=arena.getBoundingClientRect();return V(e.clientX-r.left,e.clientY-r.top);}
  for(const b of bodies){
    b.el.addEventListener('click',e=>{if(!active || e.detail===0)openProject(b.el);});
    b.el.addEventListener('pointerdown',e=>{
      if(!active||drag||e.button!==0||!e.isPrimary)return;
      const p=position(e);drag={body:b,id:e.pointerId,start:p,target:p,anchor:rotate(sub(p,b.p),-b.a),maxDistance:0,previous:p,time:e.timeStamp,velocity:V()};
      b.el.setPointerCapture(e.pointerId);b.el.classList.add('is-grabbed');
    });
    b.el.addEventListener('pointermove',e=>{
      if(drag?.body!==b||drag.id!==e.pointerId)return;
      const p=position(e),elapsed=Math.max(8,e.timeStamp-drag.time)/1000;
      drag.velocity=limit(mul(sub(p,drag.previous),1/elapsed),1500);
      drag.previous=p;drag.time=e.timeStamp;drag.target=p;drag.maxDistance=Math.max(drag.maxDistance,magnitude(sub(p,drag.start)));
    });
    b.el.addEventListener('pointerup',e=>{
      if(drag?.body!==b||drag.id!==e.pointerId)return;
      const d=drag;const moved=Math.max(d.maxDistance,magnitude(sub(position(e),d.start)));
      if(moved>=5 && e.timeStamp-d.time<100)b.v=limit(add(mul(b.v,.65),mul(d.velocity,.55)),1800);
      cancelDrag();
      if(moved<5)openProject(b.el);
    });
    b.el.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId)cancelDrag();});
    b.el.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)cancelDrag();});
  }
  // Recompute boundaries on orientation, font loading or viewport changes.
  const observer=new ResizeObserver(()=>resize());observer.observe(arena);
  reduced.addEventListener('change',resize); small.addEventListener('change',resize);
  resize();
})();
