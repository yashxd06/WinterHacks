import {useEffect,useRef} from 'react'

type Flake={x:number;y:number;r:number;speed:number;drift:number;phase:number}
type Settled={fraction:number;r:number;source:Element}

export default function Snow(){
 const canvas=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const element=canvas.current!
  const context=element.getContext('2d')
  if(!context)return
  // Bake the glow once instead of blurring every particle on every frame.
  const sprite=document.createElement('canvas')
  sprite.width=sprite.height=64
  const dot=sprite.getContext('2d')!
  dot.fillStyle='rgba(216,241,255,.76)'
  dot.shadowColor='#b8e7ff'
  dot.shadowBlur=16
  dot.arc(32,32,4,0,Math.PI*2)
  dot.fill()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const flakes:Flake[]=[]
  const settled:Settled[]=[]
  let frame=0,last=0,width=0,height=0,scale=1
  const random=(min:number,max:number)=>min+Math.random()*(max-min)
  function reset(flake:Flake,atTop=true){
   flake.x=random(0,width)
   flake.y=atTop?random(-height,-8):random(0,height)
   flake.r=random(.7,2.4)
   flake.speed=random(.45,1.25)
   flake.drift=random(.25,.9)
   flake.phase=random(0,Math.PI*2)
  }
  function resize(){
   scale=Math.min(devicePixelRatio||1,2)
   width=innerWidth;height=innerHeight
   element.width=Math.round(width*scale)
   element.height=Math.round(height*scale)
   context!.setTransform(scale,0,0,scale,0,0)
   while(flakes.length<Math.min(95,Math.ceil(width/16))){const f={} as Flake;reset(f,false);flakes.push(f)}
   flakes.length=Math.min(95,Math.ceil(width/16))
   settled.length=0
  }
  function draw(now:number){
   frame=requestAnimationFrame(draw)
   const step=Math.min((now-last)/30,2)
   last=now
   context!.clearRect(0,0,width,height)
   const cards = new Map<Element, DOMRect>()
   document.querySelectorAll('.mosaic > :not([inert])').forEach(card => {
    const rect = card.getBoundingClientRect()
    if (rect.width && rect.top < height && rect.bottom > 0) cards.set(card, rect)
   })
   for(const flake of flakes){
    const previous=flake.y
    flake.phase+=.018*step
    flake.x+=Math.sin(flake.phase)*flake.drift*step
    flake.y+=flake.speed*step
    for(const [card, rect] of cards){
     if(previous<=rect.top&&flake.y>=rect.top&&flake.x>rect.left+12&&flake.x<rect.right-12){
      if(settled.length<180)settled.push({fraction:(flake.x-rect.left)/rect.width,r:flake.r,source:card})
      reset(flake)
      break
     }
    }
    if(flake.y>height+4)reset(flake)
    const radius=flake.r*8
    context!.drawImage(sprite,flake.x-radius,flake.y-radius,radius*2,radius*2)
   }
   context!.beginPath()
   context!.fillStyle='rgba(230,248,255,.88)'
   for(let i=settled.length-1;i>=0;i--){
    const snow=settled[i]
    const rect=cards.get(snow.source)
    if(!rect){settled.splice(i,1);continue}
    const x=rect.left+snow.fraction*rect.width
    context!.moveTo(x+snow.r,rect.top)
    context!.arc(x,rect.top,snow.r,0,Math.PI*2)
   }
   context!.fill()
  }
  function update(){cancelAnimationFrame(frame);context!.clearRect(0,0,width,height);if(!reduced.matches&&!document.hidden)frame=requestAnimationFrame(draw)}
  resize();update()
  window.addEventListener('resize',resize)
  document.addEventListener('visibilitychange',update)
  reduced.addEventListener('change',update)
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',update);reduced.removeEventListener('change',update)}
 },[])
 return <canvas className="snowfall" ref={canvas} aria-hidden="true"/>
}
