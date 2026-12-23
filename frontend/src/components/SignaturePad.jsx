import { useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';

export default function SignaturePad({ label, onChange, resetKey = 0 }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const inkRef = useRef(false);
  const length = useRef(0);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;

    const resize = () => {
      const old = canvas.toDataURL('image/png');
      const hadInk = inkRef.current;
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.max(window.devicePixelRatio || 1, 1);

      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);

      const ctx = canvas.getContext('2d');

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#173653';
      ctx.fillStyle = '#173653';

      if (hadInk) {
        const img = new Image();

        img.onload = () => {
          ctx.drawImage(img, 0, 0, rect.width, rect.height);
        };

        img.src = old;
      }
    };

    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect();

    return {
      x: e.clientX - r.left,
      y: e.clientY - r.top
    };
  };

  const start = (e) => {
    e.preventDefault();

    const c = canvasRef.current;
    c.setPointerCapture(e.pointerId);

    drawing.current = true;
    last.current = point(e);

    const ctx = c.getContext('2d');

    ctx.beginPath();
    ctx.arc(
      last.current.x,
      last.current.y,
      1.1,
      0,
      Math.PI * 2
    );
    ctx.fill();
  };

  const move = (e) => {
    if (!drawing.current) return;

    const p = point(e);
    const ctx = canvasRef.current.getContext('2d');

    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    length.current += Math.hypot(p.x - last.current.x, p.y - last.current.y);
    last.current = p;

    // Un toque o un punto no cuenta como firma
    if (length.current < 40) return;

    inkRef.current = true;
    setHasInk(true);
  };

  const stop = () => {
    if (drawing.current && inkRef.current) onChange(canvasRef.current.toDataURL('image/png'));
    drawing.current = false;
    last.current = null;
  };

  function clear() {
    const c = canvasRef.current;

    if (!c) return;

    const ctx = c.getContext('2d');

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.restore();

    inkRef.current = false;
    length.current = 0;
    setHasInk(false);

    onChange('');
  }

  return (
    <div className="signature">
      <div className="signature-head">
        <label>{label}</label>

        <button
          type="button"
          className="text-button"
          onClick={clear}
          aria-label={`Limpiar firma de ${label}`}
        >
          <Eraser size={15} />
          Limpiar
        </button>
      </div>

      <canvas
        ref={canvasRef}
        className="signature-canvas"
        aria-label={`Área para dibujar la firma: ${label}`}
        role="img"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
      />

      <small>
        {hasInk
          ? 'Firma capturada.'
          : 'Firma aquí con el dedo, lápiz o mouse.'}
      </small>
    </div>
  );
}