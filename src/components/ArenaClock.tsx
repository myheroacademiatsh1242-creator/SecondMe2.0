import './ArenaClock.css';

/**
 * The leg countdown where the player is already looking: a clock at the top of the arena, calm while
 * there is time, amber and pulsing from 10 s, red from 5 s with a big number counting down in the middle
 * of the arena and a red glow at its edges. The engine adds a tick sound on the same seconds.
 */
export function ArenaClock({ seconds, budget, label, vi }: { seconds: number; budget: number; label: string; vi: boolean }) {
  const state = seconds <= 5 ? 'urgent' : seconds <= 10 ? 'warn' : 'calm';
  const left = Math.ceil(seconds);
  return <>
    <div className={`arena-clock arena-clock-${state}`} role="timer" aria-live="off"
      aria-label={vi ? `Còn ${left} giây` : `${left} seconds left`}>
      <span className="arena-clock-label">{label}</span>
      <strong>{seconds.toFixed(1)}<small>s</small></strong>
      <i className="arena-clock-track"><i style={{ width: `${Math.max(0, Math.min(100, seconds / Math.max(1, budget) * 100))}%` }}/></i>
    </div>
    {state !== 'calm' && seconds > 0 && <div className={`arena-countdown arena-countdown-${state}`} aria-hidden="true">
      {state === 'urgent'
        ? <b key={left}>{left}</b>
        : <span>{vi ? `Còn ${left} giây!` : `${left} seconds left!`}</span>}
    </div>}
    {state === 'urgent' && seconds > 0 && <div className="arena-time-vignette" aria-hidden="true"/>}
  </>;
}
