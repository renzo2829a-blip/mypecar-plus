'use strict';
// Personal (05): el asiento de Recibos por Honorarios se envía a la bandeja del 04. Si ya estaba enviado con los
// mismos montos, lo dice; nunca debe avisar «sin conexión» ni descargar un archivo cuando la bandeja sí funciona.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');

module.exports = [{
  nombre: 'Personal: el asiento de honorarios llega a la bandeja del 04 y reenviarlo no da «sin conexión»',
  limite: 60,
  async correr({ navegador, base }) {
    const { ctx, errores } = await nuevoContexto(navegador, base);
    try {
      const page = await ctx.newPage();
      await abrirModulo(page, base, '108 05 Personal Mypecar Plus.html', { empresaEsperada: 'ALFA PRUEBA' });
      await page.waitForTimeout(500); // la bandeja todavía no leyó lo publicado: antes de este arreglo esto daba «sin conexión»
      const descargas = []; page.on('download', d => descargas.push(d.suggestedFilename()));
      const enviar = () => page.evaluate(async () => {
        window.confirm = () => true;
        window.totalesRxHDelPeriodo = () => ({ recibos: 1, locadores: 1, bruto: 2000, ret: 160, adel: 0, otros: 0, desc: 160, neto: 1840, sinNumero: 0 });
        const msgs = []; const orig = window.showToast; window.showToast = (t) => { msgs.push(String(t)); };
        generarAsientoRxH();
        for (let i = 0; i < 40 && !msgs.length; i++) await new Promise(r => setTimeout(r, 100));
        window.showToast = orig; return msgs.join(' | ');
      });
      const m1 = await enviar();
      afirmar(/enviado al 04/.test(m1) && !/Sin conexión/.test(m1), 'Primer envío: ' + m1);
      const m2 = await enviar();
      afirmar(/ya estaba en la bandeja/.test(m2) && !/Sin conexión/.test(m2), 'Reenvío igual: ' + m2);
      afirmar(descargas.length === 0, 'No debería descargar archivos: ' + descargas.join(', '));
      sinErrores(errores, 'el envío de honorarios a la bandeja');
    } finally { await ctx.close(); }
  }
}];
