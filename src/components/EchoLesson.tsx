import { useEffect, useRef } from 'react';
import { bindingLabel } from '../game/logic/controlSettings.ts';
import './EchoLesson.css';

/**
 * The Echo lesson (GameEngine.echoLessonOpen): play is paused while a looping illustration shows the whole idea
 * in eight seconds: the hero records a walk onto the rune, an Echo replays that walk and stands on the rune,
 * the gate opens and the hero goes through. The four steps beside it light up in time with the picture.
 */
export function EchoLesson({ onClose, vi, still }: { onClose: () => void; vi: boolean; still: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => { button.current?.focus({ preventScroll: true }); }, []);
  const rec = bindingLabel('record'), summon = bindingLabel('summon');
  const steps = vi ? [
    [`Nhấn ${rec}`, 'Bắt đầu ghi. Mọi bước bạn đi đều được ghi lại.'],
    [`Đi lên ấn sáng, nhấn ${rec} lần nữa`, 'Lưu đường đi vừa ghi.'],
    [`Nhấn ${summon}`, 'Echo, bản sao của bạn, xuất hiện và đi lại đúng đường đó.'],
    ['Echo đứng giữ ấn', 'Cổng mở. Bạn tự do đi qua.'],
  ] : [
    [`Press ${rec}`, 'Start recording. Every step you take is saved.'],
    [`Walk onto the glowing rune, press ${rec} again`, 'Save the path you just walked.'],
    [`Press ${summon}`, 'Your Echo, a copy of you, appears and walks the same path.'],
    ['The Echo holds the rune', 'The gate opens. You are free to walk through.'],
  ];
  return <div className="echo-lesson-backdrop">
    <section className={`echo-lesson${still ? ' echo-lesson-still' : ''}`} role="dialog" aria-modal="true" aria-labelledby="echo-lesson-title">
      <header>
        <small>{vi ? 'CƠ CHẾ CHÍNH CỦA GAME' : 'THE CORE MECHANIC'}</small>
        <h2 id="echo-lesson-title">{vi ? 'Echo: bản sao giữ ấn thay bạn' : 'Echo: a copy that holds runes for you'}</h2>
        <p>{vi ? 'Cổng chỉ mở khi có người đứng trên ấn. Bạn không thể vừa đứng giữ ấn vừa đi qua cổng, nên hãy để Echo giữ ấn.'
          : 'A gate opens only while someone stands on its rune. You cannot hold the rune and walk through, so let an Echo hold it.'}</p>
      </header>
      <div className="echo-lesson-body">
        <svg className="echo-lesson-scene" viewBox="0 0 320 150" aria-hidden="true">
          <rect x="0" y="0" width="320" height="150" fill="#16271c"/>
          <rect x="0" y="118" width="320" height="32" fill="#22361f"/>
          {/* recorded path */}
          <line className="el-trail" x1="40" y1="112" x2="178" y2="112"/>
          {/* rune */}
          <g className="el-rune"><ellipse cx="178" cy="116" rx="18" ry="6"/><rect x="170" y="104" width="16" height="10"/></g>
          {/* gate */}
          <rect x="250" y="40" width="10" height="80" fill="#5c5a46"/>
          <rect className="el-gate" x="252" y="44" width="6" height="72"/>
          <text x="236" y="34" className="el-label">{vi ? 'CỔNG' : 'GATE'}</text>
          <text x="160" y="140" className="el-label">{vi ? 'ẤN' : 'RUNE'}</text>
          {/* Echo */}
          <g className="el-echo"><rect x="-6" y="-22" width="12" height="16" rx="2"/><circle cx="0" cy="-27" r="6"/></g>
          {/* hero */}
          <g className="el-hero"><rect x="-6" y="-22" width="12" height="16" rx="2"/><circle cx="0" cy="-27" r="6"/></g>
          <g className="el-rec"><circle cx="18" cy="18" r="6"/><text x="30" y="23">REC</text></g>
        </svg>
        <ol className="echo-lesson-steps">
          {steps.map(([title, text], i) => <li key={i} className={`el-step el-step-${i + 1}`}>
            <b>{i + 1}</b><div><strong>{title}</strong><span>{text}</span></div>
          </li>)}
        </ol>
      </div>
      <footer>
        <p>{vi ? 'Echo có giới hạn số lượt. Chạm ấn mới để nạp lại. Dòng chữ trên đầu nhân vật sẽ chỉ từng bước.'
          : 'Echoes have limited charges; reaching a new rune refills them. The prompt above your hero shows each step.'}</p>
        <button ref={button} type="button" onClick={onClose}>{vi ? 'Đã hiểu, thử ngay' : 'Got it, try it'}</button>
      </footer>
    </section>
  </div>;
}

/**
 * The Echo steps as a progress strip under the arena on the first trails, so a new player always knows which
 * of the four Echo steps they are on. Built from the engine's trail objective.
 */
export function EchoSteps({ action, vi }: { action?: string; vi: boolean }) {
  const step = action === 'record' ? 1 : action === 'reach' || action === 'save' ? 2 : action === 'summon' ? 3
    : action === 'wait' || action === 'opening' || action === 'cross' ? 4 : 0;
  if (!step) return null;
  const labels = vi ? ['Ghi đường', 'Lên ấn, lưu', 'Gọi Echo', 'Echo giữ ấn, qua cổng'] : ['Record', 'Rune & save', 'Summon', 'Echo holds → cross'];
  return <div className="echo-steps" aria-label={vi ? `Echo, bước ${step} trên 4` : `Echo, step ${step} of 4`}>
    <span className="echo-steps-title">ECHO</span>
    {labels.map((label, i) => <span key={i} className={i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''}><b>{i + 1}</b>{label}</span>)}
  </div>;
}
