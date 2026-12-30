// Envío del formulario de contacto y de la newsletter (páginas en español e inglés).
export function conectarFormulario(form: HTMLFormElement | null, tipo: 'contacto' | 'newsletter') {
  const ok = form?.querySelector<HTMLElement>('[data-ok]');
  const error = form?.querySelector<HTMLElement>('[data-error]');
  const boton = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!form || !ok || !error || !boton) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ok.hidden = error.hidden = true;
    boton.disabled = true;
    const datos: Record<string, unknown> = Object.fromEntries(new FormData(form));
    // De los desplegables se manda el texto que ve el cliente, no el código interno.
    form.querySelectorAll('select').forEach((s) => { datos[s.name] = s.selectedOptions[0]?.textContent ?? ''; });
    datos.privacidad = datos.privacidad === 'on';
    let enviado = false;
    try {
      const res = await fetch('/api/contacto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...datos, tipo }) });
      enviado = res.ok;
    } catch {}
    boton.disabled = false;
    (enviado ? ok : error).hidden = false;
    if (enviado) form.reset(); // si falla no se borra lo escrito
  });
}
