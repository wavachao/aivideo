interface PlayheadProps {
  readonly frame: number;
  readonly totalFrames: number;
  readonly onSeek: (frame: number) => void;
}

export const Playhead = ({ frame, totalFrames, onSeek }: PlayheadProps) => (
  <label className="playhead-control">
    <span>播放头</span>
    <input
      aria-label="播放头"
      type="range"
      min={0}
      max={Math.max(0, totalFrames - 1)}
      value={frame}
      onChange={(event) => {
        onSeek(Number(event.target.value));
      }}
    />
    <output>{String(frame).padStart(4, "0")}f</output>
  </label>
);
