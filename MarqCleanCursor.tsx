import { useEffect } from "react";

/** Lightweight canvas cursor companion. It is disabled for touch and reduced-motion users. */
export default function MarqCleanCursor() {
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.matchMedia("(pointer: fine)").matches) return;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) { canvas.remove(); return; }
    const style = document.createElement("style");
    style.textContent = "html.mc-hide-cursor,html.mc-hide-cursor *:not(a):not(button):not(input):not(textarea):not(select):not(label){cursor:none!important}";
    document.head.appendChild(style);
    document.documentElement.classList.add("mc-hide-cursor");
    let width=0,height=0,dpr=1,raf=0,last=0;
    const target={x:innerWidth/2,y:innerHeight/2};
    const mouse={x:target.x-42,y:target.y,a:0};
    const resize=()=>{dpr=Math.min(devicePixelRatio||1,2);width=innerWidth;height=innerHeight;canvas.width=width*dpr;canvas.height=height*dpr;canvas.style.width=width+"px";canvas.style.height=height+"px";ctx.setTransform(dpr,0,0,dpr,0,0);};
    const move=(e:PointerEvent)=>{target.x=e.clientX;target.y=e.clientY;};
    const frame=(now:number)=>{
      const dt=Math.min(.04,(now-last)/1000||.016);last=now;
      const dx=target.x-mouse.x,dy=target.y-mouse.y,dist=Math.hypot(dx,dy);
      const desired=Math.atan2(dy,dx);let turn=desired-mouse.a;turn=Math.atan2(Math.sin(turn),Math.cos(turn));
      mouse.a+=turn*Math.min(1,dt*9);
      const step=Math.max(0,dist-34)*Math.min(1,dt*8);
      mouse.x+=Math.cos(mouse.a)*step;mouse.y+=Math.sin(mouse.a)*step;
      ctx.clearRect(0,0,width,height);ctx.save();ctx.translate(mouse.x,mouse.y);ctx.rotate(mouse.a);
      ctx.lineCap="round";ctx.lineJoin="round";
      ctx.strokeStyle="#d49a94";ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-22,0);ctx.bezierCurveTo(-34,-4,-38,10,-49,6);ctx.stroke();
      ctx.fillStyle="#a7a3a0";ctx.strokeStyle="#5d5754";ctx.lineWidth=1.2;
      ctx.beginPath();ctx.ellipse(-5,0,19,12,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.ellipse(12,0,12,9,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(8,side*8,6,7,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#eca6ad";ctx.beginPath();ctx.ellipse(8,side*8,3.5,4.5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#a7a3a0";}
      ctx.fillStyle="#15100e";ctx.beginPath();ctx.arc(17,-3,1.6,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#eca6ad";ctx.beginPath();ctx.arc(24,0,2.3,0,Math.PI*2);ctx.fill();
      ctx.restore();raf=requestAnimationFrame(frame);
    };
    resize();window.addEventListener("resize",resize);window.addEventListener("pointermove",move,{passive:true});raf=requestAnimationFrame(frame);
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",resize);window.removeEventListener("pointermove",move);document.documentElement.classList.remove("mc-hide-cursor");canvas.remove();style.remove();};
  },[]);
  return null;
}
