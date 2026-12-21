import { useLayoutEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  Minus,
  Maximize2,
  SkipBack,
  Repeat,
  Music2,
} from "lucide-react";
import song from "../../song audio.mp3";
import "./player.css";
let track = song;
export async function preloadSong() {
  const response = await fetch(song);
  if (!response.ok) throw Error("Audio unavailable");
  track = URL.createObjectURL(await response.blob());
}

const clock = (t: number) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
export function Player() {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [loop, setLoop] = useState(false),
    [time, setTime] = useState(0),
    [duration, setDuration] = useState(0),
    [rate, setRate] = useState(1),
    [error, setError] = useState(false);
  const [space, setSpace] = useState({
      width: 110,
      inset: 5,
      bottom: false,
      small: false,
    }),
    [compact, setCompact] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    const win = document.querySelector<HTMLElement>(".studio")!;
    function measure() {
      const side = innerWidth - win.offsetLeft - win.offsetWidth - 10;
      const below = innerHeight - win.offsetTop - win.offsetHeight - 8;
      const bottom = below >= 96 && side < 180;
      setSpace({
        inset:
          bottom || !win.offsetHeight || (side < 78 && below >= 34)
            ? 5
            : Math.max(0, below + 8),
        width: bottom
          ? Math.min(286, innerWidth - 12)
          : Math.max(88, Math.min(220, side)),
        bottom,
        small: !bottom && side < 88,
      });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(win);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const mini = compact ?? space.small;
  async function toggle() {
    const a = audio.current!;
    if (!a.paused) {
      a.pause();
      return;
    }
    setError(false);
    try {
      a.playbackRate = rate;
      await a.play();
    } catch {
      setError(true);
    }
  }
  return (
    <section
      aria-label="Audio player"
      className={
        "player " + (mini ? "mini " : "") + (space.bottom ? "wide" : "")
      }
      style={{
        bottom: space.inset,
        width: mini ? 78 : space.small ? 200 : space.width,
      }}
    >
      <audio
        ref={audio}
        src={track}
        loop={loop}
        preload="metadata"
        onLoadedMetadata={(ev) => setDuration(ev.currentTarget.duration)}
        onTimeUpdate={(ev) => setTime(ev.currentTarget.currentTime)}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setError(true)}
      />
      <div className="playerTitle">
        {mini ? (
          <Music2 className="musicBadge" aria-label="Music player" />
        ) : (
          <span>Media Player</span>
        )}
        <button
          title={mini ? "Expand player" : "Minimize player"}
          onClick={() => setCompact(!mini)}
        >
          {mini ? <Maximize2 /> : <Minus />}
        </button>
      </div>
      <div className="track">
        {error ? "Playback unavailable" : "Pop off Pop off - KiiiKiii"}
      </div>
      <div className="transport">
        <button
          title={playing ? "Pause" : "Play"}
          className="playSong"
          onClick={toggle}
        >
          {playing ? <Pause fill="white" /> : <Play fill="white" />}
        </button>
        <button
          title="Restart song"
          onClick={() => (audio.current!.currentTime = 0)}
        >
          <SkipBack fill="currentColor" />
        </button>
        <button
          title="Loop song"
          aria-label="Loop song"
          aria-pressed={loop}
          onClick={() => setLoop(!loop)}
        >
          <Repeat />
        </button>
        <output>
          {clock(time)} / {clock(duration)}
        </output>
        <input
          aria-label="Seek song"
          type="range"
          min="0"
          max={duration || 1}
          step=".01"
          value={time}
          onChange={(ev) =>
            (audio.current!.currentTime = Number(ev.target.value))
          }
        />
      </div>
      <div className="rates">
        {[0.25, 0.5, 0.75, 1].map((v) => (
          <button
            key={v}
            aria-pressed={rate === v}
            onClick={() => {
              audio.current!.playbackRate = v;
              setRate(v);
            }}
          >
            {v}x
          </button>
        ))}
      </div>
    </section>
  );
}
