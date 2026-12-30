import {createScene, demo, Trail, duckSteps} from './stream.js'

const canvas = document.querySelector('#stream')
const play = document.querySelector('#play')
const guide = document.querySelector('#guide')
const numbers = document.querySelectorAll('.numbers b')
const buttons = document.querySelectorAll('[data-gap]')
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const home = 1440
let route, draw, target, activePointer
let running = !reduce.matches
let gap = 0, shownGap = 0, position = home, time = 1.3, previous = 0, flash = 0, frame = 0
let showGuide = false
const messages = [
  '1칸을 눌러 보세요. 몇 마리가 보이나요?',
  '세 마리가 겹쳐 있었어요! 이번엔 2칸으로 바꿔 봐요.',
  '둘째가 2칸 뒤라면, 셋째는 4칸 뒤에서 따라와요.'
]

function redraw() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(step)
}

function step(now) {
  frame = 0
  const dt = previous ? Math.min(.05, (now - previous) / 1000) : 0
  previous = now
  if (running) time += dt
  if (target && route) {
    const moving = route.walk(target, reduce.matches ? 1800 : dt * 715)
    if (activePointer == null && !moving && dt > 0) target = null
  } else if (running && !route) position += dt * 108
  if (Math.abs(gap - shownGap) < .01 || reduce.matches) shownGap = gap
  else shownGap += (gap - shownGap) * (1 - Math.exp(-dt * 9))
  flash = reduce.matches ? 0 : Math.max(0, flash - dt * 1.9)
  const path = route ? d => route.at(d) : demo(position)
  draw(path, shownGap, time, {
    guide: showGuide && shownGap === gap, goal: target, pulse: flash
  })
  if (running || target || shownGap !== gap || flash) redraw()
  else previous = 0
}

function resize() {
  const size = Math.min(1540,Math.ceil(canvas.getBoundingClientRect().width * Math.min(3,devicePixelRatio || 1)))
  if (!size || draw && size === canvas.width) return
  canvas.width = canvas.height = size
  draw = createScene(canvas)
  redraw()
}

function updatePlay() {
  play.textContent = route ? '자동으로 보기' : (running ? '잠깐 멈춤' : '다시 재생')
  redraw()
}

function changeGap(n, initial=false) {
  if (n !== gap && n > 0 && !initial && running) flash = 1.3
  gap = n
  buttons.forEach(btn => btn.setAttribute('aria-pressed', String(+btn.dataset.gap === n)))
  duckSteps(n).forEach((number,i) => { numbers[i].textContent = number + '칸' })
  document.querySelector('#value').textContent = n
  document.querySelector('#status').textContent = n || initial ? messages[n] : '셋 다 0칸! 같은 자리에 겹치니까 한 마리처럼 보여요.'
  redraw()
}

function startOver() {
  target = route = activePointer = null
  time = 1.3; position = home; previous = flash = shownGap = 0
  running = !reduce.matches
  showGuide = false
  guide.setAttribute('aria-checked','false')
  changeGap(0, true)
  updatePlay()
}

buttons.forEach(btn => btn.addEventListener('click', () => changeGap(+btn.dataset.gap)))
guide.addEventListener('click', () => {
  showGuide = !showGuide
  guide.setAttribute('aria-checked',String(showGuide))
  redraw()
})
document.querySelector('#reset').addEventListener('click',startOver)
play.addEventListener('click', ()=>{
  if (route) {
    route = target = activePointer = null
    position = home
    running = true
  } else running = !running
  updatePlay()
})

function move(point) {
  if (!route) {
    route = new Trail(position)
    updatePlay()
  }
  target = {x:clamp(point.x,113,887), y:clamp(point.y,461,920)}
  redraw()
}

function point(event) {
  const bounds = canvas.getBoundingClientRect()
  move({x:(event.clientX-bounds.left)/bounds.width*1000, y:(event.clientY-bounds.top)/bounds.height*1000})
}

canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return
  activePointer = event.pointerId
  canvas.setPointerCapture(event.pointerId)
  point(event)
})
canvas.addEventListener('pointermove', event => {
  if (event.pointerId === activePointer) point(event)
})
function release(event) {
  if (event.pointerId === activePointer) activePointer=null
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type, release)
canvas.addEventListener('keydown',event=>{
  const arrows = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}
  if (!Object.hasOwn(arrows,event.key)) return
  event.preventDefault()
  const [dx,dy] = arrows[event.key]
  const p = target || (route ? route.at(0) : demo(position)(0))
  move({x:p.x+dx*75, y:p.y+dy*75})
})
document.addEventListener('visibilitychange',()=>{
  previous = 0
  if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0 }
  else redraw()
})
reduce.addEventListener('change',()=>{ if (reduce.matches) { running=false; updatePlay() } })
resize()
new ResizeObserver(resize).observe(canvas)
updatePlay()

document.querySelector('#share').addEventListener('click',async()=>{
  const notice = document.querySelector('#shared')
  const url = document.querySelector('meta[property="og:url"]').content
  notice.textContent = ''
  if (navigator.share) {
    try {
      await navigator.share({
        title: '율하천 아기 오리 찾기',
        text: '아기 오리는 세 마리인데 왜 한 마리만 보일까?',
        url
      })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    notice.textContent = '문제 링크를 복사했어요.'
  } catch {
    notice.textContent = '이 주소를 복사하세요. ' + url
  }
})
