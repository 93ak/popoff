import React, { useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Hand,
  Pointer,
  MoveHorizontal,
  Scan,
  Globe,
  Settings,
  HelpCircle,
} from "lucide-react";
import { masks, colors, modes, initial } from "../gestures/engine";
import type { Studio } from "../studio";
export function ModeIcon({ i }: { i: number }) {
  return (
    <svg width="24" height="24" viewBox="0 0 28 28">
      {i === 0 ? (
        <>
          <path
            fill="#ff3984"
            stroke="#991e67"
            d="M1 12L8 10 5 2 14 7 20 1 20 9 27 8 23 16 27 22 18 21 14 27 10 20 2 23 6 16Z"
          />
          <path fill="#fff43a" d="M16 4L8 15H13L11 24L21 11H15Z" />
        </>
      ) : i === 1 ? (
        <g opacity=".88">
          <circle cx="14" cy="9" r="8" fill="#ff453b" />
          <circle cx="9" cy="18" r="8" fill="#2bb8ff" />
          <circle cx="19" cy="18" r="8" fill="#79ce22" />
          <circle cx="13" cy="6" r="3" fill="#fff9" />
        </g>
      ) : (
        <g fill="#ff74aa" stroke="#982453" strokeWidth="1.6">
          <path d="M2 12Q-1 1 8 5L14 8L21 5Q29 1 26 13L24 20Q13 31 4 20Z" />
          <path
            fill="white"
            d="M5 14Q8 10 11 15Q8 20 5 14M17 15Q20 10 23 14Q20 20 17 15"
          />
          <path d="M11 20L14 22L17 20" />
        </g>
      )}
    </svg>
  );
}
export function Modes({
  s,
  panel,
  openMap,
  menu = false,
}: {
  s: Studio;
  panel: (x: string) => void;
  openMap?: () => void;
  menu?: boolean;
}) {
  const e = s.e;
  return (
    <nav>
      {modes.map((name, i) => (
        <button
          key={name}
          aria-pressed={(menu ? e.cursor : e.mode) === i}
          onClick={() => e.select(i)}
        >
          <ModeIcon i={i} />
          {name}
        </button>
      ))}
      {!menu && (
        <>
          <div />
          <button className="mapToggle" title="World Map" onClick={openMap}>
            <Globe />
          </button>
          <button onClick={() => panel("Settings")} title="Settings">
            <Settings />
          </button>
          <button title="Gesture guide" onClick={() => panel("Gesture Guide")}>
            <HelpCircle fill="#298cdd" color="white" />
          </button>
        </>
      )}
    </nav>
  );
}
export function Effects({ s }: { s: Studio }) {
  const e = s.e,
    ref = useRef<HTMLDivElement>(null),
    touch = useRef(0);
  useEffect(() => {
    if (e.mode !== 2 || e.menu || !e.circles) return;
    e.hitTest = (tip) => {
      const row = ref.current;
      if (!row || !e.circles || tip.y < 0.15 || tip.y > 1) return -1;
      const feed = s.canvas.getBoundingClientRect();
      if (!feed.width) return -1;
      const x = feed.left + tip.x * feed.width;
      const boxes = Array.from(row.children, (el) =>
        el.getBoundingClientRect(),
      );
      const centers = boxes.map((box) => box.left + box.width / 2);
      const pitch = centers[1] - centers[0];
      const nearest = centers.reduce(
        (best, c, i) =>
          Math.abs(c - x) < Math.abs(centers[best] - x) ? i : best,
        0,
      );
      if (e.target > 0 && Math.abs(x - centers[e.target - 1]) < pitch * 0.51)
        return e.target;
      return Math.abs(x - centers[nearest]) <= pitch * 0.46 ? nearest + 1 : -1;
    };
    return () => {
      e.hitTest = undefined;
    };
  }, [s, e, e.mode, e.menu, e.circles]);
  if (e.menu)
    return (
      <div className="selector">
        <Modes s={s} panel={() => {}} menu />
        Swipe left to browse • Pinch to choose • Fist to cancel
      </div>
    );
  if (e.mode === 2 && !e.circles) return null;
  if (e.mode === 2)
    return (
      <div
        className="carousel"
        style={{ maxWidth: s.canvas?.clientWidth || undefined }}
      >
        <div
          ref={ref}
          onTouchStart={(ev) => (touch.current = ev.touches[0].clientX)}
          onTouchEnd={(ev) => {
            const d = touch.current - ev.changedTouches[0].clientX;
            if (Math.abs(d) > 35) e.advance(Math.sign(d));
          }}
        >
          {masks.slice(1).map((m, index) => {
            const i = index + 1;
            return (
              <button
                key={m}
                title={m}
                className={e.cursor === i ? "focus" : ""}
                aria-pressed={e.mask === i}
                onClick={() => e.choose(i)}
              >
                <img alt="" src={"/" + m.toLowerCase() + ".png"} />
              </button>
            );
          })}
        </div>
      </div>
    );
  return (
    <div className="effects">
      {e.mode === 1 ? (
        <>
          <button title="Previous" onClick={() => e.advance(-1)}>
            <ChevronLeft />
          </button>
          <select
            value={e.color}
            aria-label="Filter"
            onChange={(ev) => e.grade(+ev.target.value)}
          >
            {colors.map((n, i) => (
              <option value={i} key={n}>
                {n}
              </option>
            ))}
          </select>
          <button title="Next" onClick={() => e.advance(1)}>
            <ChevronRight />
          </button>
        </>
      ) : (
        <>
          <button
            onClick={() => {
              e.clear();
              e.manual = true;
              e.q = initial.slice();
            }}
          >
            <Scan /> Drag corners
          </button>
          <button
            onClick={() => {
              if (!e.q.length) e.q = initial.slice();
              e.full = true;
            }}
          >
            Fill frame
          </button>
          {e.full && (
            <button title="Next" onClick={() => e.advance(1)}>
              Jakarta <ChevronRight />
            </button>
          )}
          <button onClick={() => e.clear()}>Clear</button>
        </>
      )}
    </div>
  );
}
function FrameHands() {
  return (
    <svg width="50" height="40" viewBox="0 0 64 48" style={{ flexShrink: 0 }}>
      <path
        fill="#ffe945"
        stroke="#d52a71"
        strokeDasharray="3"
        d="M6 6H58L42 29H22Z"
      />
      {[1, -1].map((d) => (
        <path
          key={d}
          transform={d === 1 ? "" : "translate(64 0) scale(-1 1)"}
          d="M3 43V7Q6 1 9 7V21Q12 17 15 22Q19 18 21 24L26 25Q31 29 26 32H19L16 43Z"
          fill="#ffdaae"
          stroke="#804331"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}
export function Guide() {
  return (
    <article>
      <strong>Getting started</strong>
      <p>
        Click Enable Camera and choose Allow in your browser. Keep both hands in
        view in good light. Use the toolbar at any time.
      </p>
      {[
        [
          FrameHands,
          "Pop Art",
          "Pinch both hands for a thin strip. Open or turn either hand to shape it. Spread with both index fingers above your thumbs to fill the screen. Hold one fist to clear.",
        ],
        [
          MoveHorizontal,
          "Color Filters",
          "Turn one hand sideways, fingers together, and sweep left from full Pop Art. Use Previous to go back. Pause between sweeps. The sixth forward swipe opens Face FX.",
        ],
        [
          Pointer,
          "Face FX",
          "Point down at a circle with your other fingers curled to apply it instantly. The eye hides the circles. Use the crossed circle on the toolbar to clear the effect.",
        ],
        [
          Hand,
          "Switch modes",
          "Hold one palm still for a second. Swipe left, then pinch. Close a fist to cancel.",
        ],
      ].map(([Icon, title, body]: any) => (
        <section key={title}>
          <Icon />
          <div>
            <b>{title}</b>
            <br />
            {body}
          </div>
        </section>
      ))}
      <p>
        Settings includes calibration, local video and a simulation. In
        simulation move across the preview to stretch the frame.
      </p>
    </article>
  );
}
export function Preferences({ s, close }: { s: Studio; close: () => void }) {
  return (
    <article>
      <label>
        Quality
        <select
          value={s.quality}
          onChange={(v) => (s.quality = +v.target.value)}
        >
          {["Low", "Balanced", "High"].map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
      </label>
      <label>
        Gesture sensitivity {Math.round(s.e.sensitivity * 100)}%
        <input
          type="range"
          min=".8"
          max="1.3"
          step=".01"
          value={s.e.sensitivity}
          onChange={(v) => (s.e.sensitivity = +v.target.value)}
        />
      </label>
      <button
        disabled={!s.tracker}
        onClick={() => {
          s.calibrate = performance.now();
          close();
        }}
      >
        Calibrate with both hands
      </button>

      <label>
        Gesture hints
        <input
          type="checkbox"
          checked={s.hints}
          onChange={() => (s.hints = !s.hints)}
        />
      </label>
      <label>
        Debug landmarks & FPS
        <input
          type="checkbox"
          checked={s.show}
          onChange={() => (s.show = !s.show)}
        />
      </label>
      <hr />
      <b>Test inputs</b>
      <label>
        Local video
        <input
          type="file"
          accept="video/*"
          onChange={(v) => {
            const f = v.target.files?.[0];
            if (f) {
              s.start(f);
              close();
            }
          }}
        />
      </label>
      <button
        onClick={() => {
          s.start("demo");
          close();
        }}
      >
        Simulate landmarks
      </button>
    </article>
  );
}
