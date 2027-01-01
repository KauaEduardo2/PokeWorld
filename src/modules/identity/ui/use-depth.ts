import { useEffect } from "react";
import { prefersCalm } from "@/shared/ui/motion";

/** O cenário acompanha o mouse: quanto maior o `data-depth`, mais perto e mais anda. Para de calcular ao alcançá-lo. */
export function useDepth(scene: React.RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    if (!active || !scene.current) return;
    const layers = [...scene.current.querySelectorAll<HTMLElement>("[data-depth]")].map((layer) => ({
      layer,
      depth: Number(layer.dataset.depth),
    }));
    const target = { x: 0, y: 0 };
    const now = { x: 0, y: 0 };
    let frame = 0;

    function follow() {
      now.x += (target.x - now.x) * 0.08;
      now.y += (target.y - now.y) * 0.08;
      for (const { layer, depth } of layers)
        layer.style.translate = `${-now.x * depth * 0.8}px ${-now.y * depth * 0.28}px`;
      frame = Math.abs(target.x - now.x) + Math.abs(target.y - now.y) > 0.002 ? requestAnimationFrame(follow) : 0;
    }
    function aim(event: PointerEvent) {
      if (event.pointerType !== "mouse" || prefersCalm()) return;
      target.x = event.clientX / window.innerWidth - 0.5;
      target.y = event.clientY / window.innerHeight - 0.5;
      frame ||= requestAnimationFrame(follow);
    }

    window.addEventListener("pointermove", aim);
    return () => {
      window.removeEventListener("pointermove", aim);
      cancelAnimationFrame(frame);
    };
  }, [scene, active]);
}
