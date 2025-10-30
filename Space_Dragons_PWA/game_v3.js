
// Space Dragons Royale — v3 (Enhanced visuals & polish)
// - Menu & screens
// - Parallax starfield with subtle nebula / noise texture
// - Particle system for impacts, fire, and ambient drift
// - Improved unit animations, smooth motion, bounce, and depth layering
// - Save progress in localStorage (public demo-ready)

/* Utility functions */
function rand(a,b){ return Math.random()*(b-a)+a; }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }

/* Canvas setup */
const bgCanvas = document.getElementById('bg-canvas');
const canvas = document.getElementById('board');
const fxCanvas = document.getElementById('fx');
const bgCtx = bgCanvas.getContext('2d');
const ctx = canvas.getContext('2d');
const fx = fxCanvas.getContext('2d');

function fitCanvas(c){
  const rect = c.getBoundingClientRect();
  c.width = Math.floor(rect.width);
  c.height = Math.floor(rect.height);
}
function fitAll(){
  fitCanvas(bgCanvas);
  fitCanvas(canvas);
  fitCanvas(fxCanvas);
}
window.addEventListener('resize', fitAll);
fitAll();

/* Starfield & parallax layers */
const stars = [];
for(let i=0;i<160;i++){
  stars.push({x:rand(0,bgCanvas.width), y:rand(0,bgCanvas.height), z:rand(0.2,1), r:rand(0.3,1.6)});
}

const nebula = [];
for(let i=0;i<30;i++) nebula.push({x:rand(0,bgCanvas.width), y:rand(0,bgCanvas.height), s:rand(80,220), a:rand(0.06,0.18)});

/* Particle system */
const particles = [];
function spawnParticle(x,y,color,life=0.6,dx=0,dy=0,size=4){
  particles.push({x,y,dx,dy,size,color,life,age:0,alpha:1});
}

/* UI */
const elixirSpan = document.getElementById('elixir');
const timerDiv = document.getElementById('timer');
const aiTowersSpan = document.getElementById('ai-towers');
const coinsSpan = document.getElementById('coins');

/* Progression */
const PROG_KEY = 'space_dragons_royale_progress';
let progress = {coins:0, unlocked:{'drake':true,'goliath':true,'spark':true}};
try{ const raw = localStorage.getItem(PROG_KEY); if(raw) progress = JSON.parse(raw); }catch(e){}
function saveProg(){ localStorage.setItem(PROG_KEY, JSON.stringify(progress)); coinsSpan.innerText = progress.coins; }

/* Cards */
const cardsData = [
  {id:'drake', name:'Solar Drake', cost:3, hp:90, dmg:16, speed:70, color:'#ffb86b', ability:null, desc:'Fast melee dragon', unlock:0},
  {id:'goliath', name:'Orbiter Goliath', cost:6, hp:240, dmg:40, speed:26, color:'#9bd3ff', ability:'shield', desc:'Slow heavy', unlock:0},
  {id:'spark', name:'Plasma Wisp', cost:2, hp:46, dmg:10, speed:100, color:'#ffd6f0', ability:null, desc:'Cheap scout', unlock:0},
  {id:'ember', name:'Emberwyrm', cost:4, hp:130, dmg:20, speed:56, color:'#ff6b6b', ability:'fire', desc:'Breathes flame', unlock:50},
  {id:'glacier', name:'Glacier Drake', cost:4, hp:120, dmg:12, speed:46, color:'#88d1ff', ability:'freeze', desc:'Freezes foes', unlock:60},
  {id:'zephyr', name:'Zephyr Hatchling', cost:1, hp:30, dmg:6, speed:140, color:'#d6ffb8', ability:null, desc:'Lightning fast', unlock:30}
];

let deck = cardsData.filter(c=> progress.unlocked[c.id]).slice(0,4);

/* Game state */
let entities = [], towers = [];
let elixir = 5, maxElixir=10, elixirRegen=1, timer=120, gameOver=false;
let aiTowers=3, playerTowers=3;

/* Lanes */
const lanes = [{y:140},{y:300},{y:460}];

/* Setup towers */
function resetTowers(){
  towers = [];
  const px = [canvas.width*0.18, canvas.width*0.5, canvas.width*0.82];
  px.forEach((x,i)=> towers.push({x, y:canvas.height-40, hp:140, owner:'player', id:'p'+i}));
  px.forEach((x,i)=> towers.push({x, y:40, hp:140, owner:'ai', id:'a'+i}));
}
resetTowers();

/* Menu & screens */
const menuScreen = document.getElementById('menu');
const gameScreen = document.getElementById('game');
const shopModal = document.getElementById('shop');
const helpModal = document.getElementById('help');
document.getElementById('playBtn').addEventListener('click', ()=>{ showScreen('game'); startMatch(); });
document.getElementById('shopBtn').addEventListener('click', ()=> renderShop(), false);
document.getElementById('helpBtn').addEventListener('click', ()=> { helpModal.classList.remove('hidden'); });
document.getElementById('closeHelp').addEventListener('click', ()=> helpModal.classList.add('hidden'));
document.getElementById('closeShop').addEventListener('click', ()=> shopModal.classList.add('hidden'));
document.getElementById('backMenu').addEventListener('click', ()=> showScreen('menu'));

function showScreen(name){
  document.querySelectorAll('.screen').forEach(s=> s.classList.remove('active'));
  if(name==='menu') menuScreen.classList.add('active');
  else if(name==='game') gameScreen.classList.add('active');
}

/* Render cards UI */
const cardsDiv = document.getElementById('cards');
function renderCards(){
  cardsDiv.innerHTML='';
  deck = cardsData.filter(c=> progress.unlocked[c.id]).slice(0,4);
  deck.forEach(c=>{
    const el = document.createElement('div');
    el.className='card';
    el.innerHTML = `<div style="font-weight:700">${c.name}</div><div class="small">${c.desc}</div><div class="coin">${c.cost}</div>`;
    el.addEventListener('click', ()=> attemptPlayCard(c,el));
    c.el = el;
    cardsDiv.appendChild(el);
  });
}
renderCards();

/* Shop */
const shopCardsDiv = document.getElementById('shop-cards');
function renderShop(){
  shopCardsDiv.innerHTML='';
  cardsData.forEach(c=>{
    const sc = document.createElement('div'); sc.className='shop-card';
    sc.innerHTML = `<div style="font-weight:700">${c.name} ${progress.unlocked[c.id]?'(Unlocked)':'Buy: '+c.unlock+' coins'}</div><div class="small">${c.desc}</div>`;
    const btn = document.createElement('button'); btn.style.marginTop='8px';
    if(progress.unlocked[c.id]){ btn.innerText='Owned'; btn.disabled=true; }
    else { btn.innerText='Buy'; btn.onclick = ()=> { if(progress.coins >= c.unlock){ progress.coins -= c.unlock; progress.unlocked[c.id]=true; saveProg(); renderCards(); renderShop(); playFX(880); } else alert('Not enough coins'); }; }
    sc.appendChild(btn); shopCardsDiv.appendChild(sc);
  });
  shopModal.classList.remove('hidden');
}

/* Input & deployment */
let queuedCard = null;
function attemptPlayCard(card, el){
  if(gameOver) return;
  if(elixir < card.cost) return;
  queuedCard = card;
  document.querySelectorAll('.card').forEach(x=> x.classList.remove('selected'));
  el.classList.add('selected');
  canvas.style.cursor='crosshair';
}
canvas.addEventListener('click', (ev)=>{
  if(!queuedCard) return;
  const rect = canvas.getBoundingClientRect();
  const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
  if(my < canvas.height/2){ queuedCard.el.classList.remove('selected'); queuedCard=null; canvas.style.cursor='default'; return; }
  // choose lane nearest
  let laneIndex = 0, best=1e9;
  lanes.forEach((ln,i)=>{ const d=Math.abs(my-ln.y); if(d<best){best=d; laneIndex=i;} });
  spawnUnit('player', queuedCard, laneIndex);
  elixir -= queuedCard.cost; queuedCard.el.classList.remove('selected'); queuedCard=null; canvas.style.cursor='default';
});

/* Spawn units */
function spawnUnit(owner, card, laneIndex){
  const laneY = lanes[laneIndex].y;
  const x = owner==='player' ? 80 : canvas.width-80;
  const unit = {
    id:Math.random().toString(36).slice(2,9), owner, cardId:card.id, hp:card.hp, maxhp:card.hp, dmg:card.dmg, speed:card.speed,
    x, y:laneY, laneIndex, color:card.color, width:38, height:38, ability:card.ability, cooldown:0, shield:0, slowed:0, bob:Math.random()*Math.PI*2, depth: (owner==='player'?0.6:0.4)
  };
  entities.push(unit);
  spawnParticle(unit.x, unit.y, 'rgba(255,220,150,0.85)', 0.6, rand(-20,20), rand(-10,10), 6);
  playFX(600+Math.random()*400);
}

/* AI */
let aiTimer=0, aiElixir=5;
function aiThink(dt){
  aiTimer -= dt;
  if(aiTimer <= 0){
    aiTimer = 0.9 + Math.random()*1.6;
    // pressure evaluation
    const pressure = lanes.map((_,i)=> entities.filter(e=> e.owner==='player' && e.laneIndex===i).length);
    let lane = pressure.indexOf(Math.max(...pressure));
    if(Math.max(...pressure) === 0) lane = Math.floor(Math.random()*lanes.length);
    let choices = cardsData.filter(c=> progress.unlocked[c.id] && c.cost <= Math.max(1, Math.round(aiElixir)));
    if(choices.length===0) choices = cardsData.filter(c=> progress.unlocked[c.id]);
    const pick = choices[Math.floor(Math.random()*choices.length)];
    spawnUnit('ai', pick, lane);
    aiElixir = Math.max(0, aiElixir - pick.cost);
  }
  aiElixir = Math.min(10, aiElixir + 0.8*dt);
}

/* Abilities and combat */
function processAbilities(e, dt){
  if(e.ability === 'shield' && e.shield <= 0 && Math.random()<0.002){ e.shield = 40; playFX(300); }
  if(e.ability === 'fire' && e.cooldown <= 0){ e.cooldown = 3 + Math.random()*2; e.firePulse = 0.35; spawnParticle(e.x + (e.owner==='player'?-18:18), e.y, 'rgba(255,120,40,0.8)',0.3, rand(-20,20), rand(-10,10),8); }
  if(e.ability === 'freeze' && e.cooldown <= 0){ e.cooldown = 4 + Math.random()*3; e.freezePulse = 0.25; spawnParticle(e.x, e.y, 'rgba(180,240,255,0.7)',0.4,0,0,12); }
  e.cooldown = Math.max(0, e.cooldown - dt);
}

/* Game update */
function update(dt){
  if(gameOver) return;
  elixir = Math.min(maxElixir, elixir + elixirRegen*dt);
  elixirSpan.innerText = Math.floor(elixir);
  timer -= dt;
  if(timer < 0) timer = 0;
  timerDiv.innerText = Math.floor(timer/60) + ':' + String(Math.floor(timer%60)).padStart(2,'0');
  if(timer <= 0){ endGame('time'); return; }

  aiThink(dt);

  for(let e of entities){
    processAbilities(e, dt);
    if(e.shield > 0) e.shield = Math.max(0, e.shield - dt*6);
    if(e.slowed > 0) e.slowed = Math.max(0, e.slowed - dt*1.5);
    const enemies = entities.filter(o=> o.owner !== e.owner && o.laneIndex === e.laneIndex);
    const enemyTowers = towers.filter(t=> t.owner !== e.owner && Math.abs(t.y - lanes[e.laneIndex].y) < 80);

    if(enemies.length > 0){
      const target = enemies.reduce((a,b)=> Math.hypot(a.x-e.x,a.y-e.y) < Math.hypot(b.x-e.x,b.y-e.y)?a:b);
      const dx = target.x - e.x, dy = target.y - e.y, dist = Math.hypot(dx,dy);
      const spd = e.speed * (e.slowed>0?0.45:1);
      if(dist > 30){ e.x += (dx/dist) * spd * dt * 0.6; e.y += (dy/dist) * spd * dt * 0.6; }
      else { let dmg = e.dmg * dt; if(e.shield>0) dmg *= 0.6; target.hp -= dmg; }
    } else if(enemyTowers.length > 0){
      const targetT = enemyTowers[0];
      const dx = targetT.x - e.x, dy = targetT.y - e.y, dist = Math.hypot(dx,dy);
      const spd = e.speed * (e.slowed>0?0.45:1);
      if(dist > 36){ e.x += (dx/dist) * spd * dt * 0.5; e.y += (dy/dist) * spd * dt * 0.5; }
      else { targetT.hp -= e.dmg * dt * 8; if(targetT.hp <= 0){ const idx = towers.indexOf(targetT); if(idx>=0) towers.splice(idx,1); if(targetT.owner==='ai'){ aiTowers -=1; aiTowersSpan.innerText = aiTowers; } else { playerTowers -=1; } if(e.owner==='player'){ elixir = Math.min(maxElixir, elixir + 4); progress.coins += 8; saveProg(); } playFX(1200,0.12); if(aiTowers<=0) endGame('win'); } }
    } else {
      const targetY = e.owner==='player'? 20 : canvas.height-20;
      const dy = targetY - e.y;
      const spd = e.speed * (e.slowed>0?0.45:1);
      if(Math.abs(dy) > 6) e.y += Math.sign(dy) * spd * dt * 0.45;
    }

    if(e.firePulse && e.firePulse > 0){
      e.firePulse -= dt;
      entities.forEach(o=>{ if(o.owner !== e.owner && o.laneIndex === e.laneIndex){ const ahead = Math.hypot((o.x - (e.x + (e.owner==='player'? -20:20))), o.y - e.y); if(ahead < 36) o.hp -= 18 * dt; } });
    }
    if(e.freezePulse && e.freezePulse > 0){
      e.freezePulse -= dt;
      entities.forEach(o=>{ if(o.owner !== e.owner && o.laneIndex === e.laneIndex){ const ahead = Math.hypot((o.x - (e.x + (e.owner==='player'? -20:20))), o.y - e.y); if(ahead < 48) o.slowed = Math.max(o.slowed,0.9); } });
    }
  }

  // remove dead units
  for(let i=entities.length-1;i>=0;i--){
    if(entities[i].hp <= 0){
      const dead = entities.splice(i,1)[0];
      if(dead.owner === 'ai'){ progress.coins += 2; saveProg(); playFX(1400,0.04); }
      // spawn death particles
      spawnParticle(dead.x, dead.y, 'rgba(255,120,30,0.9)', 0.7, rand(-60,60), rand(-40,40), 10);
    }
  }

  // collision avoidance
  for(let i=0;i<entities.length;i++) for(let j=i+1;j<entities.length;j++){
    const a=entities[i], b=entities[j];
    if(a.laneIndex===b.laneIndex){ const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy); if(d>0 && d<36){ const push=(36-d)/2; const nx=dx/d, ny=dy/d; a.x -= nx*push; a.y -= ny*push; b.x += nx*push; b.y += ny*push; } }
  }
}

/* Rendering background with parallax & nebula */
function drawBackground(t){
  bgCtx.clearRect(0,0,bgCanvas.width,bgCanvas.height);
  // stars parallax
  for(let s of stars){
    const px = (s.x + (t*0.00002)*(1-s.z)*500)%bgCanvas.width;
    const py = (s.y + Math.sin(t*0.0001 + s.z*10)*6)%bgCanvas.height;
    bgCtx.fillStyle = 'rgba(255,255,255,'+ (0.4*s.z) +')';
    bgCtx.beginPath(); bgCtx.arc(px,py,s.r,0,Math.PI*2); bgCtx.fill();
  }
  // nebula blobs
  for(let n of nebula){
    const gx = (n.x + Math.sin(t*0.0001+n.s)*0.6)%bgCanvas.width;
    const gy = (n.y + Math.cos(t*0.00013+n.s)*0.8)%bgCanvas.height;
    const grad = bgCtx.createRadialGradient(gx,gy,10,gx,gy,n.s);
    grad.addColorStop(0, 'rgba(200,120,255,'+n.a+')');
    grad.addColorStop(1, 'rgba(40,12,40,0)');
    bgCtx.fillStyle = grad;
    bgCtx.beginPath(); bgCtx.arc(gx,gy,n.s,0,Math.PI*2); bgCtx.fill();
  }
  // subtle noise overlay for texture
  bgCtx.globalAlpha = 0.06;
  for(let i=0;i<120;i++){
    bgCtx.fillStyle = 'rgba(255,200,200,'+ (Math.random()*0.03) +')';
    bgCtx.fillRect(Math.random()*bgCanvas.width, Math.random()*bgCanvas.height, 1,1);
  }
  bgCtx.globalAlpha = 1;
}

/* Render world */
function drawWorld(t){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // lanes
  for(let i=0;i<lanes.length;i++){
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    ctx.fillRect(0, lanes[i].y-56, canvas.width, 112);
  }
  // towers with depth shading
  for(let ti=0; ti<towers.length; ti++){
    const tT = towers[ti];
    const grd = ctx.createLinearGradient(tT.x-36,tT.y-36,tT.x+36,tT.y+36);
    grd.addColorStop(0, tT.owner==='player'? '#6bf27a' : '#ff8a8a');
    grd.addColorStop(1, '#2a1224');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.ellipse(tT.x, tT.y, 44,44,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#101010'; ctx.font='bold 14px Arial'; ctx.textAlign='center'; ctx.fillText(Math.max(0,Math.round(tT.hp)), tT.x, tT.y+6);
  }

  // draw entities with bobbing and depth
  entities.sort((a,b)=> a.depth - b.depth);
  for(let e of entities){
    ctx.save();
    const bob = Math.sin((Date.now()*0.004)+e.bob)*4;
    const ex = e.x, ey = e.y + bob;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(ex, ey+16, e.width*0.8, e.height*0.36, 0,0,Math.PI*2); ctx.fill();
    // body gradient
    const g = ctx.createLinearGradient(ex-14,ey-14,ex+14,ey+14);
    g.addColorStop(0, e.color); g.addColorStop(1, '#251424');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ex, ey, e.width/2, e.height/2, 0,0,Math.PI*2); ctx.fill();
    // eye
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex-6, ey-4, 4,4,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(ex-6, ey-4, 1.8,1.8,0,0,Math.PI*2); ctx.fill();
    // health bar
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(ex-26, ey-30, 52,6);
    ctx.fillStyle = '#ffd36b'; ctx.fillRect(ex-26, ey-30, 52*(Math.max(0,e.hp)/e.maxhp), 6);
    // shield
    if(e.shield>0){ ctx.strokeStyle='rgba(140,210,255,0.6)'; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(ex,ey,e.width*0.8,e.height*0.8,0,0,Math.PI*2); ctx.stroke(); }
    ctx.restore();
  }
}

/* FX canvas for particles, projectiles */
function drawFX(dt){
  fx.clearRect(0,0,fxCanvas.width,fxCanvas.height);
  // update and draw particles
  for(let i=particles.length-1;i>=0;i--){
    const p = particles[i];
    p.age += dt;
    if(p.age >= p.life){ particles.splice(i,1); continue; }
    p.x += p.dx * dt; p.y += p.dy * dt;
    p.alpha = 1 - (p.age / p.life);
    fx.globalAlpha = p.alpha;
    fx.fillStyle = p.color;
    fx.beginPath(); fx.arc(p.x, p.y, p.size*(1 - p.age/p.life), 0, Math.PI*2); fx.fill();
    fx.globalAlpha = 1;
  }
}

/* Audio FX - simple WebAudio beeps */
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioCtx();
function playFX(freq=660, time=0.06, type='sine'){
  const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
  o.type = type; o.frequency.value = freq; g.gain.value = 0.08;
  o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + time);
}

/* Game loop */
let last = performance.now();
function loop(t){
  const now = performance.now();
  const dt = Math.min(0.05, (now - last)/1000);
  last = now;
  drawBackground(t);
  drawWorld(t);
  update(dt);
  drawFX(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* Start match & reset */
function startMatch(){
  fitAll(); entities = []; resetTowers(); elixir=5; timer=120; aiTowers=3; playerTowers=3; gameOver=false; saveProg();
  renderCards();
}

/* End game */
function endGame(reason){
  gameOver = true;
  const msg = document.getElementById('message'); msg.classList.remove('hidden');
  if(reason==='win'){ msg.innerText = 'Victory!'; progress.coins += 40; saveProg(); playFX(1500,0.18); }
  else if(reason==='time'){ if(aiTowers > playerTowers) msg.innerText='Defeat'; else if(aiTowers < playerTowers){ msg.innerText='Victory by towers!'; progress.coins += 10; saveProg(); } else msg.innerText='Draw'; }
  else msg.innerText='Game Over';
  setTimeout(()=> msg.classList.add('hidden'), 3000);
}

/* utility play trigger on first interaction to unlock audio on mobile */
function unlockAudio(){ try{ audioCtx.resume(); }catch(e){} window.removeEventListener('touchstart',unlockAudio); }
window.addEventListener('touchstart', unlockAudio, {once:true});

/* periodic updates */
setInterval(()=>{
  document.getElementById('elixir').innerText = Math.floor(elixir);
  document.getElementById('coins').innerText = progress.coins;
  // enable/disable cards
  deck = cardsData.filter(c=> progress.unlocked[c.id]).slice(0,4);
  deck.forEach(c=>{ if(c.el) { if(elixir >= c.cost) c.el.classList.remove('disabled'); else c.el.classList.add('disabled'); } });
}, 120);

/* initial small AI spawn */
for(let i=0;i<3;i++){ spawnUnit('ai', cardsData[Math.floor(Math.random()*cardsData.length)], Math.floor(Math.random()*3)); }

// Save progress on unload
window.addEventListener('beforeunload', ()=> saveProg());
