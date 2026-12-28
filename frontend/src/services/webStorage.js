const DB_NAME = 'rowan-vales-web';
const DB_VERSION = 1;
const HISTORY_STORE = 'vales';
const PDF_STORE = 'pdfs';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        const store = db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
        store.createIndex('folio', 'folio', { unique: true });
      }
      if (!db.objectStoreNames.contains(PDF_STORE)) {
        db.createObjectStore(PDF_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('No se pudo abrir el almacenamiento local.'));
    request.onblocked = () => reject(new Error('Cierra otras pestañas de Rowan Vales para actualizar el almacenamiento.'));
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Error al acceder al almacenamiento local.'));
  });
}

async function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('No se pudo completar la operación.'));
    transaction.onabort = () => reject(transaction.error || new Error('La operación fue cancelada.'));
  });
}

export async function webSaveVale(vale, pdfBlob) {
  const db = await openDatabase();
  const id = `${Date.now()}-${crypto.randomUUID()}`;
  const folio = vale.folio.trim();
  const record = { ...vale, id, createdAt: new Date().toISOString(), storage: 'indexeddb' };
  try {
    const tx = db.transaction([HISTORY_STORE, PDF_STORE], 'readwrite');
    const history = tx.objectStore(HISTORY_STORE);
    const existing = await requestResult(history.index('folio').get(folio));
    if (existing) {
      tx.abort();
      throw new Error(`Ya existe un vale con el folio ${folio}.`);
    }
    history.add(record);
    tx.objectStore(PDF_STORE).put({ id, blob: pdfBlob, folio });
    await transactionDone(tx);
    return { id, folio, local: true };
  } finally {
    db.close();
  }
}

export async function webGetVales(filters = {}) {
  const db = await openDatabase();
  try {
    const tx = db.transaction(HISTORY_STORE, 'readonly');
    const all = await requestResult(tx.objectStore(HISTORY_STORE).getAll());
    await transactionDone(tx);
    let items = all.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    if (filters.desde) items = items.filter(x => String(x.fecha || '') >= filters.desde);
    if (filters.hasta) items = items.filter(x => String(x.fecha || '') <= filters.hasta);
    if (filters.tipo) items = items.filter(x => x.tipo_movimiento === filters.tipo);
    const q = String(filters.q || '').trim().toLocaleLowerCase('es');
    if (q) {
      items = items.filter(x => [x.folio, x.proyecto_origen, x.proyecto_destino, x.entregado_por, x.recibido_por, x.solicita,
        ...(x.detalles || []).flatMap(d => [d.descripcion, d.modelo, d.marca])].join(' ').toLocaleLowerCase('es').includes(q));
    }
    const total = items.length;
    const limit = 20;
    const page = Math.max(1, Number(filters.page) || 1);
    return { items: items.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  } finally {
    db.close();
  }
}

export async function webGetPdf(id) {
  const db = await openDatabase();
  try {
    const tx = db.transaction(PDF_STORE, 'readonly');
    const record = await requestResult(tx.objectStore(PDF_STORE).get(id));
    await transactionDone(tx);
    if (!record?.blob) throw new Error('No se encontró el PDF guardado en este dispositivo.');
    return record.blob;
  } finally {
    db.close();
  }
}

export async function webDeleteVale(id, deleteFile = false) {
  const db = await openDatabase();
  try {
    const tx = db.transaction([HISTORY_STORE, PDF_STORE], 'readwrite');
    tx.objectStore(HISTORY_STORE).delete(id);
    if (deleteFile) tx.objectStore(PDF_STORE).delete(id);
    await transactionDone(tx);
    return { success: true };
  } finally {
    db.close();
  }
}

export async function webDownloadPdf(id, folio = 'vale') {
  const blob = await webGetPdf(id);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Vale-${String(folio).replace(/[^a-z0-9_-]/gi, '_')}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // iOS lee el archivo hasta que se toca "Guardar": no liberarlo enseguida
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
