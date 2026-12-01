// Aviso automático a AMA cuando llega una propiedad nueva o un interesado.
// Se dispara con un Database Webhook de Supabase (INSERT en "properties" y en "leads").
//
// Secretos (supabase secrets set ...):
//   RESEND_API_KEY        llave de https://resend.com para mandar correo
//   AVISOS_EMAIL_FROM     remitente verificado, p. ej. "AMA <avisos@amainmuebles.mx>"
//   AVISOS_EMAIL_TO       correo del equipo AMA que recibe los avisos (amacorporativo@gmail.com)
//   WHATSAPP_TOKEN        token permanente de WhatsApp Cloud API (Meta for Developers)
//   WHATSAPP_PHONE_ID     id del número emisor en WhatsApp Cloud API
//   WHATSAPP_TO           WhatsApp del equipo AMA: 528117953766
//   WHATSAPP_TEMPLATE     nombre de la plantilla aprobada (1 variable de texto en el cuerpo)
//   WEBHOOK_SECRET        el mismo valor que pongas en el encabezado x-webhook-secret del webhook
// Cualquier canal sin sus secretos simplemente se omite.

type Payload = { type: 'INSERT'; table: 'properties' | 'leads'; record: Record<string, unknown> };

const env = (k: string) => Deno.env.get(k) ?? '';

function texto(p: Payload): { asunto: string; cuerpo: string } {
  const r = p.record;
  if (p.table === 'properties') {
    const sesion = r.sesion ? ` Pidió sesión de ${String(r.sesion).replaceAll('_', ' + ')}.` : '';
    return {
      asunto: `Nueva propiedad por revisar: ${r.tipo} en ${r.municipio}`,
      cuerpo: `Nueva propiedad por revisar: ${r.tipo} en ${r.municipio} (${r.operacion}), ${r.direccion}.${sesion} Revísala en el Panel AMA.`,
    };
  }
  return {
    asunto: `Nuevo interesado: ${r.nombre}`,
    cuerpo: `Nuevo interesado: ${r.nombre}, tel. ${r.telefono}.${r.mensaje ? ` Mensaje: "${r.mensaje}".` : ''} Ver en el Panel AMA.`,
  };
}

async function correo(asunto: string, cuerpo: string) {
  if (!env('RESEND_API_KEY') || !env('AVISOS_EMAIL_TO')) return 'omitido';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env('AVISOS_EMAIL_FROM'), to: [env('AVISOS_EMAIL_TO')], subject: asunto, text: cuerpo }),
  });
  return res.ok ? 'enviado' : `error ${res.status}`;
}

async function whatsapp(cuerpo: string) {
  if (!env('WHATSAPP_TOKEN') || !env('WHATSAPP_PHONE_ID') || !env('WHATSAPP_TO')) return 'omitido';
  const res = await fetch(`https://graph.facebook.com/v21.0/${env('WHATSAPP_PHONE_ID')}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('WHATSAPP_TOKEN')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: env('WHATSAPP_TO'),
      type: 'template',
      template: {
        name: env('WHATSAPP_TEMPLATE') || 'aviso_ama',
        language: { code: 'es_MX' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: cuerpo.slice(0, 1000) }] }],
      },
    }),
  });
  return res.ok ? 'enviado' : `error ${res.status}`;
}

Deno.serve(async (req) => {
  if (env('WEBHOOK_SECRET') && req.headers.get('x-webhook-secret') !== env('WEBHOOK_SECRET')) {
    return new Response('No autorizado', { status: 401 });
  }
  const payload = (await req.json()) as Payload;
  if (payload.type !== 'INSERT') return new Response('ignorado');
  const { asunto, cuerpo } = texto(payload);
  const [mail, wa] = await Promise.all([correo(asunto, cuerpo), whatsapp(cuerpo)]);
  return Response.json({ correo: mail, whatsapp: wa });
});
