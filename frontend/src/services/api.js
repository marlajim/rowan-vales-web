import { createValePdf } from './webPdf';
import {
  webDeleteVale,
  webDownloadPdf,
  webGetPdf,
  webGetVales,
  webSaveVale,
} from './webStorage';

const isElectron = () => Boolean(window.rowan);

function bridge() {
  if (!isElectron()) {
    throw new Error('Esta función solo está disponible en la aplicación de escritorio.');
  }
  return window.rowan;
}

// CATÁLOGO
export async function getModelos() {
  if (isElectron()) return bridge().getModelos();

  const response = await fetch(`${import.meta.env.BASE_URL}catalogo/modelos.json`);
  if (!response.ok) throw new Error('No se pudo cargar el catálogo de modelos.');
  const modelos = await response.json();
  if (!Array.isArray(modelos)) throw new Error('El catálogo tiene un formato inválido.');
  return modelos.filter(modelo => modelo.activo !== false);
}

export const errorText = err =>
  String(err?.message || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

export async function previewVale(payload, firmas) {
  if (isElectron()) {
    const bytes = await bridge().previewVale(payload, firmas);
    return new Blob([bytes], { type: 'application/pdf' });
  }
  return createValePdf(payload, firmas);
}

export async function guardarVale(payload, firmas) {
  if (isElectron()) return bridge().guardarVale(payload, firmas);
  const pdf = await createValePdf(payload, firmas);
  return webSaveVale(payload, pdf);
}

export async function getVales(params = {}) {
  if (isElectron()) return bridge().getVales(params);
  return webGetVales(params);
}

export async function eliminarVale(id, deleteFile = false) {
  if (isElectron()) return bridge().eliminarVale(id, deleteFile);
  return webDeleteVale(id, deleteFile);
}

export async function obtenerPdf(id) {
  if (isElectron()) {
    const bytes = await bridge().obtenerPdf(id);
    return new Blob([bytes], { type: 'application/pdf' });
  }
  return webGetPdf(id);
}

export async function descargarPdf(id, folio = 'vale') {
  if (isElectron()) return bridge().descargarPdf(id);
  return webDownloadPdf(id, folio);
}
