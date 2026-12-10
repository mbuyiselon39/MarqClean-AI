import { useEffect } from "react";

/**
 * Lightweight, pointer-following bird cursor.
 * It is decorative only, never intercepts input, and is disabled for touch
 * devices and users who request reduced motion.
 */
export default function MarqCleanCursor() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !window.matchMedia("(pointer: fine)").matches
    ) return;

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
    document.body.appendChild(canvas);

    const context = canvas.getContext("2d");
    if (!context) {
      canvas.remove();
      return;
    }

    const cursorStyle = document.createElement("style");
    cursorStyle.textContent = "html.mc-bird-cursor,html.mc-bird-cursor *{cursor:none!important}";
    document.head.appendChild(cursorStyle);
    document.documentElement.classList.add("mc-bird-cursor");

    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let frameId = 0;
    let previousTime = 0;
    let visible = false;
    let interactive = false;
    let wingPhase = 0;

    const pointer = { x: 0, y: 0 };
    const bird = { x: 0, y: 0, angle: 0, opacity: 0 };

    const resize = () => {
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      visible = true;
    };

    const onPointerOver = (event: PointerEvent) => {
      const target = event.target;
      interactive = target instanceof Element && Boolean(
        target.closest("a,button,input,select,textarea,label,[role=button],[role=menuitem],[tabindex]:not([tabindex='-1'])")
      );
    };

    const drawBird = (time: number, delta: number) => {
      const dx = pointer.x - bird.x;
      const dy = pointer.y - bird.y;
      const distance = Math.hypot(dx, dy);
      const desiredAngle = Math.atan2(dy, dx);
      let turn = desiredAngle - bird.angle;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      bird.angle += turn * Math.min(1, delta * 10);

      const follow = Math.min(1, delta * 12);
      const headingX = Math.cos(bird.angle);
      const headingY = Math.sin(bird.angle);
      const destinationX = pointer.x - headingX * 17;
      const destinationY = pointer.y - headingY * 17;
      bird.x += (destinationX - bird.x) * follow;
      bird.y += (destinationY - bird.y) * follow;
      bird.opacity += ((visible ? 1 : 0) - bird.opacity) * Math.min(1, delta * 8);
      wingPhase += delta * (interactive ? 19 : 11);

      if (bird.opacity < 0.01) return;

      context.save();
      context.globalAlpha = bird.opacity;
      context.translate(bird.x, bird.y);
      context.rotate(bird.angle);

      const scale = interactive ? 1.08 : 1;
      context.scale(scale, scale);
      context.lineCap = "round";
      context.lineJoin = "round";

      // A restrained halo keeps the silhouette legible on either theme.
      context.shadowColor = interactive ? "rgba(70, 190, 255, .72)" : "rgba(68, 145, 255, .48)";
      context.shadowBlur = interactive ? 17 : 11;

      const bodyGradient = context.createLinearGradient(-18, -8, 17, 9);
      bodyGradient.addColorStop(0, "#4d9bff");
      bodyGradient.addColorStop(.55, "#2d73df");
      bodyGradient.addColorStop(1, "#70d9e9");

      // Tail feathers.
      context.fillStyle = "#65c9e8";
      context.beginPath();
      context.moveTo(-13, 2);
      context.quadraticCurveTo(-25, 2, -31, -5);
      context.quadraticCurveTo(-25, 6, -31, 10);
      context.quadraticCurveTo(-20, 9, -12, 6);
      context.closePath();
      context.fill();

      // Body.
      context.fillStyle = bodyGradient;
      context.beginPath();
      context.moveTo(-18, 1);
      context.quadraticCurveTo(-9, -10, 7, -7);
      context.quadraticCurveTo(15, -5, 17, 1);
      context.quadraticCurveTo(7, 10, -7, 8);
      context.quadraticCurveTo(-15, 7, -18, 1);
      context.fill();

      // Head and beak.
      context.beginPath();
      context.arc(12, -4, 7, 0, Math.PI * 2);
      context.fillStyle = "#78d9e9";
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = "#f4bd63";
      context.beginPath();
      context.moveTo(17, -5);
      context.lineTo(27, -2);
      context.lineTo(17, -1);
      context.closePath();
      context.fill();

      // Wing flaps around the shoulder. A slow, small arc reads as flight,
      // not a flashing pointer animation.
      const flap = Math.sin(wingPhase) * (interactive ? .72 : .48);
      context.save();
      context.translate(-2, -5);
      context.rotate(-.35 + flap);
      const wingGradient = context.createLinearGradient(-8, -20, 12, 3);
      wingGradient.addColorStop(0, "#b6efff");
      wingGradient.addColorStop(1, "#4b9cff");
      context.fillStyle = wingGradient;
      context.beginPath();
      context.moveTo(-7, 1);
      context.quadraticCurveTo(-8, -17, 7, -24);
      context.quadraticCurveTo(12, -12, 7, 1);
      context.quadraticCurveTo(1, 5, -7, 1);
      context.fill();
      context.restore();

      // Eye and tiny highlight.
      context.fillStyle = "#092345";
      context.beginPath();
      context.arc(14, -6, 1.35, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "rgba(255,255,255,.9)";
      context.beginPath();
      context.arc(14.4, -6.5, .45, 0, Math.PI * 2);
      context.fill();

      // Small target glint when hovering an interactive control.
      if (interactive) {
        context.shadowBlur = 0;
        context.strokeStyle = "rgba(119, 224, 255, .8)";
        context.lineWidth = 1;
        context.beginPath();
        context.arc(0, 0, 25 + Math.sin(time / 150) * 1.5, 0, Math.PI * 2);
        context.stroke();
      }

      context.restore();
    };

    const render = (now: number) => {
      const delta = Math.min(.04, (now - previousTime) / 1000 || .016);
      previousTime = now;
      context.clearRect(0, 0, width, height);
      if (visible) drawBird(now, delta);
      frameId = window.requestAnimationFrame(render);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerover", onPointerOver, { passive: true });
    frameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerover", onPointerOver);
      document.documentElement.classList.remove("mc-bird-cursor");
      canvas.remove();
      cursorStyle.remove();
    };
  }, []);

  return null;
}
