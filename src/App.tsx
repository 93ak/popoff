import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import { gsap } from "gsap";
import {
  Eye,
  EyeOff,
  Ban,
  Camera,
  Video,
  VideoOff,
  LockKeyhole,
  Maximize,
  RefreshCw,
  SwitchCamera,
  Hand,
  Star,
} from "lucide-react";
import { Studio } from "./studio";
import { Title, MapWindow } from "./desktop/Chrome";
import { Modes, Effects, Guide, Preferences } from "./desktop/Controls";
import { dist } from "./gestures/engine";
import "./style.css";
import { Player, preloadSong } from "./desktop/Player";
const s = new Studio(),
  e = s.e;
function Preview() {
  const generation = s.generation;
  const warming = !!s.kind && !s.ready && !s.error;
  useEffect(() => {
    if (!warming) return;
    // Let the overlay paint before synchronous mobile tracking can block the UI.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (generation === s.generation) s.previewPainted = true;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [warming, generation]);
  const ref = useRef<HTMLCanvasElement>(null),
    drag = useRef(-1);
  useEffect(() => {
    s.canvas = ref.current!;
    s.raf = requestAnimationFrame(s.loop);
    const stop = () => {
      s.stop();
    };
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      cancelAnimationFrame(s.raf);
      window.removeEventListener("pagehide", stop);
    };
  }, []);
  function move(ev: React.PointerEvent<HTMLCanvasElement>) {
    if (s.kind === "Simulation" && e.mode === 2)
      s.simPointUntil = performance.now() + 1100;
    const r = ev.currentTarget.getBoundingClientRect(),
      p = (s.pointer = {
        x: Math.max(0, Math.min(1, (ev.clientX - r.x) / r.width)),
        y: Math.max(0, Math.min(1, (ev.clientY - r.y) / r.height)),
      });
    if (!e.manual || e.full) return;
    if (ev.type === "pointerdown") {
      ev.currentTarget.setPointerCapture(ev.pointerId);
      drag.current = e.q.reduce(
        (best, a, i) => (dist(a, p) < dist(e.q[best], p) ? i : best),
        0,
      );
    }
    if (drag.current >= 0) {
      const q = e.q.slice();
      q[drag.current] = p;
      e.q = q;
    }
  }
  return (
    <main className={s.kind ? "live" : ""}>
      <canvas
        className="feed"
        hidden={!s.kind}
        ref={ref}
        onPointerDown={move}
        onPointerMove={move}
        onLostPointerCapture={() => (drag.current = -1)}
      />
      {s.kind ? (
        <>
          {warming ? (
            <div className="trackingWait" role="status">
              <i aria-hidden="true" />
              Loading gesture tracking…
            </div>
          ) : (
            e.mode === 2 && <Effects s={s} />
          )}
          {(s.error || s.calibrate > 0 || s.kind === "Simulation") && (
            <span className="badge">
              {s.error ||
                (s.calibrate ? "Spread both hands comfortably" : "SIMULATION")}
            </span>
          )}
        </>
      ) : (
        <>
          <div className="stars">
            {Array.from({ length: 90 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 37.41) % 100) + "%",
                  top: ((i * i * 8.3) % 100) + "%",
                  opacity: 0.18 + (i % 6) * 0.1,
                }}
              />
            ))}
          </div>
          <div className="welcome">
            <div className="art">
              <img src="/camera.svg" />
              <em />
              <em />
              <em />
            </div>
            <h1>{s.pending ? "Opening video…" : "Your camera is off"}</h1>
            <p>
              {s.error ||
                [
                  "Use your hands to stretch a pop art filter.",
                  "Swipe through vintage color filters.",
                  "Try on accessories that follow your face.",
                ][e.mode]}
            </p>
            <button
              className="enable"
              onClick={() => (s.pending ? s.stop() : s.start())}
            >
              <Video fill="white" />
              {s.pending ? "Cancel request" : "Enable Camera"}
            </button>
            <small>
              <LockKeyhole />
              Your video stays on this device
            </small>
          </div>
        </>
      )}
    </main>
  );
}
function Bar({ full }: { full: () => void }) {
  const live = !!s.kind;
  return (
    <>
      <div className="bar">
        <div>
          <button
            disabled={s.pending}
            title={live ? "Disable camera" : "Enable webcam"}
            onClick={() => (live ? s.stop() : s.start())}
          >
            {live ? <VideoOff /> : <Video />}
          </button>
          <button
            disabled={s.kind !== "Camera" || s.source.devices.length < 2}
            title="Switch camera"
            onClick={() => s.start(s.source.next())}
          >
            <SwitchCamera />
          </button>
        </div>
        {live && e.mode === 2 && (
          <>
            <button
              title={e.circles ? "Hide filter circles" : "Show filter circles"}
              onClick={() => e.toggleCircles()}
            >
              {e.circles ? <EyeOff /> : <Eye />}
            </button>
            <button title="Remove face effect" onClick={() => e.choose(0)}>
              <Ban />
            </button>
          </>
        )}
        {live && e.mode !== 2 && <Effects s={s} />}
        <button
          className="photo"
          title="Snapshot"
          aria-label="Snapshot"
          disabled={!live}
          onClick={() => s.snapshot()}
        >
          <Camera />
          <span>Snapshot</span>
        </button>

        <div>
          <button
            title="Reset effects"
            onClick={() => {
              s.e.reset();
              s.notice = "";
              s.calibrate = 0;
            }}
          >
            <RefreshCw />
          </button>
          <button title="Full screen" onClick={full}>
            <Maximize />
          </button>
        </div>
      </div>
      <div className="status">
        <i className={live ? "on" : ""} />
        {live
          ? s.kind +
            " • " +
            (s.ready
              ? e.hands.length +
                " hands" +
                (e.mode === 2
                  ? !s.faceReady && s.kind !== "Simulation"
                    ? " • Loading face…"
                    : s.face.length
                      ? " • Face found"
                      : " • No face"
                  : "")
              : s.error
                ? "Manual controls"
                : "Starting…")
          : "Camera off"}
        <span />
        {s.hints && (
          <>
            <Hand />
            {s.notice ||
              (!live
                ? "Enable camera to start"
                : e.full
                  ? "Swipe left for Jakarta"
                  : [
                      "Pinch with both hands, then spread",
                      "Swipe left to advance",
                      e.circles ? "Point down at a circle" : "Circles hidden",
                    ][e.mode])}
          </>
        )}
      </div>
    </>
  );
}
function App() {
  const [map, M] = useState(1),
    [hidden, H] = useState(false),
    [large, L] = useState(false),
    [panel, P] = useState(""),
    [, update] = useState(0);
  useEffect(() => {
    const id = setInterval(() => update((i) => i + 1), 100);
    const syncFull = () => L(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", syncFull);
    const key = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        P("");

        L(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(id);
      document.removeEventListener("fullscreenchange", syncFull);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".studio", {
        opacity: 0.8,
        scale: 0.92,
        duration: 0.36,
        ease: "back.out(1.2)",
      });
    });
    return () => ctx.revert();
  }, []);
  function launch() {
    H(false);

    if (map) M(1);
  }
  const openMap = () => {
    M(map === 2 ? 1 : 2);
  };
  return (
    <div className="desktop">
      <Analytics />
      {hidden && (
        <button className="restore" onClick={launch}>
          <Camera />
          Open PopOff! Studio
        </button>
      )}
      {!!map && (
        <MapWindow
          front={map === 2}
          open={map === 2 ? launch : openMap}
          close={() => M(0)}
        />
      )}
      <section
        className={
          "studio glass " + (large ? "large " : "") + (hidden ? "hide" : "")
        }
        onPointerDown={() => map === 2 && M(1)}
      >
        <Title
          name="PopOff! Webcam Studio"
          icon={<img src="/camera.svg" />}
          min={() => H(true)}
          max={() => L(!large)}
          close={() => {
            s.stop();

            H(true);
            L(false);
          }}
        />
        <div className="inside">
          <Modes s={s} panel={P} openMap={openMap} />
          <Preview />
          <Bar
            full={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen();
                L(false);
              } else {
                L(!large);
                if (!large)
                  document.documentElement
                    .requestFullscreen?.()
                    .catch(() => {});
              }
            }}
          />
        </div>
      </section>
      <Player />
      {panel && (
        <div
          className="shade"
          onMouseDown={(ev) => ev.target === ev.currentTarget && P("")}
        >
          <section className="glass">
            <Title
              name={panel}
              icon={<Star fill="gold" />}
              close={() => P("")}
            />
            {panel === "Settings" ? (
              <Preferences
                s={s}
                close={() => {
                  P("");
                  launch();
                }}
              />
            ) : (
              <Guide />
            )}
            <button onClick={() => P("")}>Done</button>
          </section>
        </div>
      )}
    </div>
  );
}
async function boot() {
  const root = document.getElementById("root")!;
  const images = [
    "aero.svg",
    "map.svg",
    "camera.svg",
    "ear.png",
    "muzzle.png",
    "hearts.png",
    "puppy.png",
    "glasses.png",
  ].map((name) => {
    const img = new Image();
    img.src = "/" + name;
    return img.decode();
  });
  const start = () => createRoot(root).render(<App />);
  const tasks = Promise.all([s.preload(), preloadSong(), ...images]);
  let timer = 0;
  try {
    await Promise.race([
      tasks,
      new Promise((_, reject) => {
        timer = window.setTimeout(reject, 90000);
      }),
    ]);
    start();
  } catch {
    const splash = document.getElementById("startup")!;
    splash.textContent = "Some assets couldn’t load.";
    for (const [label, action] of [
      ["Retry", () => location.reload()],
      ["Continue anyway", start],
    ] as const) {
      const button = document.createElement("button");
      button.textContent = label;
      button.onclick = action;
      splash.append(button);
    }
  } finally {
    clearTimeout(timer);
  }
}
void boot();
