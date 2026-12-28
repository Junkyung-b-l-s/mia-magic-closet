import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { Sheet } from "./Closet";
import { Face, cutoutStyle, composite, freeze, guide, initial, type Pose, type Adjust } from "./portrait";
import "./mirror.css";

function PortraitPreview({ photo, dress }: { photo?: string; dress: string }) {
  return (
    <div className="close-up" aria-label="Princess preview">
      <div>
        <img className="mirror-base" alt="" draggable={false} src={"/outfits/" + dress + ".webp"} />
        {photo && (
          <img className="my-face" src={photo} style={cutoutStyle} draggable={false} alt="My princess" />
        )}
      </div>
    </div>
  );
}

type Mode = "welcome" | "request" | "live" | "finding" | "edit" | "failed" | "again";
export function Mirror({
  dress,
  close,
  choose,
}: {
  dress: string;
  close: () => void;
  choose: (src?: string, persist?: boolean) => Promise<boolean>;
}) {
  const active = useContext(Face);
  const [mode, setMode] = useState<Mode>("welcome");
  const [persist, setPersist] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, note] = useState("");
  const [photo, setPhoto] = useState<string>();
  const [ready, setReady] = useState(false);
  const [adjust, setAdjust] = useState(initial);
  const pose = useRef<Pose>();
  const snapshot = useRef<HTMLCanvasElement>();
  const cam = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream>();
  const ticket = useRef(0);
  const drag = useRef<{ x: number; y: number; start: Adjust }>();
  const release = useCallback(() => {
    if (stream.current)
      for (const track of stream.current.getTracks()) {
        track.onended = null;
        track.stop();
      }
    stream.current = undefined;
    if (cam.current) cam.current.srcObject = null;
  }, []);
  const clear = useCallback(() => {
    ++ticket.current;
    release();
    if (snapshot.current) snapshot.current.width = 0;
    snapshot.current = undefined;
    pose.current = undefined;
  }, [release]);
  const exit = useRef(close);
  exit.current = close;
  useEffect(() => {
    const hide = () => {
      clear();
      exit.current();
    };
    const visibility = () => {
      if (document.hidden) hide();
    };
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", visibility);
      clear();
    };
  }, [clear]);
  async function start() {
    clear();
    note("");
    setPhoto(undefined);
    setReady(false);
    setMode("request");
    const id = ticket.current;
    try {
      const camera = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "user" }, width: { ideal: 960 }, height: { ideal: 960 } },
        audio: false,
      });
      if (id !== ticket.current || !cam.current) {
        camera.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = camera;
      camera.getVideoTracks()[0].onended = () => {
        if (ticket.current === id) {
          release();
          setMode("failed");
        }
      };
      cam.current.srcObject = camera;
      await cam.current.play();
      if (id === ticket.current) {
        setMode("live");
        if (cam.current?.videoWidth) setReady(true);
      }
    } catch {
      if (ticket.current === id) {
        release();
        setMode("failed");
      }
    }
  }
  function refresh(next: Adjust) {
    if (!snapshot.current || !pose.current) return;
    const tuned = { ...next, x: Math.min(36, Math.max(-36, next.x)), y: Math.min(38, Math.max(-38, next.y)) };
    setAdjust(tuned);
    setPhoto(composite(snapshot.current, pose.current, tuned).toDataURL("image/webp", 0.94));
  }
  async function snap() {
    if (!cam.current || !ready) return;
    const id = ticket.current;
    setMode("finding");
    let frame: HTMLCanvasElement;
    try {
      frame = freeze(cam.current);
      snapshot.current = frame;
    } catch {
      setMode("failed");
      return;
    } finally {
      release();
    }
    const result = await import("./detect").then(({ detect }) => detect(frame)).catch(() => undefined);
    if (id !== ticket.current) return;
    if (typeof result === "string") {
      clear();
      note(
        result === "many"
          ? "한 명만 나오도록 다시 찍어 주세요."
          : result === "clipped"
            ? "얼굴이 잘렸어요. 가운데로 조금 옮겨서 다시 찍어 주세요."
            : "얼굴을 찾지 못했어요. 밝은 곳에서 점선에 맞춰 다시 찍어 주세요.",
      );
      setMode("again");
      return;
    }
    pose.current = result ?? guide(frame.width);
    note(
      result
        ? "눈과 입을 맞췄어요. 얼굴을 끌어서 조절할 수 있어요."
        : "얼굴 위치를 못 찾았어요. 다시 찍거나 끌어서 맞춰 주세요.",
    );
    refresh(initial);
    setMode("edit");
  }
  async function apply(src?: string) {
    if (saving) return;
    setSaving(true);
    const id = ticket.current;
    const finished = await choose(src, !!src && persist);
    if (id !== ticket.current) return;
    if (finished) {
      close();
      return;
    }
    setSaving(false);
    note(
      src && persist
        ? "저장하지 못했어요. 기억하기를 끄고 다시 시도해 주세요."
        : "얼굴을 지우지 못했어요. 다시 시도해 주세요.",
    );
  }
  const live = mode === "live" || mode === "request";
  return (
    <Sheet title="Magic mirror" name="photo-booth" close={close} busy={saving}>
      <div className="booth">
        <div
          className="glass"
          data-edit={mode === "edit"}
          onPointerDown={(e) => {
            if (mode !== "edit") return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, start: adjust };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const factor = 310 / e.currentTarget.clientWidth;
            refresh({
              ...adjust,
              x: d.start.x + (e.clientX - d.x) * factor,
              y: d.start.y + (e.clientY - d.y) * factor,
            });
          }}
          onLostPointerCapture={() => (drag.current = undefined)}
        >
          <video ref={cam} muted autoPlay playsInline hidden={!live} onLoadedData={() => setReady(true)} />
          {live ? (
            <div className="aim">
              <i />
              <b />
            </div>
          ) : (
            <PortraitPreview photo={photo ?? active} dress={dress} />
          )}
          {mode === "finding" && (
            <div className="looking">
              <Icon name="sparkle" size={54} />
              Magic time…
            </div>
          )}
        </div>
        <section className="photo-actions">
          {mode === "edit" ? (
            <>
              <h3>It’s me!</h3>
              <p lang="ko" role="status">
                {notice}
              </p>
              <label>
                Size
                <input
                  aria-label="Face size"
                  type="range"
                  min=".65"
                  max="1.65"
                  step=".01"
                  value={adjust.zoom}
                  onChange={(e) => refresh({ ...adjust, zoom: Number(e.target.value) })}
                />
              </label>
              <label>
                Tilt
                <input
                  aria-label="Tilt"
                  type="range"
                  min="-25"
                  max="25"
                  step="1"
                  value={adjust.rotate}
                  onChange={(e) => refresh({ ...adjust, rotate: Number(e.target.value) })}
                />
              </label>
              <label className="remember-me" lang="ko">
                <input type="checkbox" checked={persist} onChange={(e) => setPersist(e.target.checked)} />
                합성한 얼굴만 이 기기에 기억하기
              </label>
              <button className="primary" disabled={saving || !photo} onClick={() => void apply(photo)}>
                <Icon name="check" />
                Use my face
              </button>
              <div className="photo-link">
                <button onClick={() => refresh(initial)}>Reset position</button>
                <button onClick={() => void start()}>
                  <Icon name="repeat" size={18} />
                  Retake
                </button>
              </div>
            </>
          ) : live ? (
            <>
              <h3>Smile!</h3>
              <p lang="ko">정면을 보고 두 눈을 점선에 맞춰 주세요.</p>
              <button className="primary" onClick={() => void snap()} disabled={!ready || mode !== "live"}>
                <Icon name="camera" />
                Take photo
              </button>
              <button className="photo-skip" onClick={close}>
                Maybe later
              </button>
            </>
          ) : mode === "finding" ? (
            <p role="status">Finding your smile…</p>
          ) : (
            <>
              <h3>{active ? "Hello, princess!" : "Be the princess!"}</h3>
              {mode === "failed" && (
                <p role="alert" lang="ko">
                  카메라를 열 수 없어요. 카메라 권한을 확인하거나 Mia로 계속 놀아요.
                </p>
              )}
              {notice && (
                <p lang="ko" role="alert">
                  {notice}
                </p>
              )}
              <p lang="ko">
                사진은 기기에서만 합성해요. 사용을 결정하면 얼굴 부분만 게임에 쓰고 원본은 남기지 않아요.
              </p>
              <button className="primary" onClick={() => void start()}>
                <Icon name="camera" />
                {mode === "again" ? "Retake" : active ? "New photo" : "Open camera"}
              </button>
              {active ? (
                <button className="photo-skip" disabled={saving} onClick={() => void apply()}>
                  Remove my face
                </button>
              ) : (
                <button className="photo-skip" onClick={close}>
                  Play as Mia
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </Sheet>
  );
}
