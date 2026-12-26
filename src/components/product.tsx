import { memo, useEffect, useRef, useState } from "react";
import { DeviceProjection } from "./device-projection";

const key = "pulso:product-intro:v2";
// The first 30 frames close the phone. Only replays need this lead-in.
const assembly = 30 / 24;
const replayDelay = 120_000;
const pulseDelay = 24_000;
const travel = 1800;
const idleDelay = 15_000;
let seen = false;

// The second branch joins later so both signals reach the board together.
const routes = [
  { points: "-400,9 -235,9 -213,-13 -151,-13 -120,18 -43,18", start: 0 },
  { points: "-278,34 -172,34 -149,11 -62,11", start: 660 },
];

function sendPulse(circuit: SVGSVGElement, leadIn = 0) {
  circuit
    .querySelectorAll<SVGPolylineElement>(".signal-route")
    .forEach((line) => {
      const delay = Number(line.dataset.start);
      const duration = travel - delay;
      const length = line.getTotalLength();
      const group = line.parentElement!;
      // Use the same travelling front for the diffuse tail and the bright tip.
      group.querySelectorAll<SVGPolylineElement>(".charge").forEach((part) => {
        const size = Number(part.dataset.size);
        part.animate(
          [
            { strokeDashoffset: size, opacity: 0 },
            { opacity: 1, offset: 0.18 },
            { opacity: 1, offset: 0.85 },
            { strokeDashoffset: size - length, opacity: 0 },
          ],
          { duration, delay: leadIn + delay },
        );
      });
      let distance = 0;
      const nodes = group.querySelectorAll<SVGGElement>(".junction");
      for (let i = 1; i < line.points.length - 1; i++) {
        const a = line.points.getItem(i - 1);
        const b = line.points.getItem(i);
        distance += Math.hypot(b.x - a.x, b.y - a.y);
        nodes[i - 1].animate(
          [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }],
          {
            duration: 300,
            delay: leadIn + delay + (duration * distance) / length - 75,
          },
        );
      }
    });
}

function Studio() {
  const traces = useRef<SVGSVGElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [fallback, showFallback] = useState(false);

  useEffect(() => {
    const el = video.current;
    const frame = stage.current;
    const circuit = traces.current;
    if (!el || !frame || !circuit) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let disabled = !el.canPlayType('video/webm; codecs="vp9"');
    let nextPlay = 0;
    let nextPulse = Date.now() + pulseDelay;
    let idleAt = 0;
    let timer: number;
    let loading = false;
    let playing = false;
    let firstVisit = true;
    let intro = false;
    const available = () =>
      visible && !document.hidden && !reduced.matches && !disabled;
    const stop = () => {
      window.clearTimeout(timer);
      circuit
        .getAnimations({ subtree: true })
        .forEach((animation) => animation.cancel());
      playing = false;
      el.pause();
      frame.dataset.pose = "still";
    };
    const fail = () => {
      disabled = true;
      stop();
    };
    const schedule = () => {
      stop();
      if (!available()) return;
      if (firstVisit) {
        firstVisit = false;
        try {
          seen ||= !!sessionStorage.getItem(key);
          sessionStorage.setItem(key, "1");
        } catch {
          // The page still remembers the introduction if storage is blocked.
        }
        intro = !seen;
        if (seen) nextPlay = Date.now() + replayDelay;
        seen = true;
      }
      const now = Date.now();
      const delay = Math.max(Math.min(nextPlay, nextPulse), idleAt) - now;
      if (delay > 0) {
        timer = window.setTimeout(schedule, delay);
        return;
      }
      if (document.querySelector('[role="dialog"], .shell.mobile')) {
        timer = window.setTimeout(schedule, idleDelay);
        return;
      }
      if (now < nextPlay) {
        const remaining = nextPlay - now;
        if (remaining > travel) sendPulse(circuit);
        nextPulse = now + pulseDelay;
        timer = window.setTimeout(schedule, Math.min(remaining, pulseDelay));
        return;
      }
      if (!el.hasAttribute("src")) {
        loading = true;
        el.src = "/product/pulso.webm";
      }
      if (intro) frame.dataset.pose = "intro";
      if (loading) {
        timer = window.setTimeout(fail, 1400);
        return;
      }
      nextPlay = now + replayDelay;
      nextPulse = now + pulseDelay;
      const start = intro ? assembly : 0;
      intro = false;
      playing = true;
      el.currentTime = start;
      frame.dataset.pose = start ? "intro" : "preparing";
      timer = window.setTimeout(fail, 5600);
      void el.play().catch(() => {
        if (playing) fail();
      });
    };
    const onPlaying = () => {
      if (!playing || frame.dataset.pose === "moving") return;
      frame.dataset.pose = "moving";
      sendPulse(circuit, Math.max(0, assembly - el.currentTime) * 1000);
    };
    const ready = () => {
      // Some decoders support VP9 but discard alpha. Check a transparent corner.
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(el, 0, 0);
        if (ctx?.getImageData(0, 0, 1, 1).data[3] !== 0) return fail();
      } catch {
        return fail();
      }
      loading = false;
      schedule();
    };
    const activity = (event: Event) => {
      idleAt = Date.now() + idleDelay;
      if (
        event.type !== "pointermove" &&
        (playing || circuit.getAnimations({ subtree: true }).length)
      )
        schedule();
    };
    const visibility = () => {
      if (!available()) stop();
      else {
        idleAt = Date.now() + idleDelay;
        schedule();
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.8;
        schedule();
      },
      { threshold: 0.8, rootMargin: "-64px 0px 0px" },
    );
    observer.observe(frame);
    const inputs = ["pointermove", "pointerdown", "keydown", "scroll"];
    for (const input of inputs)
      window.addEventListener(input, activity, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    reduced.addEventListener("change", visibility);
    el.addEventListener("loadeddata", ready, { once: true });
    el.addEventListener("playing", onPlaying);
    el.addEventListener("error", fail);
    el.addEventListener("ended", schedule);
    return () => {
      observer.disconnect();
      disabled = true;
      stop();
      for (const input of inputs) window.removeEventListener(input, activity);
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", visibility);
      el.removeEventListener("loadeddata", ready);
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("error", fail);
      el.removeEventListener("ended", schedule);
    };
  }, [fallback]);
  if (fallback) return <DeviceProjection />;
  return (
    <>
      <svg
        ref={traces}
        className="traces"
        viewBox="-400 -54 800 108"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} ${side})`}>
            <path
              stroke="#4d97f2"
              opacity=".32"
              strokeWidth=".85"
              d="M-400 17H-232L-210 -5H-155L-124 26H-51M-380 -33H-246L-234 -21H-147L-116 10H-43"
            />
            {routes.map(({ points, start }) => (
              <g key={points}>
                <polyline
                  className="signal-route"
                  data-start={start}
                  points={points}
                  stroke="#4d97f2"
                  strokeWidth=".85"
                  opacity=".32"
                />
                {[48, 22, 5].map((size, i) => (
                  <polyline
                    key={size}
                    data-size={size}
                    className="charge"
                    points={points}
                    stroke={["#187aff", "#36cdff", "#daffff"][i]}
                    strokeWidth={[3, 1.8, 2.5][i]}
                    strokeDasharray={size + " 800"}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0"
                  />
                ))}
                {points
                  .split(" ")
                  .slice(1, -1)
                  .map((point) => (
                    <g key={point} transform={`translate(${point})`}>
                      <circle r="2" fill="#65cfff" opacity=".38" />
                      <g className="junction" opacity="0">
                        <circle r="9" fill="#168fff" opacity=".18" />
                        <circle r="5" fill="#56dfff" opacity=".32" />
                        <circle r="2.6" fill="#dcffff" />
                      </g>
                    </g>
                  ))}
              </g>
            ))}
          </g>
        ))}
      </svg>
      <div ref={stage} className="product" aria-hidden="true">
        <img
          src="/product/pulso.webp"
          alt=""
          width={1000}
          height={400}
          decoding="async"
          onError={() => showFallback(true)}
        />
        <video
          ref={video}
          width={800}
          height={320}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
        />
      </div>
    </>
  );
}

export const Product = memo(Studio);
