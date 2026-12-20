import {useEffect,useRef} from 'react'
import * as T from 'three'
import { iceMaterial, snowflake } from './ice'

export default function Crystal(){
 const host=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   const el=host.current!
   let renderer:T.WebGLRenderer
   try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}catch{return}
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.04,1.04,1.04,-1.04,.1,10)
   camera.position.z=4
   const geometry=snowflake()
   const material=iceMaterial()
   const crystal=new T.Mesh(geometry,material)
   scene.add(crystal)
   const reduced=matchMedia('(prefers-reduced-motion: reduce)')
   let frame=0,last=0,angle=-.09,pitch=.18,yaw=-.26,dragging=false,dirty=false,px=0,py=0
   function draw(){
     crystal.rotation.set(pitch,yaw,-angle)
     renderer.render(scene,camera)
   }
   function spin(now:number){
     frame=0
     if(!dragging && !reduced.matches){
       angle+=Math.min(now-last,60)*.000060
       dirty=true
       frame=requestAnimationFrame(spin)
     }
     last=now
     if(dirty){draw();dirty=false}
   }
   function update(){
     cancelAnimationFrame(frame)
     frame=0
     const bounds=el.getBoundingClientRect()
     last=performance.now()
     if(!reduced.matches&&!document.hidden&&bounds.bottom>0&&bounds.top<innerHeight)frame=requestAnimationFrame(spin)
   }
   function resize(){
     const size=Math.min(1450,el.clientWidth*Math.min(2,Math.max(1.25,devicePixelRatio)))
     renderer.setSize(size,size,false);draw()
   }
   resize()
   el.append(renderer.domElement)
   function pointerDown(event:PointerEvent){dragging=true;px=event.clientX;py=event.clientY;el.setPointerCapture(event.pointerId)}
   function pointerMove(event:PointerEvent){if(!dragging)return;yaw+=(event.clientX-px)*.012;pitch+=(event.clientY-py)*.012;px=event.clientX;py=event.clientY;dirty=true;if(!frame)frame=requestAnimationFrame(spin)}
   function pointerUp(){dragging=false;if(!frame&&!reduced.matches)update()}
   function keyDown(event:KeyboardEvent){if(event.key==='ArrowLeft')yaw-=.13;else if(event.key==='ArrowRight')yaw+=.13;else if(event.key==='ArrowUp')pitch-=.13;else if(event.key==='ArrowDown')pitch+=.13;else return;event.preventDefault();draw()}
   el.addEventListener('pointerdown',pointerDown);el.addEventListener('pointermove',pointerMove);el.addEventListener('pointerup',pointerUp);el.addEventListener('pointercancel',pointerUp);el.addEventListener('keydown',keyDown)
   const observer=new IntersectionObserver(update)
   observer.observe(el)
   reduced.addEventListener('change',update)
   document.addEventListener('visibilitychange',update)
   window.addEventListener('resize',resize)
   return ()=>{
     observer.disconnect();cancelAnimationFrame(frame)
     el.removeEventListener('pointerdown',pointerDown);el.removeEventListener('pointermove',pointerMove);el.removeEventListener('pointerup',pointerUp);el.removeEventListener('pointercancel',pointerUp);el.removeEventListener('keydown',keyDown)
     reduced.removeEventListener('change',update)
     document.removeEventListener('visibilitychange',update)
     window.removeEventListener('resize',resize)
     geometry.dispose();material.dispose();renderer.dispose();renderer.domElement.remove()
   }
 },[])
 return <div className="crystal" ref={host} tabIndex={0} role="img" aria-label="3D snowflake. Drag to rotate, or focus and use arrow keys."/>
}
