// Sincroniza con EasyBroker las propiedades que AMA aprueba en el Panel, para que se publiquen
// en los portales conectados a la cuenta (Inmuebles24, Vivanuncios, Lamudi, Mercado Libre, Pincali...).
//
// Se llama de dos formas:
//   1) Database Webhook de Supabase en UPDATE y DELETE de "properties" (encabezado x-webhook-secret).
//      Publicada -> se crea o actualiza en EasyBroker como "published".
//      Deja de estar publicada o se borra -> pasa a "not_published" (sale de los portales).
//   2) Botón "Enviar a EasyBroker" del Panel AMA (sesión de un administrador): { "id": "<uuid>" }.
//
// Secretos (supabase secrets set ...):
//   EASYBROKER_API_KEY   llave de EasyBroker > Configuraciones > API para programadores
//   EASYBROKER_API_URL   opcional; por defecto https://api.easybroker.com/v1
//                        (pruebas: https://api.stagingeb.com/v1 con la llave pública de su documentación)
//   EASYBROKER_AGENT     opcional; correo del asesor de EasyBroker que se asigna a las propiedades
//   WEBHOOK_SECRET       el mismo valor que pones en el encabezado x-webhook-secret del webhook
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY ya vienen dentro de Supabase.
//
// La API key de EasyBroker nunca va en la app ni en la web: solo vive aquí, en el servidor.

import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (k: string) => (Deno.env.get(k) ?? '').trim();
const EB_URL = (env('EASYBROKER_API_URL') || 'https://api.easybroker.com/v1').replace(/\/+$/, '');
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));

type Prop = {
  id: string; status: string; operacion: 'venta' | 'renta'; giro: string; tipo: string;
  municipio: string; direccion: string; codigo_postal: string | null; precio: number | null; moneda: string;
  terreno_m2: number | null; construccion_m2: number | null; altura_m: number | null; kva: number | null;
  andenes: number | null; carga_ton_m2: number | null; recamaras: number | null; banos: number | null;
  estacionamientos: number | null; descripcion: string | null; fotos: string[]; eb_id: string | null;
};
type Webhook = { type: 'INSERT' | 'UPDATE' | 'DELETE'; table: string; record: Prop | null; old_record: Prop | null };

class EbError extends Error {}

async function eb(method: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(`${EB_URL}${path}`, {
    method,
    headers: { 'X-Authorization': env('EASYBROKER_API_KEY'), Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* respuesta no JSON */ }
  if (res.status === 404) return null;
  if (!res.ok) {
    const detalle = json?.errors ? JSON.stringify(json.errors) : json?.error ?? json?.message ?? text.slice(0, 300);
    throw new EbError(`EasyBroker ${res.status}: ${detalle}`);
  }
  return json;
}

// ---------- Tipo de inmueble ----------
// Los símbolos de EasyBroker se consultan en vivo (/property_types) y se buscan por su nombre en español.
const TIPO_EB: Record<string, string[]> = {
  'Nave industrial': ['Nave industrial', 'Bodega industrial', 'Bodega'],
  'Bodega': ['Bodega comercial', 'Bodega industrial', 'Bodega', 'Nave industrial'],
  'Terreno industrial': ['Terreno industrial', 'Terreno'],
  'Local comercial': ['Local comercial', 'Local', 'Local en centro comercial'],
  'Plaza comercial': ['Local en centro comercial', 'Edificio', 'Local comercial'],
  'Oficina': ['Oficina'],
  'Terreno comercial': ['Terreno comercial', 'Terreno'],
  'Casa': ['Casa'],
  'Departamento': ['Departamento'],
  'Terreno residencial': ['Terreno', 'Terreno residencial'],
  'Quinta campestre': ['Quinta', 'Casa de campo', 'Rancho', 'Casa'],
};
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

let tiposCache: { name: string; symbol: string }[] | null = null;
async function simboloTipo(tipo: string): Promise<string> {
  if (!tiposCache) {
    tiposCache = [];
    for (let page = 1; page <= 5; page++) {
      const r = await eb('GET', `/property_types?locale=es&limit=100&page=${page}`);
      tiposCache.push(...(r?.content ?? []));
      if (!r?.pagination?.next_page) break;
    }
  }
  for (const nombre of TIPO_EB[tipo] ?? [tipo]) {
    const t = tiposCache.find((x) => norm(x.name) === norm(nombre));
    if (t) return t.symbol;
  }
  throw new EbError(`EasyBroker no tiene un tipo equivalente a "${tipo}". Tipos disponibles: ${tiposCache.map((t) => t.name).join(', ')}`);
}

// ---------- Ubicación ----------
// EasyBroker exige "Colonia, Municipio, Nuevo León" tal como la tiene registrada para publicar en México.
const MUNICIPIO_EB: Record<string, string> = { 'Escobedo': 'General Escobedo', 'Santiago': 'Santiago' };
type Loc = { name: string; full_name: string; type: string };

async function colonia(p: Prop): Promise<string | null> {
  const texto = norm(p.direccion);
  const elegir = (locs: Loc[]) => {
    const colonias = locs.filter((l) => l.type === 'Neighborhood');
    // la colonia cuyo nombre aparezca en la dirección; la más larga gana ("Valle Oriente" antes que "Valle")
    const hit = colonias.filter((l) => texto.includes(norm(l.name))).sort((a, b) => b.name.length - a.name.length)[0];
    return hit?.full_name ?? (colonias.length === 1 ? colonias[0].full_name : null);
  };
  if (p.codigo_postal) {
    const r = await eb('GET', `/locations?postal_code=${encodeURIComponent(p.codigo_postal)}`);
    const hit = r ? elegir(r.localities ?? []) : null;
    if (hit) return hit;
  }
  for (const mun of new Set([MUNICIPIO_EB[p.municipio] ?? p.municipio, p.municipio])) {
    const r = await eb('GET', `/locations?query=${encodeURIComponent(`${mun}, Nuevo León`)}`);
    const hit = r ? elegir(r.localities ?? []) : null;
    if (hit) return hit;
  }
  return null;
}

// ---------- Ficha ----------
const fmt = (n: number) => n.toLocaleString('es-MX');
function descripcion(p: Prop): string {
  const datos = [
    p.construccion_m2 ? `Construcción: ${fmt(p.construccion_m2)} m²` : '',
    p.terreno_m2 ? `Terreno: ${fmt(p.terreno_m2)} m²` : '',
    p.altura_m ? `Altura libre: ${p.altura_m} m` : '',
    p.kva ? `Energía: ${fmt(p.kva)} kVA` : '',
    p.andenes ? `Andenes: ${p.andenes}` : '',
    p.carga_ton_m2 ? `Resistencia de piso: ${p.carga_ton_m2} ton/m²` : '',
  ].filter(Boolean);
  const cuerpo = [
    p.descripcion?.trim() || `${p.tipo} en ${p.operacion} en ${p.municipio}, Nuevo León.`,
    datos.length ? datos.join('\n') : '',
    'Asesoría inmobiliaria y jurídica: AMA Inmuebles y Capital. WhatsApp 81 1795 3766.',
  ].filter(Boolean).join('\n\n');
  return cuerpo.slice(0, 4000);
}

function fotoUrl(path: string): string {
  return `${env('SUPABASE_URL')}/storage/v1/object/public/media/${path.split('/').map(encodeURIComponent).join('/')}`;
}

async function ficha(p: Prop, ubicacion: string | null, status: 'published' | 'not_published') {
  if (!p.precio || p.precio <= 0) throw new EbError('La propiedad no tiene precio; EasyBroker lo exige.');
  const residencial = p.giro === 'residencial';
  const body: Record<string, unknown> = {
    internal_id: p.id,
    property_type: await simboloTipo(p.tipo),
    title: `${p.tipo} en ${p.operacion} · ${ubicacion?.split(',')[0] ?? p.municipio}`.slice(0, 120),
    description: descripcion(p),
    status,
    operations: [{ type: p.operacion === 'venta' ? 'sale' : 'rental', active: true, amount: Number(p.precio), currency: p.moneda, unit: 'total' }],
    location: { name: ubicacion ?? `${MUNICIPIO_EB[p.municipio] ?? p.municipio}, Nuevo León`, street: p.direccion, ...(p.codigo_postal ? { postal_code: p.codigo_postal } : {}) },
    show_exact_location: false,
    show_prices: true,
    construction_size: p.construccion_m2 ?? undefined,
    lot_size: p.terreno_m2 ?? undefined,
    images: (p.fotos ?? []).slice(0, 50).map((f) => ({ url: fotoUrl(f) })),
  };
  if (residencial) {
    body.bedrooms = p.recamaras ?? undefined;
    body.bathrooms = p.banos != null ? Math.floor(p.banos) : undefined;
    body.half_bathrooms = p.banos != null && p.banos % 1 ? 1 : undefined;
    body.parking_spaces = p.estacionamientos ?? undefined;
  }
  if (env('EASYBROKER_AGENT')) body.agent = env('EASYBROKER_AGENT');
  return body;
}

async function guardar(id: string, campos: Record<string, unknown>) {
  await db.from('properties').update({ ...campos, eb_sync_at: new Date().toISOString() }).eq('id', id);
}

/** Publica (o actualiza) la propiedad en EasyBroker. */
async function publicar(p: Prop) {
  const ubicacion = await colonia(p);
  // Sin colonia reconocida no se puede publicar en México: se sube como borrador para corregirla en EasyBroker.
  const status = ubicacion ? 'published' : 'not_published';
  const body = await ficha(p, ubicacion, status);
  const existe = await eb('GET', `/properties/${encodeURIComponent(p.eb_id ?? p.id)}`);
  const r = existe
    ? await eb('PATCH', `/properties/${encodeURIComponent(existe.public_id)}`, body)
    : await eb('POST', '/properties', body);
  const aviso = ubicacion ? null
    : 'No se reconoció la colonia. Quedó como borrador en EasyBroker: corrige la ubicación allá y publícala, o agrega el código postal y vuelve a enviar.';
  await guardar(p.id, { eb_id: r?.public_id ?? existe?.public_id ?? p.eb_id, eb_estado: status, eb_error: aviso });
  return { eb_id: r?.public_id, status, aviso };
}

/** La quita de los portales (no la borra de EasyBroker). */
async function retirar(p: Prop, borrada = false) {
  const id = p.eb_id ?? p.id;
  const r = await eb('PATCH', `/properties/${encodeURIComponent(id)}`, { status: 'not_published' });
  if (!borrada) await guardar(p.id, { eb_estado: r ? 'not_published' : null, eb_error: null });
  return { eb_id: r?.public_id ?? null, status: 'not_published' };
}

async function sincronizar(p: Prop, borrada = false) {
  try {
    if (!borrada && p.status === 'publicada') return await publicar(p);
    return await retirar(p, borrada);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!borrada) await guardar(p.id, { eb_estado: 'error', eb_error: msg.slice(0, 500) });
    return { error: msg };
  }
}

// ---------- Entrada ----------
async function esAdmin(req: Request): Promise<boolean> {
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!jwt) return false;
  const { data } = await db.auth.getUser(jwt);
  if (!data.user) return false;
  const { data: perfil } = await db.from('profiles').select('role').eq('id', data.user.id).single();
  return perfil?.role === 'admin';
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: CORS });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (!env('EASYBROKER_API_KEY')) return json({ omitido: 'Falta EASYBROKER_API_KEY' });

  const body = await req.json().catch(() => ({}));

  // 2) Botón del Panel AMA
  if (typeof body?.id === 'string') {
    if (!(await esAdmin(req))) return json({ error: 'Solo administradores' }, 403);
    const { data } = await db.from('properties').select('*').eq('id', body.id).single();
    if (!data) return json({ error: 'No existe la propiedad' }, 404);
    return json(await sincronizar(data as Prop));
  }

  // 1) Database Webhook
  if (!env('WEBHOOK_SECRET') || req.headers.get('x-webhook-secret') !== env('WEBHOOK_SECRET')) {
    return json({ error: 'No autorizado' }, 401);
  }
  const w = body as Webhook;
  if (w.table !== 'properties') return json({ ignorado: true });
  if (w.type === 'DELETE' && w.old_record) {
    return json(w.old_record.status === 'publicada' || w.old_record.eb_id ? await sincronizar(w.old_record, true) : { ignorado: true });
  }
  if (w.type === 'UPDATE' && w.record && w.old_record) {
    // Solo cuando cambia el estatus: así las escrituras de eb_* de esta misma función no provocan un ciclo.
    const cambio = w.record.status !== w.old_record.status;
    const salePublicada = w.old_record.status === 'publicada' || w.record.status === 'publicada';
    if (cambio && salePublicada) return json(await sincronizar(w.record));
  }
  return json({ ignorado: true });
});
