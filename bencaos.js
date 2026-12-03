// TibiaHub — Bênçãos (blessings): quem vende cada uma e onde fica, com o mapa aberto na mesma página.
// NPCs e posições: TibiaWiki (CC BY-SA, tabela npcs); mapa: cópia local do TibiaMaps (MIT). Textos em português escritos pelo TibiaHub.
(() => {
  const B = { xMin: 31744, yMin: 30976, w: 2560, h: 2048 };
  const IMG = (z) => `/mapas/floor-${String(z).padStart(2, '0')}-map.png`;
  const NPC = {
    Humphrey: ['Carlin', 32359, 31683, 6], Edala: ["Ab'Dendriel", 32698, 31718, 2], Kawill: ['Kazordoon', 32644, 31969, 12], Pydar: ['Kazordoon', 32655, 31893, 11],
    Norf: ['Thais', 32346, 32363, 6], Eremo: ['Edron (ilha de Cormaya)', 33322, 31883, 7], Nomad: ['Svargrond', 31940, 31305, 6], Kais: ['Port Hope', 32911, 32512, 8],
  };
  const COMUNS = [
    ['The Embrace of Tibia', ['Humphrey'], 'Unity Charm', ''],
    ['The Fire of the Suns', ['Edala'], 'Twin Sun Charm', ''],
    ['The Spark of the Phoenix', ['Kawill', 'Pydar'], 'Phoenix Charm', 'Vendida em duas partes, uma com cada NPC. Quem fez a The Paradox Tower Quest e leva um Phoenix Egg na backpack paga 10% menos.'],
    ['The Spiritual Shielding', ['Norf'], 'Spiritual Charm', ''],
    ['The Wisdom of Solitude', ['Eremo'], 'Solitude Charm', 'Free Account só consegue esta bênção com o Solitude Charm ou comprando na Store.'],
  ];
  const MELHORADAS = [
    ['Heart of the Mountain', ['Nomad'], 'Heart of the Mountain Charm', ''],
    ['Blood of the Mountain', ['Kais'], 'Blood of the Mountain Charm', ''],
  ];
  const E = { sel: 'Humphrey', s: 3, ox: 0, oy: 0 };

  const foto = (n) => (typeof imgAnimada === 'function' && typeof urlItemWiki === 'function' ? imgAnimada(urlItemWiki(n), '', n, 'bn-foto', '🧑') : '🧑');
  const cartao = ([nome, npcs, charm, obs]) => `<article class="card bn-card">
      <h3>✨ ${esc(nome)}</h3>
      <div class="bn-npcs">${npcs.map((n) => `<button type="button" class="bn-npc${E.sel === n ? ' ativo' : ''}" data-bn-npc="${esc(n)}" aria-pressed="${E.sel === n}">${foto(n)}<span><b>${esc(n)}</b><small>${esc(NPC[n][0])} · 📍 ver no mapa</small></span></button>`).join('')}</div>
      <p class="muted">Também dá para pegar usando um <b>${esc(charm)}</b>.</p>${obs ? `<p class="bn-obs">${esc(obs)}</p>` : ''}
    </article>`;

  function mapaHtml() {
    const [cid, x, y, z] = NPC[E.sel];
    return `<div class="bn-mapa-cab"><div>${foto(E.sel)}<span><b>${esc(E.sel)}</b><small>${esc(cid)} · ${x}, ${y}, andar ${z}</small></span></div>
        <div class="bn-zoom"><button type="button" data-bn-zoom="-1" aria-label="Diminuir zoom">−</button><button type="button" data-bn-zoom="1" aria-label="Aumentar zoom">+</button><button type="button" data-bn-zoom="0" title="Centralizar no NPC" aria-label="Centralizar no NPC">◎</button></div></div>
      <div class="bn-vista" id="bn-vista" role="img" aria-label="Mapa com a posição de ${esc(E.sel)}">
        <img class="bn-img" id="bn-img" src="${IMG(z)}" alt="" width="${B.w}" height="${B.h}" draggable="false">
        <div class="bn-marca" id="bn-marca"><span class="mp-npc-anel"></span>${foto(E.sel)}<span class="mp-npc-rot">${esc(E.sel)}</span></div>
      </div>
      <p class="dica">Arraste para olhar em volta. Mapa: <a href="https://tibiamaps.io" target="_blank" rel="noopener noreferrer">TibiaMaps.io</a> (MIT) · posições: TibiaWiki (CC BY-SA).</p>`;
  }
  // centraliza o NPC (com o deslocamento do arrasto) e aplica o zoom
  function posicionar() {
    const v = $('#bn-vista'), img = $('#bn-img'), mk = $('#bn-marca'); if (!v || !img || !mk) return;
    const [, x, y] = NPC[E.sel], W = v.clientWidth, H = v.clientHeight, s = E.s;
    const tx = W / 2 - (x - B.xMin + 0.5) * s + E.ox, ty = H / 2 - (y - B.yMin + 0.5) * s + E.oy;
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    mk.style.left = `${W / 2 + E.ox}px`; mk.style.top = `${H / 2 + E.oy}px`;
  }
  function render() {
    const el = $('#bencaos-app'); if (!el) return;
    el.innerHTML = `<div class="bn-grade">
      <div class="bn-lista">
        <div class="card bn-intro"><h2>Bênçãos</h2><p>As bênçãos diminuem o que você perde quando morre (experiência, skills e itens). Toque no NPC para ver no mapa ao lado onde ele fica.</p></div>
        <h3 class="mg-tit">Bênçãos comuns</h3>${COMUNS.map(cartao).join('')}
        <h3 class="mg-tit">Bênçãos melhoradas</h3>${MELHORADAS.map(cartao).join('')}
      </div>
      <aside class="card bn-lado" id="bn-lado">${mapaHtml()}</aside></div>`;
    requestAnimationFrame(posicionar);
  }
  function trocarNpc(n) {
    if (!NPC[n]) return; E.sel = n; E.ox = 0; E.oy = 0;
    $$('#bencaos-app [data-bn-npc]').forEach((b) => { const on = b.dataset.bnNpc === n; b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', String(on)); });
    const lado = $('#bn-lado'); if (!lado) return;
    lado.innerHTML = mapaHtml(); requestAnimationFrame(posicionar);
    if (matchMedia('(max-width: 900px)').matches) lado.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#menu [data-pag=bencaos]')) { setTimeout(render, 0); return; }
    if (!e.target.closest('#bencaos-app')) return;
    const b = e.target.closest('[data-bn-npc]'); if (b) { trocarNpc(b.dataset.bnNpc); return; }
    const z = e.target.closest('[data-bn-zoom]');
    if (z) { const d = +z.dataset.bnZoom; if (d === 0) { E.ox = 0; E.oy = 0; } else { const novo = Math.max(1, Math.min(6, E.s + d)); E.ox *= novo / E.s; E.oy *= novo / E.s; E.s = novo; } posicionar(); }
  });
  // arrastar o mapa
  let arr = null;
  document.addEventListener('pointerdown', (e) => { const v = e.target.closest?.('#bn-vista'); if (!v) return; arr = { x: e.clientX, y: e.clientY, ox: E.ox, oy: E.oy }; v.setPointerCapture?.(e.pointerId); v.classList.add('arrastando'); });
  document.addEventListener('pointermove', (e) => { if (!arr) return; E.ox = arr.ox + e.clientX - arr.x; E.oy = arr.oy + e.clientY - arr.y; posicionar(); });
  document.addEventListener('pointerup', () => { if (!arr) return; arr = null; $('#bn-vista')?.classList.remove('arrastando'); });
  addEventListener('resize', () => { if (!$('#pag-bencaos')?.classList.contains('hidden')) posicionar(); });
})();
