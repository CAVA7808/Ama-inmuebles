import type { Giro } from './catalog';

export type Paquete = 'esencial' | 'plus' | 'total' | 'comercial' | 'industrial';
export type PolizaStatus = 'recibida' | 'en_investigacion' | 'aprobada' | 'aprobada_condicion' | 'rechazada' | 'emitida' | 'cancelada';

export interface PolicyRequest {
  id: string;
  owner_id: string;
  status: PolizaStatus;
  paquete: Paquete;
  municipio: string;
  direccion: string;
  tipo_inmueble: string;
  renta: number;
  moneda: 'MXN' | 'USD';
  precio_estimado: number | null;
  arrendador_nombre: string;
  arrendador_telefono: string;
  arrendador_email: string | null;
  inquilino_tipo: 'fisica' | 'moral';
  inquilino_nombre: string;
  inquilino_telefono: string | null;
  inquilino_email: string | null;
  obligado_nombre: string | null;
  obligado_telefono: string | null;
  documentos: string[];
  comentarios: string | null;
  notas_ama: string | null;
  numero_poliza: string | null;
  created_at: string;
  updated_at: string;
}

/** Paquetes del Módulo 2. `disponible: false` = aún sin afianzadora aliada. */
export const PAQUETES: { value: Paquete; giro: Giro; label: string; pct: number; minimo: number; resumen: string; disponible: boolean }[] = [
  { value: 'esencial', giro: 'residencial', label: 'Esencial', pct: 0.5, minimo: 4000, disponible: true,
    resumen: 'Investigación, contrato, pagaré, asesoría y juicio hasta recuperar el inmueble.' },
  { value: 'plus', giro: 'residencial', label: 'Plus', pct: 0.7, minimo: 5500, disponible: true,
    resumen: 'Todo lo de Esencial + cobranza desde el día 1, entrega con inventario fotográfico y mediación.' },
  { value: 'total', giro: 'residencial', label: 'Total', pct: 1, minimo: 8500, disponible: false,
    resumen: 'Todo lo de Plus + garantía de rentas hasta 6 meses con afianzadora aliada. Próximamente.' },
  { value: 'comercial', giro: 'comercial', label: 'Comercial', pct: 0.75, minimo: 10000, disponible: true,
    resumen: 'Investigación de la empresa, uso de suelo, contrato en MXN o USD, cobranza y juicio.' },
  { value: 'industrial', giro: 'industrial', label: 'Industrial', pct: 0.75, minimo: 25000, disponible: true,
    resumen: 'Lo de Comercial + entrega técnica de la nave con fotos y video y seguimiento trimestral.' },
];

export const POLIZA_STATUS: Record<PolizaStatus, { label: string; tone: 'warn' | 'ok' | 'bad' | 'muted' }> = {
  recibida: { label: 'Recibida', tone: 'warn' },
  en_investigacion: { label: 'En investigación', tone: 'warn' },
  aprobada: { label: 'Aprobada', tone: 'ok' },
  aprobada_condicion: { label: 'Aprobada con condición', tone: 'warn' },
  rechazada: { label: 'No aprobada', tone: 'bad' },
  emitida: { label: 'Póliza emitida', tone: 'ok' },
  cancelada: { label: 'Cancelada', tone: 'muted' },
};

export const INDUSTRIAL_TOPE = 300000;

/**
 * Precio estimado en MXN + IVA. Devuelve null cuando se necesita cotización a la medida
 * (industrial arriba del tope, o renta en USD sin tipo de cambio).
 */
export function precioPoliza(paquete: Paquete, renta: number, moneda: 'MXN' | 'USD'): number | null {
  const p = PAQUETES.find((x) => x.value === paquete);
  if (!p || !renta || renta <= 0 || moneda === 'USD') return null;
  if (paquete === 'industrial' && renta > INDUSTRIAL_TOPE) return null;
  return Math.max(Math.round(renta * p.pct), p.minimo);
}

export const mxn = (n: number) => '$' + Math.round(n).toLocaleString('es-MX');

/** Documentos que se piden según el tipo de inquilino (Módulo 2, sección 4). */
export function documentosRequeridos(tipo: 'fisica' | 'moral'): string[] {
  return tipo === 'fisica'
    ? ['INE o pasaporte del inquilino (no se acepta cédula profesional)', 'Comprobante de domicilio actual', '3 últimos recibos de nómina o estados de cuenta',
       'INE y comprobante de ingresos del obligado solidario', 'Autorización de investigación y declaración de beneficiario controlador y PEP firmadas (Anexo 3)']
    : ['Acta constitutiva y poderes', 'INE del representante legal', 'Constancia de situación fiscal y opinión de cumplimiento SAT',
       'Estructura accionaria: socios con 25% o más (beneficiario controlador)', 'Últimos estados financieros o declaración anual', 'Autorización de investigación y declaración de beneficiario controlador y PEP firmadas (Anexo 3)'];
}
