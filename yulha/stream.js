// 강사 시연. 화면 속 1칸은 물 위를 따라 잰 거리다.
const TURN = Math.PI * 2
const UNIT = 144
const FIRST = 182
const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
const between = (a, b, t) => ({x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y)})

export function duckSteps(gap) {
  return [0, gap, 2 * gap]
}

// 시연 경로도 손가락으로 그리는 경로처럼 곡선을 따라 거리를 잰다.
const loop = []
let length = 0
for (let i = 0; i <= 720; i++) {
  const a = (i / 720) * TURN
  const p = {x: 500 + 353 * Math.cos(a), y: 684 + 162 * Math.sin(a) - 12 * Math.sin(2 * a + .25)}
  if (i) length += distance(loop[i - 1], p)
  loop.push({...p, s: length})
}

export function orbit(s) {
  s = ((s % length) + length) % length
  let a = 0, b = loop.length - 1
  while (b - a > 1) {
    const k = (a + b) >> 1
    if (loop[k].s <= s) a = k
    else b = k
  }
  return between(loop[a], loop[b], (s - loop[a].s) / (loop[b].s - loop[a].s))
}

export function demo(s) {
  return d => orbit(s - d)
}

export class Trail {
  constructor(s) {
    this.points = Array.from({length: 219}, (_, i) => ({...orbit(s - 4 * i), s: -4 * i}))
  }
  walk(target, limit) {
    const head = this.points[0]
    const n = Math.min(limit, distance(head, target))
    if (n < .5) return false
    const p = between(head, target, n / distance(head, target))
    p.s = head.s + n
    if (this.points[1] && p.s - this.points[1].s < 3) this.points[0] = p
    else this.points.unshift(p)
    while (this.points.length > 2 && p.s - this.points.at(-2).s > 850) this.points.pop()
    return true
  }
  at(d) {
    const s = this.points[0].s - d
    let a = 0, b = this.points.length - 1
    while (b - a > 1) {
      const k = (a + b) >> 1
      if (this.points[k].s > s) a = k
      else b = k
    }
    const p = this.points[a], q = this.points[b]
    return between(p, q, clamp((p.s - s) / (p.s - q.s), 0, 1))
  }
}

export function family(at, gap) {
  const steps = duckSteps(gap)
  return [0, ...steps.map(n => FIRST + n * UNIT)].map((d, i) => {
    const p = at(d), q = at(d + 25)
    return {...p, i, d, dx: p.x - q.x, dy: p.y - q.y}
  })
}

function palette(ctx) {
  const gradient = (x, y, X, Y, stops) => {
    const g = ctx.createLinearGradient(x, y, X, Y)
    stops.forEach(([offset, color]) => g.addColorStop(offset, color))
    return g
  }
  const fill = color => { ctx.fillStyle = color; ctx.fill() }
  const oval = (x, y, w, h, color, angle=0) => {
    ctx.beginPath(); ctx.ellipse(x, y, w, h, angle, 0, TURN); fill(color)
  }
  const rect = (x, y, w, h, c, r=0) => {
    ctx.beginPath()
    if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r)
    else ctx.rect(x, y, w, h)
    fill(c)
  }
  const path = (d, color, edge, size=1) => {
    const p = new Path2D(d)
    if (color) {ctx.fillStyle=color; ctx.fill(p)}
    if (edge) {ctx.strokeStyle=edge; ctx.lineWidth=size; ctx.stroke(p)}
  }
  const stroke = (x, y, X, Y, color, size=1) => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(X,Y)
    ctx.strokeStyle=color; ctx.lineWidth=size; ctx.stroke()
  }
  const glow = (x, y, radius, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,199,114,0)')
    oval(x, y, radius, radius, g)
  }
  return {oval, path, stroke, rect, gradient, glow}
}

function randomizer(n) {
  return () => ((n = Math.imul(1664525, n) + 1013904223 >>> 0) / 4294967296)
}

function landscape(c) {
  const {oval,rect,stroke,path,gradient,glow} = palette(c)
  const rand = randomizer(336)
  c.lineCap = c.lineJoin = 'round'
  rect(-2,-540,1004,1000,gradient(0,-500,0,360,[
    [0,'#102e50'],[.38,'#325b8e'],[.6,'#799ac3'],[.78,'#f1b3aa'],[.95,'#ffdaa0'],[1,'#ffe4bb']]))
  for (let i=0; i<165;i++) {
    const x=rand()*1000,y=rand()*639-525
    oval(x,y,1.7,1.7,'#fffde8a6')
  }
  for (let i=0; i<26;i++) {
    const x=rand()*1100-60,y=rand()*155+8,w=rand()*92+18
    oval(x,y,w,rand()*6+2,'#ffe4d035',-.04)
  }
  glow(702,131,183,'#ffdb8299')
  oval(702,131,54,54,'#fff1bf')
  path('M-15 107 Q82 84 156 152 Q209 158 304 199 Q339 194 395 211 Q462 184 532 183 Q586 144 623 158 Q693 216 739 168 Q779 145 830 149 Q954 76 1040 90 V330 H-15Z','#998eaf')
  path('M-15 186 Q68 133 168 192 Q288 125 378 205 Q432 215 504 190 Q610 169 693 215 Q795 205 848 161 Q972 139 1030 165 V356 H-15Z','#7386a3')
  function blocks(x, y, width, color) {
    rect(x,y,width,274-y,color)
    rect(x-2,y-3,width+4,5,'#d3cfda')
    rect(x+width*.3,y-9,width*.38,7,color)
    rect(x+width*.7,y,width*.3,275-y,'#394e722b')
    for(let yy=y+11; yy<270; yy+=15)
      for(let xx=x+6;xx<x+width-6;xx+=10)
        rect(xx,yy,5,7,rand()<.32?'#ffdfa1':'#364e7b54',1)
  }
  for(let i=0;i<32;i++) {
    const x=i*35-10
    if (x>544 && x<775) continue
    blocks(x,240-(rand()*.65+.35)*Math.pow(Math.abs(615-x)/590,.63)*209,26+rand()*28,i%2?'#788cb0':'#93a4bf')
  }
  for(let i=0;i<75;i++) oval(i*15,266,24,17+rand()*38,'#496983')
  // 카페거리와 따뜻한 창문
  function cafe(x, y, w, wall, awning) {
    rect(x,y,w,307-y,wall)
    rect(x+w-11,y,11,307-y,'#062c4c40')
    rect(x-4,y-7,w+9,9,'#284762',3)
    rect(x-6,y-10,w+12,7,'#e5e4ed',3)
    const cols = Math.floor((w-15)/20)
    for(let i=0; i<cols; i++){
      const xx = x+10+i*20
      if(y<227) {
        rect(xx,y+11,14,21,'#343e53',1)
        rect(xx+2,y+13,10,17,rand()<.78?'#ffd69b':'#8fa9bc')
        rect(xx+2,y+20,10,2,'#624945')
      }
      rect(xx,262,15,34,'#423c49')
      rect(xx+2,264,11,30,gradient(0,264,0,294,[[0,'#ffefb0'],[1,'#ff9660']]))
      rect(xx+2,270,11,2,'#9a5750')
      glow(xx+7,271,20,'#ffbe6455')
    }
    rect(x+5,249,w-10,9,awning,2)
    for(let i=7;i<w-10;i+=15) rect(x+i,249,6,9,'#fff3c4ac',1)
  }
  cafe(-20,174,122,'#a36054','#d76d4f')
  cafe(105,202,100,'#405873','#3fa8a3')
  cafe(208,224,94,'#e89a6a','#bf675c')
  cafe(736,218,93,'#ae685a','#eeac5e')
  cafe(833,184,122,'#3f596f','#ce5f49')
  cafe(958,215,110,'#c98463','#e4a85e')
  for(let x=0;x<1000;x+=18) oval(x,303,24,13+rand()*10,'#234a59')
  function pine(x,y,h) {
    c.save(); c.translate(x,y); c.scale(h/100,h/100)
    rect(-3,-30,6,31,'#654f51')
    for (let i=0; i<3; i++) {
      const w=30-i*4,t=-62-i*19,b=-15-i*22
      path('M0 '+t+' Q '+w*.55+' '+(b-8)+' '+w+' '+b+' Q0 '+(b+10)+' '+(-w)+' '+b+'Q-14 '+(b-10)+' 0 '+t,'#1c505b')
      path('M0 '+(t-4)+' L'+w*.78+' '+(b-13)+' Q0 '+(b-5)+' '+(-w*.81)+' '+(b-12)+' Z','#bfd7de')
    }
    c.restore()
  }
  ;[[18,306,158],[100,309,85],[204,310,113],[300,301,79],[332,303,51],[741,308,76],[811,301,107],[965,310,153],[990,305,121]].forEach(a=>pine(...a))
  // 눈 쌓인 산책로와 아치형 다리
  rect(-1,312,1002,1240,gradient(0,310,0,1390,[
    [0,'#698ca0'],[.15,'#388792'],[.41,'#1e6e7d'],[.66,'#134958'],[1,'#0b2939']]))
  for(let i=0;i<290;i++) {
    const y=320+rand()*363,x=rand()*1000
    const color=(x>560&&x<794)?'#ffcf873c':'#153b5935'
    rect(x,y,rand()*55+8,rand()*7+2,color,4)
  }
  for(let i=0; i<106; i++){
    const y = 356+rand()*224, x = 693+(rand()-.5)*(90+.36*(y-356))
    rect(x,y,8+rand()*41,2+rand()*4,'#ffdf9d62',4)
  }
  path('M0 334 Q500 198 1000 334 V382 H829 Q710 273 601 370 H546 Q435 270 317 374 H258 Q164 303 0 395Z','#254a60')
  path('M0 319 Q500 186 1000 319 V365 H838 Q721 256 589 354 H554 Q425 252 303 357 H264 Q147 291 0 375Z','#646d82')
  for (let x=0;x<1024;x+=23){
    const y=319-266*x/1000*(1-x/1000)
    stroke(x,y-29,x,y,'#2d465b',4)
  }
  path('M0 290 Q500 157 1000 290',null,'#314d6c',5)
  path('M0 287 Q500 154 1000 287',null,'#dce5f5',3)
  path('M0 317 Q500 184 1000 317',null,'#aec7dc',9)
  path('M0 313 Q500 180 1000 313',null,'#fff4e2',4)
  for (const x of [53,264,566,844]) {
    const y=319-266*x/1000*(1-x/1000)
    stroke(x,y-4,x,y-61,'#234053',5)
    rect(x-10,y-76,20,20,'#203d58',4)
    rect(x-7,y-74,14,15,'#ffe9ae',3)
    rect(x-11,y-80,22,5,'#f3ece8',2)
    glow(x,y-65,43,'#ffb739ae')
    oval(x,y-65,4,6,'#fff8ce')
  }
  path('M-5 297 Q105 281 240 349 Q178 396 50 424 L-5 469Z','#31536a')
  path('M-5 286 Q93 278 243 340 Q204 364 138 361 Q33 359 -5 383Z','#d9e3ed')
  path('M1005 279 Q907 296 806 346 Q903 380 1005 452Z','#28485a')
  path('M1005 288 Q906 288 804 341 Q918 326 1005 372Z','#d9e6f1')
  for(const x of [-2,37,69,921,965,995]) pine(x,346-rand()*14,80+rand()*106)
  for (let i=0;i<68;i++) {
    const right=i%2===1, x=rand()*200,y=409-x*.28+rand()*26
    oval(right ? 1000-x:x,y,4+rand()*31,6+rand()*6,'#193e4b80')
  }
  for(let i=0;i<216;i++){
    const x=rand()*1000,y=386+rand()*945
    rect(x,y,4+rand()*43,1+rand()*3,rand()<.48?'#c7f3ed23':'#082a4924',4)
  }
  // 가까운 물가의 갈대
  for (const side of [1,-1]) {
    c.save()
    if(side===-1) {c.translate(1000,0);c.scale(-1,1)}
    for(let i=0;i<19;i++){
      const x=rand()*124, y=985+x*.46+rand()*55, b=x-rand()*112
      const h=rand()*206
      path('M'+x+' '+y+'Q'+(x-20)+' '+(y-h*.65)+' '+b+' '+(y-h),null,'#143a48',6)
      if(i%4===1) oval(b,y-h,7,24,'#cca06b',-.32)
    }
    for(let i=0;i<12;i++) {
      const x=rand()*215
      oval(x,972+x*.37,27+rand()*48,18+rand()*30,'#0d3544',.31)
      oval(x,963+x*.37,21+rand()*35,11+rand()*21,'#3f7280',.31)
    }
    c.restore()
  }
}

// 같은 거리에 있는 오리들은 정확히 같은 지점까지 따라온다.
function duck(c, p, t, spread) {
  const baby = p.i > 0
  const {oval, rect, path, stroke, gradient} = palette(c)
  const scale = baby ? .57 : .88
  const phase = t*3.6 + p.i*spread
  const sway = Math.sin(phase)
  const face = clamp(p.dx / 13,-1,1)
  const turn = Math.abs(face)
  const side = face >= 0 ? 1 : -1
  c.save()
  c.translate(p.x, p.y)
  c.scale(scale,scale)
  // 반사, 물살
  oval(0,5,116,27,'#032c466b')
  oval(0,19,87,14,baby?'#f6cd6c47':'#fff7d445')
  for (let i=0;i<3;i++) {
    const r = (t*1.35+i/3)%1
    c.strokeStyle = 'rgba(210,255,253,'+(.76*(1-r))+')'
    c.lineWidth = 4-2*r
    c.beginPath()
    c.ellipse(-14*face*r,5+4*r,91+56*r,18+24*r,0,.13,Math.PI-.15)
    c.stroke()
  }
  c.scale(side,1)
  c.translate(0,sway*2.8)
  c.rotate(Math.sin(phase*.72)*.033)
  const edge = baby?'#ad5723':'#31546a'
  const body = gradient(0,-102,0,14,baby ?
    [[0,'#ffed77'],[.64,'#ffd14b'],[1,'#f29227']] :
    [[0,'#fffbdf'],[.7,'#fffbef'],[1,'#8bbdd1']])
  const head = c.createRadialGradient(17,-143,4,25,-108,87)
  head.addColorStop(0, baby?'#fff69b':'#fffef0')
  head.addColorStop(.72, baby?'#ffdb54':'#fff8e4')
  head.addColorStop(1, baby?'#f9a328':'#c7dee3')
  if(turn>.14) {
    c.save(); c.scale(.7+.3*turn,1)
    path('M-65 -24 Q-104 -25 -112 -70 Q-84 -65 -69 -82 Q-68 -62 -32 -62Z',body,edge,4)
    c.restore()
  }
  oval(0,-37,74+22*turn,51,edge)
  oval(0,-37,70+22*turn,47,body)
  if(turn>.18) {
    c.save()
    c.translate(-25*turn,-36);c.scale(.5+.5*turn,1)
    path('M-47 -15 Q-7 -39 23 -15 C55 11 12 37 -24 22 Q-49 8 -53 -7 Q-44 -2 -34 -5Z',
      baby?'#ffeb79':'#ffffff',baby?'#e9a333':'#c5dce2',4)
    path('M-32 3 Q-22 13 -8 11 M-9 -4 Q0 5 14 4',null,baby?'#f6c554':'#d6e7e9',4)
    c.restore()
  } else {
    oval(-55,-39,21,26,baby?'#ffe570':'#fffdeb',-.5)
    oval(55,-39,21,26,baby?'#ffe570':'#fffdeb',.5)
  }
  c.translate(25*turn,-3)
  const knot = ['#f35e47','#50c6bc','#fa8468','#9c80df'][p.i]
  if(!baby) {
    c.save(); c.rotate(.12+.1*sway)
    path('M-41 -78 Q-84 -75 -113 -100 L-123 -78 L-110 -82 L-112 -66 Q-60 -45 -40 -64Z','#d64037','#a73231',4)
    stroke(-95,-90,-102,-68,'#ffceb0',6)
    c.restore()
  }
  oval(0,-71,64,18,baby?'#854525':'#b33231')
  oval(0,-75,62,17,knot)
  path('M-49 -75 Q-11 -62 40 -73',null,'#ffffff63',5)
  const size = baby?78:74
  oval(0,-123,size+3,68,edge)
  oval(0,-124,size,65,head)
  // 볼, 눈, 부리
  const blink = ((t+.14*p.i*spread)%4.8)<.12
  for(const f of [-1,1]) {
    if(f===1 && turn>.65) continue
    const x = 34*f+34*turn
    oval(x+f*9,-106,13,7,baby?'#ff9254':'#ffada0')
    if(blink) stroke(x-7,-126,x+7,-127,'#203040',5)
    else {
      oval(x,-126,8.3,10.4,'#212d3a')
      oval(x-2,-130,3,3.4,'#fff')
    }
  }
  c.save()
  c.translate(63*turn,-107)
  c.rotate(-.026+.028*sway)
  oval(4,-1,26+5*turn,14,'#b34c26')
  oval(4,0,24+5*turn,11,'#fa8426')
  oval(4,-5,26+5*turn,10,'#ffad33')
  oval(2,-10,7,2,'#ffdb6f')
  c.restore()
  if(baby) {
    path('M-20 -181 Q-40 -200 -25 -207 Q-18 -211 -6 -191 Q-1 -216 12 -207 Q21 -199 11 -184', '#ffdf56','#e6a535',4)
    oval(-6,-181,21,6,'#ffdf56')
  } else {
    c.save()
    c.translate(-13,-168); c.rotate(-.18)
    path('M-62 0 Q-63 -62 0 -66 Q60 -65 64 0Z','#ea5948','#9e3435',4)
    for(const x of [-40,-16,9,35])
      path('M'+x+' -10 Q'+x+' -45 '+x*.52+' -59',null,'#c53e3b',5)
    rect(-71,-20,141,31,'#a73535',15)
    rect(-69,-20,137,27,'#ff7855',14)
    for(let x=-56;x<=55;x+=14) stroke(x,-14,x,-2,'#ffb58d',4)
    oval(1,-74,23,21,'#fffae7')
    oval(-8,-79,11,10,'#fff')
    c.restore()
  }
  c.restore()
}

function flake(c,x,y,w,color) {
  c.fillStyle=color
  c.beginPath()
  c.moveTo(x,y-w)
  c.quadraticCurveTo(x+1,y-1,x+w*.7,y)
  c.quadraticCurveTo(x+1,y+1,x,y+w)
  c.quadraticCurveTo(x-1,y+1,x-w*.7,y)
  c.quadraticCurveTo(x-1,y-1,x,y-w)
  c.fill()
}

export function createScene(canvas, {top=0,bottom=0}={}) {
  const zoom=canvas.width/1000
  const c=canvas.getContext('2d',{alpha:false})
  const bg=document.createElement('canvas')
  bg.width=canvas.width;bg.height=canvas.height
  const sky=bg.getContext('2d',{alpha:false})
  sky.scale(zoom,zoom);sky.translate(0,top)
  landscape(sky)
  const random=randomizer(150)
  const snow=Array.from({length:98},()=>[random()*1000,random()*(1000+top+bottom),17+49*random(),1+3*random()])
  const sparkles=Array.from({length:36},()=>[random()*1000,394+random()*561,random()*38])
  const {oval,stroke}=palette(c)
  return function draw(at, gap, time, {guide=false,goal=null, pulse=0}={}) {
    c.drawImage(bg,0,0)
    c.save()
    c.scale(zoom,zoom)
    c.translate(0,top)
    c.lineCap='round';c.lineJoin='round'
    for(const [x,y,k] of sparkles) {
      const s=Math.sin(k+time*2.1)
      if(s>.4) flake(c,x+time%400*.03,y+3*Math.sin(k+time),8*s*s,'#fffbcbcb')
      else stroke(x,y,x+18+6*s,y,'#b1eeff54',2)
    }
    if (guide) {
      c.beginPath()
      for(let i=0;i<=FIRST+UNIT*4;i+=4){
        const {x,y}=at(i)
        if(!i)c.moveTo(x,y)
        else c.lineTo(x,y)
      }
      c.setLineDash([7,14]); c.strokeStyle='#e5faffcc';c.lineWidth=5;c.stroke()
      c.setLineDash([])
      for (let i=0;i<=4;i++) {
        const p=at(FIRST+i*UNIT)
        oval(p.x,p.y,14,14,'#ffffffc4')
        oval(p.x,p.y,7,7,'#155363')
      }
    }
    if(goal) {
      const q=(time*1.1)%1
      c.beginPath(); c.ellipse(goal.x,goal.y,22+36*q,13+24*q,0,0,TURN)
      c.lineWidth=6;c.strokeStyle='rgba(235,254,255,'+(1-q)+')';c.stroke()
      oval(goal.x,goal.y,9,8,'#f9fdc4')
    }
    const birds=family(at,gap).sort((a,b)=>a.y-b.y || b.i-a.i)
    for (const bird of birds) duck(c,bird,time,Math.min(1,gap))
    if(pulse>0) for (const p of birds.filter(p=>p.i)) {
      c.save(); c.globalAlpha=Math.min(1,pulse)
      flake(c,p.x+44,p.y-122,16,'#fffcc3');flake(c,p.x-52,p.y-100,11,'#fffcc3')
      c.restore()
    }
    if(guide) {
      for (const p of birds.filter(p=>p.i)) {
        if(gap<.5 && p.i!==1)continue
        const label=gap<.5?'0':String(Math.round((p.i-1)*gap))
        oval(p.x,p.y+36,25,25,'#133747')
        oval(p.x,p.y+36,21,21,'#f1ffdf')
        c.font='bold 29px system-ui,sans-serif';c.fillStyle='#153b48';c.textBaseline='middle';c.textAlign='center'
        c.fillText(label,p.x,p.y+37)
      }
    }
    for(const [x,y,s,r] of snow) {
      const px=x+16*Math.sin(time*.42+y),py=(y+s*time)%(1000+top+bottom)-top
      oval(px,py,r,r,r>3?'#fff7efbd':'#f3fdff97')
    }
    c.restore()
  }
}
