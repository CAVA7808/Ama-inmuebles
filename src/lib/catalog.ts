export type Operacion = 'venta' | 'renta';
export type Giro = 'industrial' | 'comercial' | 'residencial';
export type Status = 'en_revision' | 'publicada' | 'rechazada';
export type Sesion = 'fotos' | 'fotos_video' | 'fotos_video_dron';

export interface Property {
  id: string;
  owner_id: string;
  status: Status;
  operacion: Operacion;
  giro: Giro;
  tipo: string;
  municipio: string;
  direccion: string;
  codigo_postal: string | null;
  precio: number | null;
  moneda: 'MXN' | 'USD';
  terreno_m2: number | null;
  construccion_m2: number | null;
  altura_m: number | null;
  kva: number | null;
  andenes: number | null;
  carga_ton_m2: number | null;
  recamaras: number | null;
  banos: number | null;
  estacionamientos: number | null;
  descripcion: string | null;
  fotos: string[];
  video: string | null;
  sesion: Sesion | null;
  created_at: string;
  published_at: string | null;
  eb_id: string | null;
  eb_estado: 'published' | 'not_published' | 'error' | null;
  eb_error: string | null;
  eb_sync_at: string | null;
}

export const MUNICIPIOS = [
  'Apodaca', 'Escobedo', 'Guadalupe', 'Monterrey', 'Pesquería',
  'San Pedro Garza García', 'Santa Catarina', 'Santiago',
];

export const TIPOS: Record<Giro, string[]> = {
  industrial: ['Nave industrial', 'Bodega', 'Terreno industrial'],
  comercial: ['Local comercial', 'Plaza comercial', 'Oficina', 'Terreno comercial'],
  residencial: ['Casa', 'Departamento', 'Terreno residencial', 'Quinta campestre'],
};

export const SESIONES: { value: Sesion | null; label: string }[] = [
  { value: null, label: 'No, ya subo mis fotos' },
  { value: 'fotos', label: 'Fotos profesionales · desde $2,000 MXN' },
  { value: 'fotos_video', label: 'Fotos + video · desde $4,500 MXN' },
  { value: 'fotos_video_dron', label: 'Fotos + video + dron · desde $6,500 MXN' },
];

export const STATUS_LABEL: Record<Status, string> = {
  en_revision: 'En revisión',
  publicada: 'Publicada',
  rechazada: 'No aprobada',
};

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : '');

export function money(p: Pick<Property, 'precio' | 'moneda' | 'operacion'>): string {
  if (!p.precio || p.precio <= 0) return 'Precio a consultar';
  const v = '$' + Math.round(p.precio).toLocaleString('es-MX') + ' ' + p.moneda;
  return p.operacion === 'renta' ? v + ' /mes' : v;
}

export function specs(p: Property): string[] {
  const out: string[] = [];
  const n = (x: number) => x.toLocaleString('es-MX');
  if (p.construccion_m2) out.push(`${n(p.construccion_m2)} m² const.`);
  if (p.terreno_m2) out.push(`${n(p.terreno_m2)} m² terreno`);
  if (p.giro === 'industrial') {
    if (p.altura_m) out.push(`${p.altura_m} m altura libre`);
    if (p.kva) out.push(`${n(p.kva)} kVA`);
    if (p.andenes) out.push(`${p.andenes} andenes`);
    if (p.carga_ton_m2) out.push(`${p.carga_ton_m2} ton/m²`);
  }
  if (p.giro === 'residencial') {
    if (p.recamaras) out.push(`${p.recamaras} rec.`);
    if (p.banos) out.push(`${p.banos} baños`);
    if (p.estacionamientos) out.push(`${p.estacionamientos} autos`);
  }
  return out;
}

/** Número de WhatsApp de AMA en formato internacional sin "+", p. ej. 5218112345678. */
export const WHATSAPP = process.env.EXPO_PUBLIC_AMA_WHATSAPP || '528117953766';
export const AMA_TEL = '81 1795 3766';
export const AMA_EMAIL = process.env.EXPO_PUBLIC_AMA_EMAIL || 'amacorporativo@gmail.com';

/** Enlace wa.me; acepta números de 10 dígitos de México y les antepone 52. */
export function whatsappLink(text: string, phone: string = WHATSAPP): string | null {
  let d = phone.replace(/\D/g, '');
  if (d.length === 10) d = '52' + d;
  return d.length >= 11 ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : null;
}
