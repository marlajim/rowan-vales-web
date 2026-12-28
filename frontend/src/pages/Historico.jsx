import { useEffect, useState } from 'react';
import { Search, FileDown, RefreshCw, FileText, Trash2, Eye, X, ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { getVales, obtenerPdf, descargarPdf, eliminarVale, errorText, esWeb } from '../services/api';

const pad = value => String(value).padStart(2, '0');
const localDate = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const currentMonthRange = () => {
  const now = new Date();
  return {
    desde: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`,
    hasta: localDate(now)
  };
};
const fmt = value => {
  if (!value) return '—';
  const raw = String(value).slice(0, 10);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : raw;
};

export default function Historico() {
  const initialRange = currentMonthRange();
  const [vales, setVales] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [draftDesde, setDraftDesde] = useState(initialRange.desde);
  const [draftHasta, setDraftHasta] = useState(initialRange.hasta);
  const [desde, setDesde] = useState(initialRange.desde);
  const [hasta, setHasta] = useState(initialRange.hasta);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busy, setBusy] = useState(null);
  const [selected, setSelected] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewPdf, setPreviewPdf] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await getVales({
          desde,
          hasta,
          tipo: type || undefined,
          q: query,
          page
        });
        if (!active) return;
        setVales(result.items);
        setPagination(result.pagination);
      } catch {
        if (active) setError('No se pudo cargar el histórico. Cierra la app y vuelve a abrirla.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [desde, hasta, type, query, page, refreshKey]);

  useEffect(() => () => {
    if (previewPdf) URL.revokeObjectURL(previewPdf);
  }, [previewPdf]);

  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape') return;
      setDeleteTarget(null);
      setSelected(null);
      setPreviewPdf('');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function applyFilters(event) {
    event.preventDefault();
    if (!draftDesde || !draftHasta) {
      setError('Selecciona una fecha inicial y una fecha final.');
      return;
    }
    if (draftDesde > draftHasta) {
      setError('La fecha inicial no puede ser posterior a la fecha final.');
      return;
    }
    setDesde(draftDesde);
    setHasta(draftHasta);
    setPage(1);
  }

  function showCurrentMonth() {
    const range = currentMonthRange();
    setDraftDesde(range.desde);
    setDraftHasta(range.hasta);
    setDesde(range.desde);
    setHasta(range.hasta);
    setPage(1);
    setQuery('');
  }

  function closePreview() {
    setSelected(null);
    setPreviewPdf('');
  }

  async function openPreview(vale) {
    setPreviewLoading(true);
    setError('');
    try {
      const blob = await obtenerPdf(vale.id);
      setSelected(vale);
      setPreviewPdf(URL.createObjectURL(blob));
    } catch (err) {
      setError(errorText(err) || 'No se pudo abrir el PDF del vale.');
    } finally {
      setPreviewLoading(false);
    }
  }

  async function remove(deleteFile) {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusy(target.id);
    setError('');
    try {
      await eliminarVale(target.id, deleteFile);
      setDeleteTarget(null);
      if (selected?.id === target.id) closePreview();
      if (vales.length === 1 && page > 1) setPage(current => Math.max(1, current - 1));
      else setRefreshKey(key => key + 1);
    } catch (err) {
      setError(errorText(err) || 'No se pudo eliminar el vale.');
    } finally {
      setBusy(null);
    }
  }

  async function download(vale) {
    setBusy(vale.id);
    setError('');
    try {
      await descargarPdf(vale.id, vale.folio);
    } catch {
      setError('No se pudo abrir el PDF. Puede que se haya movido o borrado.');
    } finally {
      setBusy(null);
    }
  }

  const totalPages = Math.max(1, Number(pagination.totalPages) || 1);

  return (
    <div className="page-wrap">
      <div className="page-heading heading-row history-heading">
        <div>
          <p className="eyebrow">CONSULTA</p>
          <h1>Histórico de vales</h1>
          <p className="subheading">Consulta los documentos del periodo seleccionado.</p>
        </div>
      </div>

      <section className="panel history-panel">
        <form className="history-filter-form" onSubmit={applyFilters}>
          <div className="history-date-fields">
            <label className="history-filter-field" htmlFor="history-from">
              <span>Desde</span>
              <input id="history-from" type="date" value={draftDesde} onChange={e => setDraftDesde(e.target.value)}/>
            </label>
            <label className="history-filter-field" htmlFor="history-to">
              <span>Hasta</span>
              <input id="history-to" type="date" value={draftHasta} onChange={e => setDraftHasta(e.target.value)}/>
            </label>
            <label className="history-filter-field history-type-field" htmlFor="history-type">
              <span>Movimiento</span>
              <select id="history-type" value={type} onChange={e => { setType(e.target.value); setPage(1); }}>
                <option value="">Todos</option>
                <option value="ENTRADA">Entrada</option>
                <option value="SALIDA">Salida</option>
                <option value="ASIGNACION">Asignación</option>
                <option value="PRESTAMO">Préstamo</option>
              </select>
            </label>
            <button className="primary-button" type="submit"><CalendarDays size={16}/> Aplicar fechas</button>
            <button className="secondary-button" type="button" onClick={showCurrentMonth}>Mes actual</button>
          </div>
          <div className="history-search-row">
            <div className="search-box">
              <Search size={18}/>
              <label className="sr-only" htmlFor="history-search">Buscar en el periodo</label>
              <input id="history-search" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="Buscar folio, proyecto, responsable o artículo…"/>
            </div>
            <button className="secondary-button refresh" onClick={() => setRefreshKey(key => key + 1)} type="button" aria-label="Actualizar histórico"><RefreshCw size={16}/></button>
          </div>
        </form>

        {error && <div className="alert error" role="alert">{error}</div>}

        {loading ? (
          <div className="empty-state">Cargando vales…</div>
        ) : vales.length === 0 ? (
          <div className="empty-state">
            <FileText size={30}/>
            <b>{query ? 'No hay coincidencias en este periodo' : 'No hay vales en este periodo'}</b>
            <span>{query ? 'Prueba con otro texto de búsqueda.' : 'Prueba otro rango de fechas o consulta el mes actual.'}</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="history-table">
              <thead><tr>
                <th>Folio</th><th>Fecha</th><th>Movimiento</th><th>Proyecto origen</th>
                <th>Proyecto destino</th><th>Responsables</th><th>Acciones</th>
              </tr></thead>
              <tbody>
                {vales.map(vale => (
                  <tr key={vale.id}>
                    <td data-label="Folio"><b>{vale.folio}</b></td>
                    <td data-label="Fecha">{fmt(vale.fecha)}</td>
                    <td data-label="Movimiento"><span className={`status ${String(vale.tipo_movimiento).toLowerCase()}`}>{vale.tipo_movimiento}</span></td>
                    <td data-label="Proyecto origen">{vale.proyecto_origen || '—'}</td>
                    <td data-label="Proyecto destino">{vale.proyecto_destino || '—'}</td>
                    <td data-label="Responsables"><span>{vale.entregado_por || '—'}</span><small className="arrow-text">→ {vale.recibido_por || '—'}</small></td>
                    <td data-label="Acciones">
                      <div className="table-actions">
                        <button className="pdf-link" type="button" onClick={() => openPreview(vale)} disabled={previewLoading}><Eye size={16}/> Ver</button>
                        <button className="pdf-link" type="button" onClick={() => download(vale)} disabled={busy === vale.id}><FileDown size={16}/> {esWeb ? 'Descargar PDF' : 'Abrir PDF'}</button>
                        <button className="icon-button danger" type="button" onClick={() => setDeleteTarget(vale)} disabled={busy === vale.id} aria-label={`Eliminar vale ${vale.folio}`} title="Quitar del histórico"><Trash2 size={16}/></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && <div className="history-pagination">
          <span>{pagination.total} {pagination.total === 1 ? 'vale' : 'vales'} · 20 por página</span>
          <div className="pagination-controls">
            <button className="secondary-button" type="button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={loading || page <= 1}>
              <ChevronLeft size={16}/> Anterior
            </button>
            <span>Página {page} de {totalPages}</span>
            <button className="secondary-button" type="button" onClick={() => setPage(current => Math.min(totalPages, current + 1))} disabled={loading || page >= totalPages}>
              Siguiente <ChevronRight size={16}/>
            </button>
          </div>
        </div>}
      </section>

      {deleteTarget && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setDeleteTarget(null); }}>
          <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <div className="confirm-icon"><Trash2 size={22}/></div>
            <h2 id="delete-title">Quitar vale del histórico</h2>
            <p>El vale <strong>{deleteTarget.folio}</strong> se quitará del histórico y no podrás recuperarlo desde la app.</p>
            <p>{esWeb ? 'También se borrará el PDF guardado en la app. Las copias que hayas descargado se conservan.' : '¿Quieres borrar también el PDF? Si lo borras, se enviará a la Papelera.'}</p>
            <p style={{ overflowWrap: 'anywhere' }}><small>{deleteTarget.filePath}</small></p>
            <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
              <button className="secondary-button" type="button" onClick={() => setDeleteTarget(null)}>Cancelar</button>
              {!esWeb && <button className="secondary-button" type="button" onClick={() => remove(false)} disabled={busy === deleteTarget.id}>Quitar y conservar PDF</button>}
              <button className="danger-button" type="button" onClick={() => remove(true)} disabled={busy === deleteTarget.id}>{esWeb ? 'Eliminar vale' : 'Quitar y borrar PDF'}</button>
            </div>
          </section>
        </div>
      )}

      {selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) closePreview(); }}>
          <section className="preview-modal history-preview-modal" role="dialog" aria-modal="true" aria-labelledby="historic-preview-title">
            <div className="modal-heading">
              <div><p className="eyebrow">DOCUMENTO REGISTRADO</p><h2 id="historic-preview-title">Vale {selected.folio}</h2></div>
              <button className="icon-button" type="button" onClick={closePreview} aria-label="Cerrar vista previa"><X/></button>
            </div>
            <div className="pdf-preview-frame"><iframe title={`Vista previa del vale ${selected.folio}`} src={previewPdf}/></div>
            <div className="modal-actions">
              <button className="secondary-button" type="button" onClick={closePreview}>Cerrar</button>
              <button className="primary-button" type="button" onClick={() => download(selected)}><FileDown size={17}/> {esWeb ? 'Descargar PDF' : 'Abrir PDF'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}