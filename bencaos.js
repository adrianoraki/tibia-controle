// TibiaHub — Bênçãos (blessings): quem vende cada uma e onde fica, com o mapa aberto na mesma página.
// NPCs e posições: TibiaWiki (CC BY-SA, tabela npcs); mapa: cópia local do TibiaMaps (MIT). Textos em português escritos pelo TibiaHub.
(() => {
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
  const E = { sel: 'Humphrey' };

  const foto = (n) => (typeof imgAnimada === 'function' && typeof urlItemWiki === 'function' ? imgAnimada(urlItemWiki(n), '', n, 'bn-foto', '🧑') : '🧑');
  const cartao = ([nome, npcs, charm, obs]) => `<article class="card bn-card">
      <h3>✨ ${esc(nome)}</h3>
      <div class="bn-npcs">${npcs.map((n) => `<button type="button" class="bn-npc${E.sel === n ? ' ativo' : ''}" data-bn-npc="${esc(n)}" aria-pressed="${E.sel === n}">${foto(n)}<span><b>${esc(n)}</b><small>${esc(NPC[n][0])} · 📍 ver no mapa</small></span></button>`).join('')}</div>
      <p class="muted">Também dá para pegar usando um <b>${esc(charm)}</b>.</p>${obs ? `<p class="bn-obs">${esc(obs)}</p>` : ''}
    </article>`;

  function mapaHtml() {
    const [cid, x, y, z] = NPC[E.sel];
    return window.miniMapa ? miniMapa.html({ nome: E.sel, sub: cid, x, y, z }) : '';
  }
  const posicionar = () => window.miniMapa?.ajustar($('#bencaos-app'));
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
    if (!NPC[n]) return; E.sel = n;
    $$('#bencaos-app [data-bn-npc]').forEach((b) => { const on = b.dataset.bnNpc === n; b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', String(on)); });
    const lado = $('#bn-lado'); if (!lado) return;
    lado.innerHTML = mapaHtml(); requestAnimationFrame(posicionar);
    if (matchMedia('(max-width: 900px)').matches) lado.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#menu [data-pag=bencaos]')) { setTimeout(render, 0); return; }
    if (!e.target.closest('#bencaos-app')) return;
    const b = e.target.closest('[data-bn-npc]'); if (b) { trocarNpc(b.dataset.bnNpc); return; }
  });
})();
