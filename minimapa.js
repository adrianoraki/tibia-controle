// TibiaHub — mini-mapa para mostrar um ponto (NPC) dentro da própria página, sem abrir o Mapa.
// Mapa: cópia local do TibiaMaps (MIT). Uso: el.innerHTML = miniMapa.html({ nome, sub, x, y, z }); depois miniMapa.ajustar(el).
(() => {
  const B = { xMin: 31744, yMin: 30976, w: 2560, h: 2048 };
  const IMG = (z) => `/mapas/floor-${String(z).padStart(2, '0')}-map.png`;
  const foto = (n) => (typeof imgAnimada === 'function' && typeof urlItemWiki === 'function' ? imgAnimada(urlItemWiki(n), '', n, 'bn-foto', '🧑') : '🧑');
  const ok = (x, y, z) => x >= B.xMin && x < B.xMin + B.w && y >= B.yMin && y < B.yMin + B.h && z >= 0 && z <= 15;

  function html({ nome, sub = '', x, y, z }, extra = '') {
    x = +x; y = +y; z = +z;
    if (!ok(x, y, z)) return '<p class="muted">Sem posição no mapa para este NPC.</p>';
    return `<div class="mm-box">
      <div class="bn-mapa-cab"><div>${foto(nome)}<span><b>${esc(nome)}</b><small>${esc(sub)}${sub ? ' · ' : ''}${x}, ${y}, andar ${z}</small></span></div>
        <div class="bn-zoom"><button type="button" data-mm-zoom="-1" aria-label="Diminuir zoom">−</button><button type="button" data-mm-zoom="1" aria-label="Aumentar zoom">+</button><button type="button" data-mm-zoom="0" title="Centralizar" aria-label="Centralizar">◎</button></div></div>
      <div class="mm-andares" role="group" aria-label="Andar">
        <button type="button" data-mm-andar="-1" title="Subir um andar" aria-label="Subir um andar">▲ Subir</button>
        <span class="mm-andar" aria-live="polite">${nomeAndar(z)}</span>
        <button type="button" data-mm-andar="1" title="Descer um andar" aria-label="Descer um andar">▼ Descer</button>
        <button type="button" data-mm-andar="terreo" title="Ver no térreo (andar 7)">🏠 Térreo</button>
        <button type="button" data-mm-andar="npc" title="Voltar ao andar do NPC" ${z === 7 ? 'hidden' : ''}>📍 Andar do NPC</button></div>
      <div class="bn-vista mm-vista" data-x="${x}" data-y="${y}" data-z="${z}" data-zn="${z}" data-s="3" data-ox="0" data-oy="0" role="img" aria-label="Mapa com a posição de ${esc(nome)}">
        <img class="bn-img" src="${IMG(z)}" alt="" width="${B.w}" height="${B.h}" draggable="false">
        <div class="bn-marca"><span class="mp-npc-anel"></span>${foto(nome)}<span class="mp-npc-rot">${esc(nome)}</span></div>
      </div>${extra}
      <p class="dica">Arraste para olhar em volta. Mapa: <a href="https://tibiamaps.io" target="_blank" rel="noopener noreferrer">TibiaMaps.io</a> (MIT) · posição: TibiaWiki (CC BY-SA).</p></div>`;
  }
  // andar 7 = térreo; menor sobe, maior desce (subsolo)
  function nomeAndar(z) { return z === 7 ? 'Andar 7 · térreo' : z < 7 ? `Andar ${z} · ${7 - z} acima do térreo` : `Andar ${z} · ${z - 7} abaixo do térreo`; }
  function trocarAndar(v, z) {
    z = Math.max(0, Math.min(15, z)); v.dataset.z = z; const zn = +v.dataset.zn;
    const img = v.querySelector('.bn-img'); if (img) img.src = IMG(z);
    v.classList.toggle('fora', z !== zn);
    const box = v.closest('.mm-box');
    const rot = box?.querySelector('.mm-andar'); if (rot) rot.textContent = nomeAndar(z) + (z !== zn ? ` · o NPC está no andar ${zn}` : '');
    const bn = box?.querySelector('[data-mm-andar="npc"]'); if (bn) bn.hidden = z === zn;
  }
  function posicionar(v) {
    const img = v.querySelector('.bn-img'), mk = v.querySelector('.bn-marca'); if (!img || !mk) return;
    const x = +v.dataset.x, y = +v.dataset.y, s = +v.dataset.s || 3, ox = +v.dataset.ox || 0, oy = +v.dataset.oy || 0, W = v.clientWidth, H = v.clientHeight;
    img.style.transform = `translate(${W / 2 - (x - B.xMin + 0.5) * s + ox}px, ${H / 2 - (y - B.yMin + 0.5) * s + oy}px) scale(${s})`;
    mk.style.left = `${W / 2 + ox}px`; mk.style.top = `${H / 2 + oy}px`;
  }
  const ajustar = (raiz = document) => requestAnimationFrame(() => raiz.querySelectorAll('.mm-vista').forEach(posicionar));

  document.addEventListener('click', (e) => {
    const an = e.target.closest('[data-mm-andar]');
    if (an) { const v = an.closest('.mm-box')?.querySelector('.mm-vista'); if (!v) return; const a = an.dataset.mmAndar, z = +v.dataset.z;
      trocarAndar(v, a === 'terreo' ? 7 : a === 'npc' ? +v.dataset.zn : z + (+a || 0)); return; }
    const z = e.target.closest('[data-mm-zoom]'); if (!z) return;
    const v = z.closest('.mm-box')?.querySelector('.mm-vista'); if (!v) return;
    const d = +z.dataset.mmZoom, s = +v.dataset.s || 3;
    if (d === 0) { v.dataset.ox = 0; v.dataset.oy = 0; } else { const n = Math.max(1, Math.min(6, s + d)); v.dataset.ox = (+v.dataset.ox || 0) * n / s; v.dataset.oy = (+v.dataset.oy || 0) * n / s; v.dataset.s = n; }
    posicionar(v);
  });
  let arr = null;
  document.addEventListener('pointerdown', (e) => { const v = e.target.closest?.('.mm-vista'); if (!v) return; arr = { v, x: e.clientX, y: e.clientY, ox: +v.dataset.ox || 0, oy: +v.dataset.oy || 0 }; v.setPointerCapture?.(e.pointerId); v.classList.add('arrastando'); });
  document.addEventListener('pointermove', (e) => { if (!arr) return; arr.v.dataset.ox = arr.ox + e.clientX - arr.x; arr.v.dataset.oy = arr.oy + e.clientY - arr.y; posicionar(arr.v); });
  document.addEventListener('pointerup', () => { if (!arr) return; arr.v.classList.remove('arrastando'); arr = null; });
  addEventListener('resize', () => ajustar());
  // janela por cima da página com o mapa do NPC (sem sair da tela). lugares: [{ nome, cidade, funcao, x, y, z }]
  let modalEl = null, modalLug = [];
  function fecharModal() { if (!modalEl) return; modalEl.remove(); modalEl = null; document.removeEventListener('keydown', escModal, true); }
  function escModal(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharModal(); } }
  function desenharModal(i) {
    const l = modalLug[i], corpo = modalEl.querySelector('.mm-modal-corpo');
    corpo.innerHTML = html({ nome: l.nome, sub: [l.cidade, l.funcao].filter(Boolean).join(' · '), x: l.x, y: l.y, z: l.z });
    modalEl.querySelectorAll('[data-mm-lugar]').forEach((b) => b.classList.toggle('ativo', +b.dataset.mmLugar === i));
    ajustar(modalEl);
  }
  function modal(lugares, titulo) {
    modalLug = (lugares || []).filter((l) => ok(+l.x, +l.y, +l.z));
    if (!modalLug.length) return false;
    fecharModal();
    modalEl = document.createElement('div');
    modalEl.className = 'dlg mm-modal'; modalEl.setAttribute('role', 'dialog'); modalEl.setAttribute('aria-modal', 'true');
    modalEl.innerHTML = `<div class="dlg-caixa mm-modal-caixa"><div class="mm-modal-topo"><h3>📍 ${esc(titulo || modalLug[0].nome)}</h3>
        <button type="button" class="mm-modal-x" data-mm-fechar aria-label="Fechar">✕</button></div>
      ${modalLug.length > 1 ? `<div class="mm-modal-lugares">${modalLug.map((l, i) => `<button type="button" class="chip" data-mm-lugar="${i}">${esc(l.cidade || `lugar ${i + 1}`)}</button>`).join('')}</div>` : ''}
      <div class="mm-modal-corpo"></div>
      <div class="mm-modal-pe"><button type="button" class="btn sec mini-btn" data-mm-grande>Abrir no Mapa grande ↗</button><button type="button" class="btn mini-btn" data-mm-fechar>Fechar</button></div></div>`;
    document.body.appendChild(modalEl);
    modalEl.addEventListener('mousedown', (e) => { if (e.target === modalEl) fecharModal(); });
    modalEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-mm-fechar]')) return fecharModal();
      const b = e.target.closest('[data-mm-lugar]'); if (b) return desenharModal(+b.dataset.mmLugar);
      if (e.target.closest('[data-mm-grande]')) { const at = modalLug[+(modalEl.querySelector('[data-mm-lugar].ativo')?.dataset.mmLugar || 0)]; fecharModal(); window.abrirMapaNpc?.(at); }
    });
    document.addEventListener('keydown', escModal, true);
    desenharModal(0);
    modalEl.querySelector('.mm-modal-x').focus();
    return true;
  }
  window.miniMapa = { html, ajustar, modal };
})();
