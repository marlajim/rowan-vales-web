import { useEffect, useMemo, useState, cloneElement, useId } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Eye,
  RotateCcw,
  LoaderCircle,
  X,
} from 'lucide-react';
import {
  compartirPdf,
  descargarPdf,
  errorText,
  esWeb,
  puedeCompartir,
  getModelos,
  guardarVale,
  previewVale,
} from '../services/api';
import SignaturePad from '../components/SignaturePad';

// En iPhone/iPad la descarga automática se atora: ahí se usa el botón
const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const emptyLine = () => ({
  key: crypto.randomUUID(),
  modelo_id: '',
  cantidad: '',
});
const today = () => new Date().toLocaleDateString('en-CA');
const blankForm = () => ({
  folio: '',
  codigo_formato: 'RWN-FOR-MAQ-VDA-84',
  solicita: '',
  fecha: today(),
  tipo_movimiento: 'SALIDA',
  proyecto_origen: '',
  proyecto_destino: '',
  entregado_por: '',
  recibido_por: '',
  cantidad_k01: '',
  cantidad_k02: '',
  total_bastidores: '',
  numero_envio: '',
  observaciones: '',
  detalles: [emptyLine()],
});

export default function NuevoVale() {
  const [modelos, setModelos] = useState([]);
  const [loadingModels, setLoadingModels] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(blankForm);
  const [firmas, setFirmas] = useState({ ENTREGA: '', RECIBE: '' });
  const [signatureKey, setSignatureKey] = useState(0);
  const [preview, setPreview] = useState(false);
  const [created, setCreated] = useState(null);
  const [askNew, setAskNew] = useState(false);
  const [previewPdf, setPreviewPdf] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  const totalPiezas = useMemo(
    () =>
      form.detalles.reduce(
        (sum, line) => sum + (Number(line.cantidad) || 0),
        0,
      ),
    [form.detalles],
  );
  useEffect(() => {
    getModelos()
      .then(setModelos)
      .catch(() =>
        setError(
          'No se pudo cargar el catálogo local de modelos. Revisa catalogo/modelos.json.',
        ),
      )
      .finally(() => setLoadingModels(false));
  }, []);
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  // Solo letras y espacios en los nombres
  const updateNombre = (key, value) =>
    update(key, value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, ''));
  const updateLine = (index, key, value) =>
    setForm((f) => ({
      ...f,
      detalles: f.detalles.map((line, i) =>
        i === index ? { ...line, [key]: value } : line,
      ),
    }));
  const addLine = () =>
    setForm((f) => ({ ...f, detalles: [...f.detalles, emptyLine()] }));
  const removeLine = (index) =>
    setForm((f) => ({
      ...f,
      detalles: f.detalles.filter((_, i) => i !== index),
    }));
  const reset = () => {
    setForm(blankForm());
    setFirmas({ ENTREGA: '', RECIBE: '' });
    setSignatureKey((key) => key + 1);
    setError('');
    setCreated(null);
    setAskNew(false);
  };

  function buildPayload() {
    return {
      ...form,
      cantidad_k01: Number(form.cantidad_k01 || 0),
      cantidad_k02: Number(form.cantidad_k02 || 0),
      numero_envio: form.numero_envio === '' ? 0 : Number(form.numero_envio),
      total_bastidores: Number(form.total_bastidores || 0),
      detalles: form.detalles.map((line) => {
        const model =
          modelos.find((item) => String(item.id) === String(line.modelo_id)) ||
          {};
        return {
          modelo_id: Number(line.modelo_id),
          cantidad: Number(line.cantidad),
          unidad: model.unidad || 'PZA',
          descripcion: model.descripcion || '',
          marca: model.marca || '',
          modelo: model.modelo || '',
        };
      }),
    };
  }

  const firmasPayload = () => [
    {
      tipo_firmante: 'ENTREGA',
      nombre: form.entregado_por,
      firma_png: firmas.ENTREGA,
    },
    {
      tipo_firmante: 'RECIBE',
      nombre: form.recibido_por,
      firma_png: firmas.RECIBE,
    },
  ];

  async function openPreview() {
    setError('');
    if (!firmas.ENTREGA || !firmas.RECIBE)
      return setError('Se necesitan las dos firmas.');
    setPreviewLoading(true);
    try {
      const blob = await previewVale(buildPayload(), firmasPayload());
      setPreviewPdf(URL.createObjectURL(blob));
      setPreview(true);
    } catch (err) {
      setError(errorText(err) || 'No se pudo generar la vista previa.');
    } finally {
      setPreviewLoading(false);
    }
  }

  function closePreview() {
    setPreview(false);
    if (previewPdf) URL.revokeObjectURL(previewPdf);
    setPreviewPdf('');
  }

  async function submit() {
    setError('');
    setSaving(true);
    try {
      const saved = await guardarVale(buildPayload(), firmasPayload());
      if (saved.canceled) return;
      closePreview();
      setCreated(saved);
      setAskNew(true);
      // En web no hay diálogo de guardar: se descarga al generar
      if (esWeb && !esIOS) await descargar(saved);
    } catch (err) {
      setError(errorText(err) || 'No se pudo guardar el vale.');
    } finally {
      setSaving(false);
    }
  }

  async function descargar(vale) {
    try {
      await descargarPdf(vale.id, vale.folio);
    } catch {
      setError(
        'El vale se guardó, pero no se pudo descargar. Intenta desde el Histórico.',
      );
    }
  }

  useEffect(() => {
    if (!preview) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) closePreview();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (created)
    return (
      <div className="page-wrap">
        <div className="page-heading">
          <p className="eyebrow">VALE GENERADO</p>
          <h1>El vale está listo</h1>
          <p className="subheading">
            Folio {created.folio}. El documento incluye ambas firmas.
          </p>
        </div>
        <section className="panel success-panel" role="status">
          <div className="success-mark">✓</div>
          <h2>Vale guardado correctamente</h2>
          <p>
            {esWeb
              ? 'El vale quedó en el histórico de este dispositivo.'
              : 'El PDF se guardó en la ubicación que seleccionaste.'}
          </p>
          {esWeb && (
            <div className="button-row success-actions">
              <button
                className="primary-button"
                type="button"
                onClick={() => descargar(created)}
              >
                Descargar PDF
              </button>
              {puedeCompartir() && (
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() =>
                    compartirPdf(created.id, created.folio).catch(() =>
                      setError('No se pudo compartir el PDF.'),
                    )
                  }
                >
                  Guardar o compartir
                </button>
              )}
            </div>
          )}
          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}
          {created.filePath && (
            <p className="saved-location">{created.filePath}</p>
          )}
        </section>
        {askNew && (
          <section className="panel next-panel">
            <h2>¿Deseas generar otro vale?</h2>
            <p>
              Elige si quieres comenzar vacío o conservar los datos capturados.
            </p>
            <div className="button-row">
              <button className="primary-button" type="button" onClick={reset}>
                <Plus size={16} /> Nuevo vale vacío
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setCreated(null);
                  setAskNew(false);
                  setError('');
                  update('folio', '');
                }}
              >
                <RotateCcw size={16} /> Conservar valores
              </button>
            </div>
          </section>
        )}
      </div>
    );

  return (
    <div className="page-wrap">
      <div className="page-heading heading-row">
        <div>
          <p className="eyebrow">MOVIMIENTOS</p>
          <h1>Generar vale</h1>
          <p className="subheading">
            Captura los datos, revisa la vista previa y genera el documento.
          </p>
        </div>
        <button type="button" className="secondary-button" onClick={reset}>
          <RotateCcw size={16} /> Limpiar formulario
        </button>
      </div>
      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          openPreview();
        }}
      >
        <section className="panel">
          <div className="section-title">
            <span>01</span>
            <div>
              <h2>Información general</h2>
              <p>Datos principales del movimiento</p>
            </div>
          </div>
          <div className="form-grid">
            <Field label="Folio" required>
              <input
                value={form.folio}
                onChange={(e) => update('folio', e.target.value)}
                placeholder="Ej. VB-00129"
                required
                maxLength="30"
              />
            </Field>
            <Field label="Vale de maquila (código)" required>
              <input
                value={form.codigo_formato}
                onChange={(e) => update('codigo_formato', e.target.value)}
                placeholder="RWN-FOR-MAQ-VDA-84"
                required
                maxLength="40"
              />
            </Field>
            <Field label="Fecha" required>
              <input
                type="date"
                value={form.fecha}
                onChange={(e) => update('fecha', e.target.value)}
                required
              />
            </Field>
            <Field label="Tipo de movimiento" required>
              <select
                value={form.tipo_movimiento}
                onChange={(e) => update('tipo_movimiento', e.target.value)}
              >
                <option value="ENTRADA">Entrada</option>
                <option value="SALIDA">Salida</option>
                <option value="ASIGNACION">Asignación</option>
                <option value="PRESTAMO">Préstamo</option>
              </select>
            </Field>
            <Field label="Número de envío">
              <input
                type="number"
                min="0"
                value={form.numero_envio}
                onChange={(e) => update('numero_envio', e.target.value)}
                placeholder="Número"
              />
            </Field>
            <Field label="Proyecto origen" required>
              <input
                value={form.proyecto_origen}
                onChange={(e) => update('proyecto_origen', e.target.value)}
                placeholder="Proyecto de salida"
                required
                maxLength="150"
              />
            </Field>
            <Field label="Proyecto destino" required>
              <input
                value={form.proyecto_destino}
                onChange={(e) => update('proyecto_destino', e.target.value)}
                placeholder="Proyecto de entrada"
                required
                maxLength="150"
              />
            </Field>
          </div>
        </section>
        <section className="panel">
          <div className="section-title">
            <span>02</span>
            <div>
              <h2>Responsables</h2>
              <p>Personas que participan en el movimiento</p>
            </div>
          </div>
          <div className="form-grid">
            <Field label="Solicita" required>
              <input
                value={form.solicita}
                onChange={(e) => updateNombre('solicita', e.target.value)}
                placeholder="Nombre completo"
                required
                maxLength="150"
              />
            </Field>
            <Field label="Entregado por" required>
              <input
                value={form.entregado_por}
                onChange={(e) => updateNombre('entregado_por', e.target.value)}
                placeholder="Nombre completo"
                required
                maxLength="150"
              />
            </Field>
            <Field label="Recibido por" required>
              <input
                value={form.recibido_por}
                onChange={(e) => updateNombre('recibido_por', e.target.value)}
                placeholder="Nombre completo"
                required
                maxLength="150"
              />
            </Field>
          </div>
        </section>
        <section className="panel">
          <div className="section-title">
            <span>03</span>
            <div>
              <h2>Tipo de habitación y bastidores</h2>
              <p>Cantidades y modelos incluidos</p>
            </div>
          </div>
          <div className="form-grid three">
            <Field label="Habitaciones K01">
              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={form.cantidad_k01}
                onChange={(e) => update('cantidad_k01', e.target.value)}
              />
            </Field>
            <Field label="Habitaciones K02">
              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={form.cantidad_k02}
                onChange={(e) => update('cantidad_k02', e.target.value)}
              />
            </Field>
            <Field label="Total de bastidores">
              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={form.total_bastidores}
                onChange={(e) => update('total_bastidores', e.target.value)}
              />
            </Field>
          </div>
          <div className="items">
            <h3>Artículos del vale</h3>
            {form.detalles.map((line, index) => (
              <div className="item-row" key={line.key}>
                <span className="item-number">{index + 1}</span>
                <label className="item-field">
                  <span>Modelo / artículo</span>
                  <select
                    value={line.modelo_id}
                    onChange={(e) =>
                      updateLine(index, 'modelo_id', e.target.value)
                    }
                    required
                  >
                    <option value="">
                      {loadingModels
                        ? 'Cargando modelos…'
                        : 'Selecciona un modelo'}
                    </option>
                    {modelos.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.descripcion} · {m.marca} · {m.modelo}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="item-field">
                  <span>Cantidad</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    placeholder="0"
                    value={line.cantidad}
                    onChange={(e) =>
                      updateLine(index, 'cantidad', e.target.value)
                    }
                    required
                  />
                </label>
                <button
                  type="button"
                  className="icon-button danger"
                  onClick={() => removeLine(index)}
                  disabled={form.detalles.length === 1}
                  aria-label={`Eliminar artículo ${index + 1}`}
                  title="Quitar artículo"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
            <div className="items-footer">
              <button
                type="button"
                className="secondary-button"
                onClick={addLine}
              >
                <Plus size={16} /> Agregar artículo
              </button>
              <p>
                Total de piezas <strong>{totalPiezas}</strong>
              </p>
            </div>
          </div>
          <Field label="Observaciones">
            <textarea
              rows="3"
              value={form.observaciones}
              onChange={(e) => update('observaciones', e.target.value)}
              placeholder="Información adicional (opcional)"
              maxLength="600"
            />
          </Field>
        </section>
        <section className="panel signature-panel">
          <div className="section-title">
            <span>04</span>
            <div>
              <h2>Firmas</h2>
              <p>Firma de entrega y recepción</p>
            </div>
          </div>
          <div className="sign-grid">
            <SignaturePad
              key={`entrega-${signatureKey}`}
              label="Firma de quien entrega"
              onChange={(v) => setFirmas((f) => ({ ...f, ENTREGA: v }))}
            />
            <SignaturePad
              key={`recibe-${signatureKey}`}
              label="Firma de quien recibe"
              onChange={(v) => setFirmas((f) => ({ ...f, RECIBE: v }))}
            />
          </div>
        </section>
        <div className="form-actions">
          <span>La vista previa no guarda información.</span>
          <button className="primary-button" type="submit" disabled={saving}>
            {previewLoading ? (
              <LoaderCircle className="spin" size={17} />
            ) : (
              <Eye size={17} />
            )}{' '}
            Vista previa <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>

      {preview && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePreview();
          }}
        >
          <section
            className="preview-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="preview-title"
          >
            <div className="modal-heading">
              <div>
                <p className="eyebrow">REVISIÓN FINAL</p>
                <h2 id="preview-title">Vista previa del vale</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={closePreview}
                aria-label="Cerrar vista previa"
              >
                <X />
              </button>
            </div>
            <div className="pdf-preview-frame">
              {previewPdf ? (
                <iframe
                  title={`Vista previa del vale ${form.folio}`}
                  src={previewPdf}
                />
              ) : (
                <div className="empty-state">Preparando vista previa…</div>
              )}
            </div>
            {error && (
              <div className="alert error" role="alert">
                {error}
              </div>
            )}
            <div className="modal-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={closePreview}
              >
                Seguir editando
              </button>
              <button
                className="primary-button"
                type="button"
                disabled={saving}
                onClick={submit}
              >
                {saving ? (
                  <LoaderCircle className="spin" size={17} />
                ) : (
                  <Save size={17} />
                )}{' '}
                {saving
                  ? 'Guardando…'
                  : esWeb && !esIOS
                    ? 'Generar y descargar'
                    : 'Generar vale'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
function Field({ label, required, children }) {
  const id = useId();
  const control = cloneElement(children, { id: children.props.id || id });
  return (
    <div className="field">
      <label htmlFor={children.props.id || id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {control}
    </div>
  );
}
