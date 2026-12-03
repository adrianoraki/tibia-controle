// TibiaHub — Gem Atelier e Fragment Workshop (Roda do Destino, Winter Update de 30/11/2026).
// As gemas e os graus ficam no perfil (profiles.analista: gemas[voc] e graus[voc]) e valem também no Oráculo IA.
// Regras e valores: planejador oficial em www.tibia.com (CipSoft); custos de grau: TibiaWiki (CC BY-SA). Todo texto externo passa por esc().
(() => {
  const VOCS = [['knight', 'Knight', '🛡️'], ['paladin', 'Paladin', '🏹'], ['sorcerer', 'Sorcerer', '🔥'], ['druid', 'Druid', '❄️'], ['monk', 'Monk', '👊']];
  const ROM = ['I', 'II', 'III', 'IV'], QN = { lesser: 'Lesser', regular: 'Regular', greater: 'Greater' }, NQ = { lesser: 1, regular: 2, greater: 3 };
  const GEMA_NOME = { knight: 'Guardian', paladin: 'Marksman', sorcerer: 'Sage', druid: 'Mystic', monk: 'Spiritualist' };
  const G = { voc: null, soMinhas: true };
  const ler = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ok */ } };
  const vocPerfil = () => VOCS.map((v) => v[0]).find((v) => String(S.perfil?.vocacao || '').toLowerCase().includes(v)) || 'knight';
  const pronto = () => window.ANALISTA?.gemasDe && typeof GEMAS === 'object' && S.perfil;
  const n = (x) => (typeof fmt === 'function' ? fmt(x) : String(x));
  const pct = (x) => String(Math.round(x * 100) / 100).replace('.', ',');

  // vasos abertos: da roda salva no Oráculo (fatias Gem Vessel cheias); sem roda salva, o jogador escolhe
  function vasosDaRoda(v) {
    const t = S.perfil?.analista?.rodas?.[v];
    if (!Array.isArray(t) || t.length !== 36) return null;
    return RODA_OF.voc[v].reduce((s, [, c], i) => s + (c === 'V' && (+t[i] || 0) >= RODA_OF.max[i] ? 1 : 0), 0);
  }
  const abertosDe = (v) => { const r = vasosDaRoda(v); if (r != null && ler('tc_atelier_manual_' + v) !== '1') return r; return Math.max(0, Math.min(8, +ler('tc_atelier_vasos_' + v, 8) || 0)); };
  const gemas8 = (v) => { const a = ANALISTA.gemasDe(v).slice(0, 8).map((x) => (Array.isArray(x) ? [...x] : [])); while (a.length < 8) a.push([]); return a; };

  const seletorVoc = (attr) => `<div class="mg-vocs" role="tablist">${VOCS.map(([k, t, i]) => `<button type="button" role="tab" aria-selected="${G.voc === k}" class="${G.voc === k ? 'ativo' : ''}" ${attr}="${k}"><span>${i}</span>${t}${vocPerfil() === k ? ' <small>(você)</small>' : ''}</button>`).join('')}</div>`;

  // ---------- Gem Atelier ----------
  function renderAtelier() {
    const el = $('#atelier-app'); if (!el) return;
    if (!pronto()) { el.innerHTML = '<div class="card"><div class="bloqueio">Carregando…</div></div>'; return; }
    if (!G.voc) G.voc = ler('tc_gem_voc') || vocPerfil();
    const v = G.voc, B = ANALISTA.basicDe(v), SU = ANALISTA.supremeDe(v), graus = ANALISTA.grausDe(v), gm = gemas8(v);
    const daRoda = vasosDaRoda(v), manual = daRoda == null || ler('tc_atelier_manual_' + v) === '1', abertos = abertosDe(v);
    const ef = ANALISTA.efeito(v, abertos), gr = (k) => Math.max(0, Math.min(3, +graus[k] || 0));
    const opB = (lista, sel) => `<option value="">— escolha —</option>` + lista.map((b) => `<option value="${esc(b[0])}" ${sel === b[0] ? 'selected' : ''}>${esc(ANALISTA.rotBasic(b[3], gr(b[0])))}${gr(b[0]) ? ` (${ROM[gr(b[0])]})` : ''}</option>`).join('');
    const opS = (sel) => `<option value="">— escolha —</option>` + SU.map((x) => `<option value="${x[3]}" ${String(sel) === String(x[3]) ? 'selected' : ''}>${esc(ANALISTA.rotSupreme(x, gr('s' + x[3])))}${gr('s' + x[3]) ? ` (${ROM[gr('s' + x[3])]})` : ''}</option>`).join('');
    const cards = GEMAS.vasos.map((q, i) => {
      const aberto = i < abertos, g = gm[i], k = NQ[q];
      if (!aberto) return `<div class="ga-vaso off q-${q}"><div class="ga-cab"><span class="ga-num">${i + 1}</span><b>${QN[q]}</b><span class="ga-ico" aria-hidden="true">🔒</span></div><p class="muted">Encha mais ${i + 1 - abertos} fatia${i + 1 - abertos > 1 ? 's' : ''} Gem Vessel na roda para abrir.</p></div>`;
      return `<div class="ga-vaso q-${q}${g[0] || g[1] || g[2] != null && g[2] !== '' ? ' cheio' : ''}"><div class="ga-cab"><span class="ga-num">${i + 1}</span><b>${QN[q]} ${GEMA_NOME[v]} Gem</b><span class="ga-ico" aria-hidden="true">💎</span></div>
        <label>Mod 1<select data-ga="${i}:0">${opB(B.filter((b) => b[2][0]), g[0])}</select></label>
        ${k >= 2 ? `<label>Mod 2<select data-ga="${i}:1">${opB(B.filter((b) => b[2][1]), g[1])}</select></label>` : ''}
        ${k >= 3 ? `<label>Supreme<select data-ga="${i}:2">${opS(g[2])}</select></label>` : ''}
        ${g[0] || g[1] || (g[2] != null && g[2] !== '') ? `<button type="button" class="link ga-tirar" data-ga-tirar="${i}">tirar gema</button>` : ''}</div>`;
    }).join('');
    const tot = [ef.hp && `+${n(ef.hp)} vida`, ef.mana && `+${n(ef.mana)} mana`, ef.cap && `+${n(ef.cap)} capacidade`, ef.mit && `multiplicador de mitigação +${pct(ef.mit)}%`,
      ...Object.entries(ef.res).filter(([, x]) => x).map(([e, x]) => `${x > 0 ? '+' : ''}${pct(x)}% ${e}${x >= GEMAS.resCap ? ' (máx.)' : ''}`),
      ef.md && `+${pct(ef.md)}% res. mana drain`, ef.ld && `+${pct(ef.ld)}% res. life drain`, ef.dodge && `+${pct(ef.dodge)}% dodge`, ef.critx && `+${pct(ef.critx)}% dano crítico`, ef.ll && `+${pct(ef.ll)}% life leech`, ef.ml && `+${pct(ef.ml)}% mana leech`,
      ...Object.entries(ef.base).map(([sp, x]) => `${sp}: +${pct(x)}% dano base`), ...Object.entries(ef.crit).map(([sp, x]) => `${sp}: +${pct(x)}% dano crítico`), ...Object.entries(ef.heal).map(([sp, x]) => `${sp}: +${pct(x)}% cura base`),
      ...Object.entries(ef.rev).map(([sp, x]) => `${sp}: +${n(x)} pontos de revelação`)].filter(Boolean);
    el.innerHTML = `<div class="card ga">
      ${seletorVoc('data-ga-voc')}
      <div class="ga-topo">
        <div><span>Vasos abertos</span><b>${abertos} de 8</b><small class="muted">${daRoda != null && !manual ? 'pela roda salva no Oráculo IA' : 'escolhidos por você'}</small></div>
        <label class="mg-lvl-campo">Mudar<select data-ga-vasos>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((x) => `<option value="${x}" ${x === abertos ? 'selected' : ''}>${x} vaso${x === 1 ? '' : 's'}</option>`).join('')}${daRoda != null ? `<option value="roda" ${!manual ? 'selected' : ''}>usar a roda salva (${daRoda})</option>` : ''}</select></label>
        <div><span>Dano e cura das Gem Vessels</span><b class="pos">+${abertos}</b><small class="muted">+1 por fatia Gem Vessel cheia</small></div>
      </div>
      <div class="ga-grade">${cards}</div>
      <div class="ga-res"><h3>Suas gemas dão</h3>${tot.length ? `<p>${tot.map((x) => `<span class="an-res">${esc(x)}</span>`).join(' ')}</p>` : '<p class="muted">Nenhuma gema montada ainda.</p>'}
        <p class="muted">Já com os graus do <button type="button" class="link" data-ir="fragmentos">Fragment Workshop</button> (cada grau subido também dá +${GEMAS.fragBonus} de vida, mana e capacidade). Resistência elemental das gemas vai até ${GEMAS.resCap}% por elemento. Estas gemas entram no cálculo do <button type="button" class="link" data-ir="roda">Oráculo IA</button>.</p></div>
      <p class="dica">Como funciona desde o Winter Update: cada fatia Gem Vessel cheia na roda abre um vaso, nesta ordem: Lesser, Regular, Greater, Lesser, Greater, Regular, Greater, Greater. Qualquer gema revelada cabe em qualquer vaso da mesma qualidade (não depende mais do domínio). Lesser = 1 mod básico, Regular = 2, Greater = 2 + 1 supreme. No jogo dá para usar o Gem Atelier em qualquer zona de proteção; o Reshape (Premium, em templo) sorteia de novo cada mod. Valores: planejador oficial em <a href="https://www.tibia.com/community/?subtopic=wheelofdestinyplanner" target="_blank" rel="noopener">www.tibia.com</a> (CipSoft).</p>
    </div>`;
  }

  // ---------- Fragment Workshop ----------
  function renderFragmentos() {
    const el = $('#fragmentos-app'); if (!el) return;
    if (!pronto()) { el.innerHTML = '<div class="card"><div class="bloqueio">Carregando…</div></div>'; return; }
    if (!G.voc) G.voc = ler('tc_gem_voc') || vocPerfil();
    const v = G.voc, B = ANALISTA.basicDe(v), SU = ANALISTA.supremeDe(v), graus = ANALISTA.grausDe(v), gm = gemas8(v);
    const usados = new Set(gm.flatMap((g) => [g[0], g[1], g[2] != null && g[2] !== '' ? 's' + g[2] : null]).filter(Boolean));
    const gr = (k) => Math.max(0, Math.min(3, +graus[k] || 0));
    const custoAte = (g, sup) => { let f = 0, o = 0; for (let i = 1; i <= g; i++) { f += GEMAS.custo[i][0]; o += GEMAS.custo[i][sup ? 2 : 1]; } return [f, o]; };
    const linha = (k, nome, sup, txt) => {
      const g = gr(k), prox = g < 3 ? GEMAS.custo[g + 1] : null, [fg, og] = custoAte(g, sup);
      return `<tr${usados.has(k) ? ' class="fw-usado"' : ''}><td>${esc(nome)}${usados.has(k) ? ' <small class="pos">· nas suas gemas</small>' : ''}<br><small class="muted">${esc(txt)}</small></td>
        <td><select data-fw="${esc(k)}" aria-label="Grau de ${esc(nome)}">${ROM.map((r, i) => `<option value="${i}" ${i === g ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
        <td class="num">${prox ? `${n(prox[0])} ${sup ? 'greater' : 'lesser'} + ${n(prox[sup ? 2 : 1])} gp` : '<span class="pos">máximo</span>'}</td>
        <td class="num muted">${g ? `${n(fg)} frag. + ${n(og)} gp` : '—'}</td></tr>`;
    };
    const basicos = B.filter((b) => !G.soMinhas || usados.has(b[0])), sups = SU.filter((x) => !G.soMinhas || usados.has('s' + x[3]));
    const subidas = Object.values(graus).reduce((s, x) => s + Math.max(0, Math.min(3, +x || 0)), 0);
    let gasto = [0, 0, 0]; // lesser, greater, gold
    for (const b of B) { const [f, o] = custoAte(gr(b[0]), false); gasto[0] += f; gasto[2] += o; }
    for (const x of SU) { const [f, o] = custoAte(gr('s' + x[3]), true); gasto[1] += f; gasto[2] += o; }
    el.innerHTML = `<div class="card ga">
      ${seletorVoc('data-ga-voc')}
      <div class="ga-topo">
        <div><span>Graus subidos</span><b>${n(subidas)}</b><small class="muted">+${n(subidas * GEMAS.fragBonus)} de vida, mana e capacidade</small></div>
        <div><span>Já investido</span><b>${n(gasto[0])} lesser · ${n(gasto[1])} greater</b><small class="muted">fragmentos + ${n(gasto[2])} gp</small></div>
        <label class="ga-filtro"><input type="checkbox" data-fw-minhas ${G.soMinhas ? 'checked' : ''}> só os mods das minhas gemas</label>
      </div>
      ${(basicos.length + sups.length) ? `<div class="tabela-wrap"><table class="fw-tab"><tr><th>Mod</th><th>Grau</th><th class="num">Próximo grau custa</th><th class="num">Até aqui</th></tr>
        ${basicos.length ? `<tr class="fw-sec"><td colspan="4">Mods básicos</td></tr>${basicos.map((b) => linha(b[0], b[1], false, `Grau ${ROM[gr(b[0])]}: ${ANALISTA.rotBasic(b[3], gr(b[0]))}`)).join('')}` : ''}
        ${sups.length ? `<tr class="fw-sec"><td colspan="4">Supreme mods</td></tr>${sups.map((x) => linha('s' + x[3], ANALISTA.rotSupreme(x, 0).split(':')[0], true, `Grau ${ROM[gr('s' + x[3])]}: ${ANALISTA.rotSupreme(x, gr('s' + x[3]))}`)).join('')}` : ''}
      </table></div>` : `<div class="bloqueio">Você ainda não montou gemas para ${esc(VOCS.find((x) => x[0] === v)[1])}. Monte no <button type="button" class="link" data-ir="atelier">Gem Atelier</button> ou desmarque o filtro para ver todos os mods.</div>`}
      <p class="dica">No Fragment Workshop cada mod tem um grau só (I a IV), que vale em todas as gemas que têm esse mod; graus II, III e IV valem ×1,1, ×1,2 e ×1,5. Desde o Winter Update, cada grau subido dá +${GEMAS.fragBonus} de vida, mana e capacidade. Mods básicos usam lesser fragments e supreme mods usam greater fragments. Custos: TibiaWiki (CC BY-SA), valores de antes do Winter Update — confira no jogo.</p>
    </div>`;
  }

  const renderTudo = () => { if (!$('#pag-atelier')?.classList.contains('hidden')) renderAtelier(); if (!$('#pag-fragmentos')?.classList.contains('hidden')) renderFragmentos(); };
  document.addEventListener('click', (e) => {
    if (e.target.closest('#menu [data-pag=atelier]')) { setTimeout(renderAtelier, 0); return; }
    if (e.target.closest('#menu [data-pag=fragmentos]')) { setTimeout(renderFragmentos, 0); return; }
    const app = e.target.closest('#atelier-app, #fragmentos-app'); if (!app) return;
    const vb = e.target.closest('[data-ga-voc]'); if (vb) { G.voc = vb.dataset.gaVoc; gravar('tc_gem_voc', G.voc); renderTudo(); return; }
    const t = e.target.closest('[data-ga-tirar]'); if (t) { const v = G.voc, a = gemas8(v); a[+t.dataset.gaTirar] = []; ANALISTA.salvarGemas(v, a); renderAtelier(); }
  });
  document.addEventListener('change', (e) => {
    const app = e.target.closest?.('#atelier-app, #fragmentos-app'); if (!app || !pronto()) return;
    const v = G.voc, el = e.target;
    if (el.dataset.ga) { const [i, p] = el.dataset.ga.split(':').map((x) => +x); if (!(i >= 0 && i < 8 && p >= 0 && p < 3)) return;
      const a = gemas8(v), val = String(el.value).slice(0, 40);
      a[i][p] = p === 2 ? (val === '' ? null : +val) : val || null; ANALISTA.salvarGemas(v, a); renderAtelier(); return; }
    if (el.matches('[data-ga-vasos]')) { if (el.value === 'roda') gravar('tc_atelier_manual_' + v, '0'); else { gravar('tc_atelier_manual_' + v, '1'); gravar('tc_atelier_vasos_' + v, String(Math.max(0, Math.min(8, +el.value || 0)))); } renderAtelier(); return; }
    if (el.dataset.fw) { const g = { ...ANALISTA.grausDe(v) }, x = Math.max(0, Math.min(3, +el.value || 0)), k = String(el.dataset.fw).slice(0, 40);
      if (x) g[k] = x; else delete g[k]; ANALISTA.salvarGraus(v, g); renderFragmentos(); return; }
    if (el.matches('[data-fw-minhas]')) { G.soMinhas = el.checked; renderFragmentos(); }
  });
})();
