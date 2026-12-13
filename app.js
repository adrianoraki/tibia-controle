// TibiaHub — app em JavaScript puro + Supabase
const SUPABASE_URL = 'https://shqwskfijvfndaocaqdv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_2HU-RRrIjueYdw5mXbxdhQ_DFa0zFES';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const TAXA = 0.025, TAXA_MIN = 20, TAXA_MAX = 2500000, LIMITE_GRATIS = 20;
const RASHID = ['Svargrond', 'Liberty Bay', 'Port Hope', 'Ankrahmun', 'Darashia', 'Edron', 'Carlin']; // seg..dom

const S = { user: null, perfil: null, itens: [], hunts: [], loot: new Map(), compras: [], gastos: [], historico: [], filtroNpc: 'Todos' };

// ---------- paginação padrão das tabelas ----------
// paginar('tabela-x', lista, 15, renderX) → devolve só a página atual e desenha os botões logo abaixo da tabela
const PG = {};
function paginar(id, lista, tam, redesenhar) {
  const tab = document.getElementById(id); if (!tab) return lista;
  const total = Math.max(1, Math.ceil(lista.length / tam)), p = (PG[id] = Math.min(Math.max(1, PG[id] || 1), total));
  let box = document.getElementById(`pg-${id}`);
  if (!box) { box = document.createElement('nav'); box.id = `pg-${id}`; box.className = 'paginacao'; box.setAttribute('aria-label', 'Páginas'); (tab.closest('.tabela-wrap') || tab).after(box); }
  PG_FN[id] = redesenhar;
  if (total <= 1) { box.hidden = true; box.innerHTML = ''; return lista; }
  const nums = [...new Set([1, p - 1, p, p + 1, total].filter((n) => n >= 1 && n <= total))].sort((a, b) => a - b);
  let html = `<button type="button" data-pg="${id}:${p - 1}" ${p <= 1 ? 'disabled' : ''} aria-label="Página anterior">‹</button>`, ant = 0;
  for (const n of nums) { if (n - ant > 1) html += '<span class="pg-reticencias" aria-hidden="true">…</span>'; html += `<button type="button" data-pg="${id}:${n}" class="${n === p ? 'ativo' : ''}" ${n === p ? 'aria-current="page"' : ''} aria-label="Página ${n}">${n}</button>`; ant = n; }
  html += `<button type="button" data-pg="${id}:${p + 1}" ${p >= total ? 'disabled' : ''} aria-label="Próxima página">›</button>`;
  html += `<span class="pg-info">${fmt((p - 1) * tam + 1)}–${fmt(Math.min(p * tam, lista.length))} de ${fmt(lista.length)}</span>`;
  box.hidden = false; box.innerHTML = html;
  return lista.slice((p - 1) * tam, p * tam);
}
const PG_FN = {};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pg]'); if (!b || b.disabled) return;
  const [id, n] = b.dataset.pg.split(':'); if (!PG_FN[id]) return;
  PG[id] = +n || 1; PG_FN[id]();
  const tab = document.getElementById(id), r = tab?.getBoundingClientRect();
  if (r && r.top < 70) tab.scrollIntoView({ block: 'start', behavior: 'smooth' });
});

// ---------- utilitários ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (n == null || isNaN(n) ? '—' : Math.round(n).toLocaleString('pt-BR'));
const fmtC = (n) => { const a = Math.abs(n); if (a >= 1e6) return (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'kk'; if (a >= 1e3) return (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k'; return fmt(n); };
const cls = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
const hojeISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
// dia (relógio do jogador) de um registro com data e hora; Market conta no dia em que marcou a venda
const diaDe = (ts) => { const d = new Date(ts); if (!ts || isNaN(d)) return ''; d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const diaTrade = (c) => diaDe(c.vendido_em || c.created_at);
const fmtData = (iso) => iso ? iso.split('-').reverse().join('/') : '';

// Valores em gold do Tibia: 900,000 / 900.000 / 900k / 1.5kk / 1,5kk / 90cc (crystal) / 50pc (platinum) / 300gp
const MOEDAS = { kk: 1e6, k: 1e3, cc: 1e4, pc: 100, gp: 1, gc: 1 };
function gold(v) {
  if (v == null) return null;
  let s = String(v).trim().toLowerCase().replace(/\s|gold/g, '');
  if (!s) return null;
  const neg = s.startsWith('-'); if (neg) s = s.slice(1);
  let mult = 1; const m = s.match(/(kk|k|cc|pc|gp|gc)$/);
  if (m) { mult = MOEDAS[m[1]]; s = s.slice(0, -m[1].length); }
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');          // 900,000 ou 1.234.567
  else s = s.replace(/[.,](?=.*[.,])/g, '').replace(',', '.');             // 1,5 ou 1.5
  if (!/^\d*\.?\d+$/.test(s)) return null;
  const n = Math.round(parseFloat(s) * mult);
  return neg ? -n : n;
}
// 1234567 -> "123 cc · 45 pc · 67 gp"
function moedas(n) {
  n = Math.abs(Math.round(n)); const cc = Math.floor(n / 1e4), pc = Math.floor((n % 1e4) / 100), gp = n % 100;
  return [cc && `${fmt(cc)} cc`, pc && `${pc} pc`, gp && `${gp} gp`].filter(Boolean).join(' · ') || '0 gp';
}
// quantas Tibia Coins o valor compra, pelo preço da TC que o usuário informou
const emTC = (n) => { const pt = (typeof S !== 'undefined' && S.perfil?.preco_tc) || 0; return pt > 0 && n > 0 ? ` · ≈ ${fmt(Math.floor(n / pt))} TC` : ''; };
// dica ao digitar em campos de gold: "= 900.000 gp (90 cc)"
// enquanto digita: 200000 -> 200.000 (não mexe se tiver k/kk/cc/pc/gp ou decimal tipo 1,5)
function pontuar(inp, soInteiro) {
  const v = inp.value;
  if (soInteiro) { const d = v.replace(/\D/g, '').slice(0, +inp.dataset.digitos || 9); const f = d ? (+d).toLocaleString('pt-BR') : ''; if (f !== v) inp.value = f; return; }
  if (!/^-?[\d.,]+$/.test(v)) return;
  const partes = v.replace('-', '').split(/[.,]/);
  if (partes.length > 1 && partes[partes.length - 1].length < 3) return;   // pode ser decimal (1,5kk) ainda sendo digitado
  const d = v.replace(/\D/g, '').slice(0, 13); if (d.length < 4 && partes.length === 1) return;
  const f = (v.startsWith('-') ? '-' : '') + (+d).toLocaleString('pt-BR');
  if (f !== v) inp.value = f;
}
document.addEventListener('focusin', (e) => { if (e.target.matches?.('[data-gold],[data-num]')) e.target.setAttribute('autocomplete', 'off'); });
document.addEventListener('input', (e) => {
  if (e.target.matches?.('[data-num]')) return pontuar(e.target, true);
  const inp = e.target.closest?.('[data-gold]'); if (!inp) return;
  pontuar(inp, false);
  if (inp.hasAttribute('data-sem-dica')) return;
  let h = inp.parentElement.querySelector('.gold-dica');
  if (!h) { h = document.createElement('small'); h.className = 'gold-dica'; inp.after(h); }
  const n = gold(inp.value);
  h.textContent = !inp.value.trim() ? '' : n == null ? 'valor não reconhecido' : `= ${fmt(n)} gp (${moedas(n)})${emTC(n)}`;
  h.classList.toggle('erro', !!inp.value.trim() && n == null);
}, true); // fase de captura: pontua antes das prévias lerem o campo
function minutos(v) { // "2:30" ou "2" (horas) -> minutos
  if (!v) return null; const s = String(v).trim();
  if (s.includes(':')) { const [h, m] = s.split(':').map(Number); return isNaN(h) ? null : h * 60 + (m || 0); }
  const h = parseFloat(s.replace(',', '.')); return isNaN(h) ? null : Math.round(h * 60);
}
const inteiro = (v) => { const d = String(v ?? '').replace(/\D/g, ''); return d ? Math.min(+d, 1e6) : null; };
const fmtDur = (m) => m == null ? '—' : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const taxa = (total) => Math.min(Math.max(Math.floor(total * TAXA), TAXA_MIN), TAXA_MAX);
const premium = () => S.perfil?.plano === 'premium' && (!S.perfil.premium_ate || new Date(S.perfil.premium_ate) > new Date());
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.add('hidden'), 3500); }
function erro(e) {
  console.error(e);
  const m = String(e?.message || '');
  if (/perfil_valores|insuficiente/i.test(m)) return toast(/insuficiente/i.test(m) ? m : 'Saldo no banco insuficiente. Atualize o saldo no Painel.');
  toast(m || 'Algo deu errado. Tente de novo.');
}
// o banco muda sozinho nas compras, vendas e gastos: relê o saldo depois de cada uma
async function syncBanco() {
  const { data } = await sb.from('profiles').select('banco').eq('id', S.user.id).single();
  if (data && S.perfil) { S.perfil.banco = data.banco; renderPersonagem(); }
}
function melhorPreco(nome) {
  const n = nome.trim().toLowerCase(); let best = null;
  for (const it of S.itens) if (it.item.toLowerCase() === n && (!best || it.preco > best.preco)) best = it;
  return best;
}
// ---------- TibiaData (dados públicos do Tibia.com) ----------
const TIBIADATA = 'https://api.tibiadata.com/v4';
async function tdFetch(path, ms = 8000) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(TIBIADATA + path, { signal: ctl.signal }); if (!r.ok) throw new Error('TibiaData ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
// retorna {name, level, vocation, world}, null se não existe, ou lança erro se a API estiver fora
async function buscarPersonagem(nome) {
  const j = await tdFetch('/character/' + encodeURIComponent(nome.trim()));
  const c = j?.character?.character;
  if (!c?.name) return null;
  return { name: c.name, level: c.level, vocation: c.vocation, world: c.world };
}
// "dia do Tibia": muda no server save (10h de Berlim), não à meia-noite
const diaTibia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date(Date.now() - 10 * 3600e3));
// quantas pessoas estão com o TibiaHub aberto agora e o recorde do site (topo). Cada site logado dá um sinal por minuto;
// o servidor conta uma vez por conta e devolve só os números (ninguém vê quem está online)
async function onlineSite() {
  const el = $('#topo-online'); if (!el || !S.user) return;
  const { data: d, error } = await sb.rpc('ping_online');
  if (error || !d) return;
  const n = (x) => (Number.isInteger(x) && x >= 0 && x < 1e7 ? x : 0), dia = String(d.recorde_em || '').slice(0, 10);
  el.innerHTML = `<span class="to-ponto" aria-hidden="true"></span><b>${fmt(Math.max(1, n(d.online)))}</b><span class="to-rot">online no TibiaHub</span>` +
    `<span class="to-sep to-rec-sep">·</span><span class="to-rec" title="Mais pessoas online ao mesmo tempo no TibiaHub${/^\d{4}-\d{2}-\d{2}$/.test(dia) ? ' (' + esc(fmtData(dia)) + ')' : ''}">🏆 recorde <b>${fmt(Math.max(n(d.recorde), n(d.online)))}</b>${/^\d{4}-\d{2}-\d{2}$/.test(dia) ? ` <small>${esc(fmtData(dia))}</small>` : ''}</span>`;
  el.title = 'Pessoas com o TibiaHub aberto agora';
  el.hidden = false;
}
setInterval(() => { if (!document.hidden && S.user) onlineSite(); }, 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user) onlineSite(); });
async function hojeNoTibia() {
  try { const c = JSON.parse(sessionStorage.getItem('tc_hoje3') || 'null'); if (c && c.dia === diaTibia() && Date.now() - (c.em || 0) < 3 * 3600e3) return c; } catch {}
  const [cr, bo] = await Promise.allSettled([tdFetch('/creatures'), tdFetch('/boostablebosses')]);
  const bc = cr.value?.creatures?.boosted, bb = bo.value?.boostable_bosses?.boosted;
  const d = { dia: diaTibia(), em: Date.now(), criatura: bc?.name || null, criaturaImg: bc?.image_url || null, boss: bb?.name || null, bossImg: bb?.image_url || null };
  if (d.criatura || d.boss) try { sessionStorage.setItem('tc_hoje3', JSON.stringify(d)); } catch {}
  return d;
}

const RASHID_WIKI = 'https://static.wikia.nocookie.net/tibia/images/f/f5/Rashid.gif/revision/latest?path-prefix=en&format=original';
// imagem animada da criatura e do boss do dia (endereço da TibiaWiki guardado no catálogo de criaturas)
async function hojeComWiki(d) {
  const nomes = [d?.criatura, d?.boss].filter(Boolean); if (!nomes.length) return d;
  const { data } = await sb.from('criaturas').select('nome,imagem_wiki').in('nome', nomes);
  const m = new Map((data || []).map((c) => [c.nome.toLowerCase(), c.imagem_wiki]));
  return { ...d, criaturaWiki: m.get(String(d.criatura || '').toLowerCase()) || '', bossWiki: m.get(String(d.boss || '').toLowerCase()) || '' };
}
// o Rashid muda de cidade todo dia: das várias posições dele, fica só a de hoje (se houver)
function soRashidHoje(rows) { const h = rashidHoje(); return (rows || []).some((r) => r.nome === 'Rashid' && r.cidade === h) ? rows.filter((r) => r.nome !== 'Rashid' || r.cidade === h) : rows || []; }
function rashidHoje() { const d = new Date(Date.now() - 6 * 3600e3); return RASHID[(d.getDay() + 6) % 7]; } // muda no server save (~6h)

// ---------- autenticação ----------
let modoAuth = 'entrar';
$$('.tab-auth').forEach((b) => b.onclick = () => {
  modoAuth = b.dataset.modo;
  $$('.tab-auth').forEach((x) => x.classList.toggle('ativo', x === b));
  $$('.so-cadastro').forEach((el) => el.classList.toggle('hidden', modoAuth !== 'cadastrar'));
  $('#btn-auth').textContent = modoAuth === 'entrar' ? 'Entrar' : 'Criar conta';
  $('#msg-auth').textContent = '';
});
let charCadastro = null; // resultado da busca no Tibia.com
async function checarPersonagem() {
  const inp = $('#form-auth [name=personagem]'), st = $('#status-char'), nome = inp.value.trim();
  charCadastro = null; st.className = 'status-char';
  if (!nome) { st.textContent = ''; return; }
  st.textContent = 'Buscando no Tibia.com...';
  try {
    const c = await buscarPersonagem(nome);
    if (inp.value.trim() !== nome) return;
    if (!c) { st.textContent = 'Personagem não encontrado no Tibia.com. Confira o nome.'; st.classList.add('erro'); return; }
    charCadastro = c; inp.value = c.name;
    st.textContent = `✔ ${c.name} · ${c.vocation} level ${c.level} · ${c.world}`; st.classList.add('ok');
  } catch { st.textContent = 'Não deu para consultar o Tibia.com agora. Você pode continuar; tentamos de novo depois.'; }
}
$('#form-auth [name=personagem]').addEventListener('change', checarPersonagem);

// erros do servidor de contas em português (o Supabase responde em inglês)
function erroAuthPt(error) {
  const m = String(error?.message || error || ''), c = String(error?.code || '');
  if (/already registered|already exists|user_already_exists/i.test(m + c)) return 'Esse e-mail já tem conta. Use "Entrar" ou "Esqueci minha senha".';
  if (/rate limit|too many|over_email_send_rate_limit|over_request_rate_limit/i.test(m + c)) return 'Muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo.';
  if (/sending (confirmation|magic link)|email.*send|smtp/i.test(m)) return 'Não conseguimos enviar o e-mail de confirmação agora. Tente de novo em alguns minutos.';
  if (/database error/i.test(m)) return 'O servidor não conseguiu salvar a conta agora. Tente de novo em alguns minutos; se continuar, avise a gente pelo e-mail tibiahub.site@gmail.com.';
  if (/invalid.*email|email.*invalid|email_address_invalid/i.test(m + c)) return 'Esse e-mail não parece válido. Confira e tente de novo.';
  if (/weak|password should|pwned|weak_password/i.test(m + c)) return 'Essa senha é fraca. Use 8 ou mais caracteres misturando letras, números e símbolos.';
  if (/signup.*(disabled|not allowed)/i.test(m)) return 'O cadastro está fechado no momento. Tente mais tarde.';
  if (/failed to fetch|network|load failed/i.test(m)) return 'Sem conexão com o servidor. Confira sua internet e tente de novo.';
  return 'Não deu para concluir agora (' + m.slice(0, 80) + '). Tente de novo.';
}
let authOcupado = false;
$('#form-auth').onsubmit = async (e) => {
  e.preventDefault();
  if (authOcupado) return;
  const btn = $('#btn-auth'), txt = btn.textContent;
  authOcupado = true; btn.disabled = true; btn.textContent = modoAuth === 'entrar' ? 'Entrando…' : 'Criando conta…';
  try { await enviarAuth(e); }
  catch (err) { $('#msg-auth').textContent = erroAuthPt(err); }
  finally { authOcupado = false; btn.disabled = false; btn.textContent = txt; const m = $('#msg-auth'); if (m.textContent) m.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }
};
async function enviarAuth(e) {
  const f = new FormData(e.target), email = f.get('email'), password = f.get('senha'), msg = $('#msg-auth');
  msg.textContent = 'Aguarde...'; msg.classList.remove('ok');
  if (modoAuth === 'entrar') {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    msg.textContent = error ? 'E-mail ou senha incorretos (ou e-mail ainda não confirmado).' : '';
  } else {
    const primeiro = (f.get('primeiro_nome') || '').trim(), pers = (f.get('personagem') || '').trim();
    if (!primeiro || !pers) return (msg.textContent = 'Preencha seu primeiro nome e o nome do personagem.');
    if (password.length < 8) return (msg.textContent = 'A senha precisa ter pelo menos 8 caracteres.');
    const low = password.toLowerCase();
    if ([primeiro, pers, ...pers.split(/\s+/)].some((p) => p.length >= 3 && low.includes(p.toLowerCase())))
      return (msg.textContent = 'Por segurança, não use seu nome nem o nome do personagem na senha.');
    if (!f.get('termos')) return (msg.textContent = 'Para criar a conta, aceite a Política de Privacidade.');
    { msg.textContent = 'Conferindo a segurança da senha…'; const vz = await window.senhaVazada?.(password); msg.textContent = ''; if (vz > 0) return (msg.textContent = window.MSG_SENHA_VAZADA(vz)); }
    if (!charCadastro || charCadastro.name.toLowerCase() !== pers.toLowerCase()) await checarPersonagem();
    const c = charCadastro;
    const meta = { primeiro_nome: primeiro, personagem: c?.name || pers, aceitou_termos: 'true' };
    if (c) Object.assign(meta, { level: String(c.level), vocacao: c.vocation, mundo: c.world });
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: meta, emailRedirectTo: location.origin } });
    if (error) msg.textContent = erroAuthPt(error);
    else if (data?.user && Array.isArray(data.user.identities) && !data.user.identities.length) msg.textContent = 'Esse e-mail já tem conta. Use "Entrar" ou "Esqueci minha senha".';
    else { msg.textContent = data.session ? '' : '✔ Conta criada! Enviamos um link de confirmação para ' + email + '. Abra o e-mail (olhe também o spam) e clique no link para entrar.'; msg.classList.toggle('ok', !data.session); }
  }
}
$('#btn-esqueci').onclick = async () => {
  const email = $('#form-auth [name=email]').value;
  if (!email) return ($('#msg-auth').textContent = 'Digite seu e-mail acima primeiro.');
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
  $('#msg-auth').textContent = error ? erroAuthPt(error) : 'Enviamos um link para redefinir sua senha.';
};
$('#btn-sair').onclick = async () => { await sb.auth.signOut(); location.reload(); };

// ---------- uma tela só: a conta fica aberta em um navegador/aparelho por vez (várias abas no mesmo navegador podem) ----------
// cada navegador tem um código (guardado nele); ao abrir o site, este navegador "assume" a conta e os outros saem
const SESSAO_ID = (() => { try { let v = localStorage.getItem('tc_sessao'); if (!/^[a-f0-9-]{36}$/.test(v || '')) { v = crypto.randomUUID(); localStorage.setItem('tc_sessao', v); } return v; } catch { return crypto.randomUUID(); } })();
let sessaoSaindo = false;
async function assumirSessao() {
  const { error } = await sb.rpc('sessao_assumir', { p_id: SESSAO_ID }); if (error) return;
  try { await sb.auth.signOut({ scope: 'others' }); } catch { /* ok: os outros saem na próxima conferência */ }
}
async function conferirSessao() {
  if (!S.user || sessaoSaindo || document.hidden) return;
  const { data, error } = await sb.rpc('sessao_conferir', { p_id: SESSAO_ID });
  if (error && !/JWT|token|auth/i.test(error.message || '')) return; // erro de rede: tenta de novo depois
  if (data === true && !error) return;
  sessaoSaindo = true;
  try { await sb.auth.signOut({ scope: 'local' }); } catch { /* ok */ }
  try { sessionStorage.setItem('tc_saiu_outro', '1'); } catch { /* ok */ }
  location.reload();
}
setInterval(conferirSessao, 30e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) conferirSessao(); });
try { if (sessionStorage.getItem('tc_saiu_outro')) { sessionStorage.removeItem('tc_saiu_outro'); setTimeout(() => { const m = $('#msg-auth'); if (m) m.textContent = 'Sua conta foi aberta em outro navegador ou aparelho, então saímos daqui. Entre de novo para usar neste.'; }, 0); } } catch { /* ok */ }

// (setTimeout evita travar o cliente ao chamar o Supabase dentro do evento de login)
sb.auth.onAuthStateChange((ev, session) => {
  // links de e-mail (confirmar conta, nova senha) trazem o token no endereço: depois de lido, sai do endereço e do histórico
  if (/(access_token|refresh_token|error_description|provider_token)=/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ok */ } }
  if (ev === 'PASSWORD_RECOVERY') setTimeout(async () => {
    let aviso = '';
    for (let tent = 0; tent < 5; tent++) {   // senha vazada: pede outra, sem perder o link de recuperação
      const nova = await dialogo({ titulo: 'Criar nova senha', texto: (aviso ? aviso + '\n\n' : '') + 'Use 8 ou mais caracteres. Não use a senha da sua conta do Tibia.', ok: 'Salvar senha',
        campo: { tipo: 'password', placeholder: 'nova senha' }, validar: (v) => (v.length < 8 ? 'A senha precisa ter pelo menos 8 caracteres.' : '') });
      if (!nova) return;
      const vz = await window.senhaVazada?.(nova); if (vz > 0) { aviso = '⚠️ ' + window.MSG_SENHA_VAZADA(vz); continue; }
      const { error } = await sb.auth.updateUser({ password: nova }); toast(error ? error.message : 'Senha alterada!'); return;
    }
  }, 0);
  if (session?.user && S.user?.id !== session.user.id) { S.user = session.user; setTimeout(iniciar, 0); }
  if (!session) { S.user = null; $('#tela-app').classList.add('hidden'); $('#tela-auth').classList.remove('hidden'); }
});

// ---------- carga de dados ----------
// a lista de itens de NPC passa de 1.000 linhas (limite por pedido): busca em partes
async function todosNpcItens() {
  const tudo = [];
  for (let de = 0; de < 20000; de += 1000) {
    const { data, error } = await sb.from('npc_itens').select('id,item,npc,preco,fonte,npcs').order('item').order('id').range(de, de + 999);
    if (error) return { data: null, error };
    tudo.push(...data); if (data.length < 1000) break;
  }
  return { data: tudo, error: null };
}
async function iniciar() {
  $('#tela-auth').classList.add('hidden'); $('#tela-app').classList.remove('hidden');
  sessaoSaindo = false; assumirSessao();
  try {
    const [p, it, h, l, c] = await Promise.all([
      sb.from('profiles').select('*').eq('id', S.user.id).single(),
      todosNpcItens(),
      sb.from('hunts').select('*').order('data', { ascending: false }).order('id', { ascending: false }),
      sb.from('loot_guardado').select('item_id,qtd,preco_market,qtd_market'),
      sb.from('compras_market').select('*').order('id', { ascending: false }),
    ]);
    for (const r of [p, it, h, l, c]) if (r.error) throw r.error;
    S.perfil = p.data; S.itens = it.data; S.hunts = h.data; S.compras = c.data;
    S.loot = new Map(l.data.map((x) => [x.item_id, { qtd: x.qtd || 0, pm: x.preco_market, qm: x.qtd_market }]));
    if (premium()) await carregarPremium();
    $('#lista-itens').innerHTML = [...new Set(S.itens.map((i) => i.item))].map((n) => `<option value="${esc(n)}">`).join('');
    $$('form [type=date]').forEach((i) => (i.value = hojeISO()));
    renderTudo(); carregarVendasNpc();
    // F5 volta para a mesma página (guardada no endereço, ex.: #market)
    // (espera todos os scripts carregarem, para cada página já ter o seu "ouvinte" de clique)
    { const irHash = () => { const h = location.hash.slice(1), b = /^[a-z]{2,20}$/.test(h) ? $(`#menu [data-pag="${h}"]`) : null;
        if (b && !b.classList.contains('hidden')) b.click(); };
      if (document.readyState === 'complete') irHash(); else window.addEventListener('load', irHash, { once: true }); }
    atualizarPersonagem(false); onlineSite();
    hojeNoTibia().then(hojeComWiki).then(renderHoje).catch(() => renderHoje(null));
    carregarCatalogo(); carregarYasir(); carregarInvResumo(); window.verificarNoticias?.();
  } catch (e) { erro(e); }
}
// busca level/vocação/mundo no Tibia.com e salva se mudou
async function atualizarPersonagem(avisar) {
  const p = S.perfil; if (!p?.personagem) return;
  try {
    const c = await buscarPersonagem(p.personagem);
    if (!c) { if (avisar) toast('Personagem não encontrado no Tibia.com. Confira o nome.'); return; }
    const upd = { personagem: c.name, level: c.level, vocacao: c.vocation, mundo: c.world };
    if (Object.keys(upd).some((k) => upd[k] !== p[k])) {
      const { data, error } = await sb.from('profiles').update(upd).eq('id', S.user.id).select().single();
      if (!error) S.perfil = data;
    }
    renderPersonagem(); renderConta(); if (avisar) toast('Personagem atualizado!');
  } catch { if (avisar) toast('Não deu para consultar o Tibia.com agora. Tente mais tarde.'); }
}
function renderPersonagem() {
  const p = S.perfil, el = $('#card-char'), hoje = hojeISO();
  const hh = S.hunts.filter((h) => h.data === hoje), xpHoje = hh.reduce((t, h) => t + (h.xp || 0), 0), profitHoje = hh.reduce((t, h) => t + h.profit, 0);
  el.innerHTML = `<div class="pt-saud">${p.primeiro_nome ? 'Olá, ' + esc(p.primeiro_nome) + '!' : 'Seu personagem'}</div>` +
    (p.personagem ? `<div class="char-nome">${esc(p.personagem)}</div><div class="char-info">${[p.vocacao, p.mundo].filter(Boolean).map(esc).join(' · ') || 'level e mundo aparecem quando o Tibia.com responder'}</div>` +
      (p.level ? `<span class="char-lvl">Level ${fmt(p.level)}</span>` : '') +
      ((g) => g ? ` <a class="char-gs" href="${esc(g.rank || g.char)}" target="_blank" rel="noopener noreferrer" title="Sua posição no ranking da vocação no GuildStats">ranking no GuildStats ↗</a>` : '')(window.linkGuildstats?.(p)) : `<p class="muted">Informe seu personagem na página Conta.</p>`) +
    `<div class="pt-mini"><div><span>Profit hoje</span><b class="${cls(profitHoje)}">${fmt(profitHoje)}</b></div><div><span>Hunts hoje</span><b>${hh.length}</b></div></div>` +
    `<div class="pt-banco"><div class="pt-banco-topo"><span>Saldo no banco</span><span><button class="link" type="button" data-banco="historico">histórico</button> · <button class="link" type="button" data-banco="editar">editar</button></span></div>` +
    `<div class="pt-banco-valor">${fmt(p.banco)} <small>gp</small></div><div class="muted pt-banco-moedas">${moedas(p.banco || 0)}${p.preco_tc ? emTC(p.banco || 0) : ''}</div>` +
    `<div class="pt-tc"><span class="pt-tc-ico" aria-hidden="true">🪙</span><span>1 TC = <b>${p.preco_tc ? fmt(p.preco_tc) + ' gp' : '—'}</b></span>` +
    `<button class="link" type="button" data-definir-tc>${p.preco_tc ? 'editar' : 'definir preço'}</button><button class="btn mini-btn pt-tc-btn" type="button" data-banco="tc">Comprar TC</button></div>` +
    ((n) => `<div class="pt-minhas-tc"><span>Minhas TC: <b>${n == null ? '—' : fmt(n)}</b>${n > 0 && p.preco_tc ? ` <small class="muted">≈ ${fmt(n * p.preco_tc)} gp</small>` : ''}</span>` +
      `<button class="link" type="button" data-banco="tc-saldo">${n == null ? 'informar' : 'editar'}</button></div>`)(minhasTC()) +
    `<form class="pt-banco-form" id="form-banco"><input name="valor" data-gold placeholder="ex: 500k, 50cc ou 500,000" autocomplete="off">` +
    `<button class="btn mini-btn" data-banco="mais">+ Depositar</button><button class="btn sec mini-btn" type="button" data-banco="menos">− Retirar</button></form></div>`;
}
$('#card-char').addEventListener('click', async (e) => {
  const acao = e.target.closest('[data-banco]')?.dataset.banco; if (!acao) return;
  e.preventDefault();
  if (acao === 'historico') return historicoBanco();
  if (acao === 'tc') return painelCompraTC();
  if (acao === 'tc-ok') return comprarTC();
  if (acao === 'tc-saldo') return editarMinhasTC();
  if (acao === 'tc-fechar') return $('#card-char .tc-compra')?.remove();
  let novo;
  if (acao === 'editar') {
    const r = await dialogo({ titulo: 'Saldo no banco', texto: 'Digite o saldo atual. Aceita 2.5kk, 250cc ou 2.500.000.', ok: 'Salvar saldo',
      campo: { valor: S.perfil.banco ? fmt(S.perfil.banco) : '', placeholder: 'ex: 2.500.000', gold: true },
      validar: (v) => { const n = gold(v); return n == null || n < 0 ? 'Valor não reconhecido.' : ''; } });
    if (r == null) return; novo = gold(r); if (novo == null || novo < 0) return toast('Valor não reconhecido.');
  } else {
    const v = gold($('#form-banco [name=valor]').value);
    if (v == null || v <= 0) return toast('Digite quanto foi para o banco (ex: 500k).');
    novo = (S.perfil.banco || 0) + (acao === 'mais' ? v : -v);
    if (novo < 0) return toast('O saldo não pode ficar negativo.');
  }
  const { data, error } = await sb.from('profiles').update({ banco: novo }).eq('id', S.user.id).select().single();
  if (error) return erro(error);
  S.perfil = data; renderPersonagem(); renderPainel(); toast(`Saldo no banco: ${fmt(novo)} gp`);
});
const ORIGEM_BANCO = { compra: '🛒', venda_market: '💰', venda_npc: '💰', gasto: '🧾', manual: '✎', compra_tc: '🪙' };
// ---------- compra de Tibia Coin: o servidor tira o valor do banco, registra a compra e guarda o preço pago ----------
// quantas Tibia Coins o jogador tem (guardado no perfil, profiles.analista.tc; só o dono edita)
const minhasTC = () => { const n = S.perfil?.analista?.tc; return Number.isInteger(n) && n >= 0 ? n : null; };
async function salvarMinhasTC(n) {
  const novo = { ...(S.perfil.analista && typeof S.perfil.analista === 'object' ? S.perfil.analista : {}), tc: n };
  const { error } = await sb.from('profiles').update({ analista: novo }).eq('id', S.user.id);
  if (error) { erro(error); return false; }
  S.perfil.analista = novo; return true;
}
async function editarMinhasTC() {
  const atual = minhasTC();
  const r = await dialogo({ titulo: 'Minhas Tibia Coins', texto: 'Quantas Tibia Coins você tem agora? (aparece no Store do jogo)', ok: 'Salvar',
    campo: { valor: atual != null ? fmt(atual) : '', placeholder: 'ex: 1.250', num: true },
    validar: (v) => { const n = +String(v).replace(/\D/g, ''); return String(v).trim() === '' || n > 1e7 ? 'Digite um número até 10.000.000.' : ''; } });
  if (r == null) return;
  const n = Math.floor(+String(r).replace(/\D/g, '') || 0);
  if (await salvarMinhasTC(n)) { renderPersonagem(); toast(`Tibia Coins: ${fmt(n)}`); }
}
function painelCompraTC() {
  const box = $('#card-char .pt-banco'); let el = $('.tc-compra', box);
  if (el) return el.remove();
  el = Object.assign(document.createElement('form'), { className: 'tc-compra', id: 'form-tc' });
  el.innerHTML = `<div class="tc-compra-cab"><b>🪙 Comprar Tibia Coin</b><button class="del" type="button" data-banco="tc-fechar" aria-label="Fechar">✕</button></div>` +
    `<div class="tc-compra-campos"><label>Quantas TC<input name="qtd" inputmode="numeric" placeholder="ex: 250" autocomplete="off" maxlength="9"></label>` +
    `<label>Preço de 1 TC (gp)<input name="preco" inputmode="numeric" placeholder="ex: 42.500" autocomplete="off" value="${S.perfil.preco_tc ? fmt(S.perfil.preco_tc) : ''}"></label></div>` +
    `<div class="tc-compra-res" aria-live="polite"></div>` +
    `<button class="btn mini-btn" type="submit" data-banco="tc-ok">Confirmar compra</button>` +
    `<p class="dica">O valor sai do seu saldo no banco e fica no histórico, e as TC entram em "Minhas TC". O preço que você pagou vira o preço atual da TC no site.</p>`;
  box.appendChild(el); el.qtd.focus(); calcTC();
}
function lerTC() {
  const f = $('#form-tc'); if (!f) return {};
  const qtd = Math.floor(+String(f.qtd.value).replace(/\D/g, '') || 0), preco = gold(f.preco.value);
  return { f, qtd, preco, total: qtd > 0 && preco > 0 ? qtd * preco : null };
}
function calcTC() {
  const { f, qtd, preco, total } = lerTC(); if (!f) return;
  const saldo = S.perfil.banco || 0, depois = total != null ? saldo - total : null;
  $('.tc-compra-res', f).innerHTML = total == null ? '<span class="muted">Digite a quantidade e o preço.</span>'
    : `<span>Total: <b>${fmt(total)} gp</b></span><span class="${depois < 0 ? 'neg' : 'muted'}">Banco depois: ${fmt(depois)} gp${depois < 0 ? ' (saldo insuficiente)' : ''}</span>`;
  $('[data-banco="tc-ok"]', f).disabled = total == null || depois < 0 || qtd > 1e6 || preco > 1e7;
}
async function comprarTC() {
  const { qtd, preco, total } = lerTC();
  if (total == null) return toast('Digite a quantidade de TC e o preço.');
  if (!await confirmar(`Comprar ${fmt(qtd)} TC?`, `${fmt(preco)} gp cada.\nSai do seu banco: ${fmt(total)} gp.`, { ok: '🪙 Comprar' })) return;
  const { data, error } = await sb.rpc('comprar_tc', { p_qtd: qtd, p_preco: preco });
  if (error) return erro(error);
  S.perfil.banco = data.banco; S.perfil.preco_tc = data.preco_tc;
  await salvarMinhasTC((minhasTC() || 0) + qtd); // a compra soma nas suas TC
  renderPersonagem(); renderPainel(); toast(`Compra registrada: ${fmt(qtd)} TC por ${fmt(total)} gp`);
}
$('#card-char').addEventListener('input', (e) => { if (e.target.closest('#form-tc')) calcTC(); });
$('#card-char').addEventListener('submit', (e) => { if (e.target.id === 'form-tc') { e.preventDefault(); comprarTC(); } });
async function historicoBanco() {
  const box = $('#card-char .pt-banco'); let h = $('.banco-hist', box);
  if (h) return h.remove();
  h = Object.assign(document.createElement('div'), { className: 'banco-hist' }); h.innerHTML = '<span class="muted">Carregando…</span>'; box.appendChild(h);
  const { data, error } = await sb.from('banco_movimentos').select('criado_em,origem,descricao,valor,saldo').order('criado_em', { ascending: false }).limit(12);
  if (error) { h.innerHTML = '<span class="muted">Não deu para carregar o histórico.</span>'; return; }
  h.innerHTML = data.length ? data.map((m) => `<div class="bh-linha"><span class="bh-ico" aria-hidden="true">${ORIGEM_BANCO[m.origem] || '•'}</span><span class="bh-desc">${esc(m.descricao || '')}<small class="muted">${new Date(m.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></span><b class="${cls(m.valor)}">${m.valor > 0 ? '+' : ''}${fmt(m.valor)}</b></div>`).join('')
    : '<span class="muted">Nenhum movimento ainda. Compras, vendas e gastos lançados no site aparecem aqui.</span>';
}
// imagens animadas da TibiaWiki (Fandom), com reserva: se não carregar (ou vier a imagem genérica de "não encontrada"),
// tenta a imagem oficial do Tibia.com e depois mostra um ícone
const urlWiki = (u) => (typeof u === 'string' && /^https:\/\/static\.wikia\.nocookie\.net\/tibia\/images\/[\w./%'()-]+\.gif\/revision\/latest\?path-prefix=en&format=original$/.test(u) ? u : '');
function imgAnimada(wiki, oficial, alt = '', cls = '', ico = '❔') {
  const w = urlWiki(wiki), o = imgSegura(oficial) || (/^[\w.-]+\.png$/.test(oficial || '') ? oficial : '');
  const lista = [...new Set([w, o].filter(Boolean))];
  if (!lista.length) return `<span class="img-ico ${cls}">${ico}</span>`;
  return `<img class="img-wiki ${cls}" src="${esc(lista[0])}" ${lista.length > 1 ? `data-fb="${esc(lista.slice(1).join(' '))}"` : ''} data-ico="${esc(ico)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer">`;
}
function falhaImg(i) {
  const resto = (i.dataset.fb || '').split(' ').filter(Boolean);
  if (resto.length) { i.dataset.fb = resto.slice(1).join(' '); i.src = resto[0]; return; }
  i.replaceWith(Object.assign(document.createElement('span'), { className: 'img-ico ' + [...i.classList].filter((c) => c !== 'img-wiki').join(' '), textContent: i.dataset.ico || '❔' }));
}
document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement && e.target.classList.contains('img-wiki')) falhaImg(e.target); }, true);
// imagem de um item pelo nome: a TibiaWiki guarda em /images/{md5[0]}/{md5[0..1]}/Nome_Do_Item.gif (o md5 é do nome do arquivo)
const md5 = (() => {
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
  const R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  return (txt) => {
    const b = new TextEncoder().encode(txt), n = ((b.length + 8) >> 6) + 1, w = new Int32Array(n * 16);
    b.forEach((x, i) => { w[i >> 2] |= x << ((i % 4) * 8); });
    w[b.length >> 2] |= 0x80 << ((b.length % 4) * 8); w[n * 16 - 2] = b.length * 8;
    let [a0, b0, c0, d0] = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
    for (let o = 0; o < w.length; o += 16) {
      let [A, Bb, C, D] = [a0, b0, c0, d0];
      for (let i = 0; i < 64; i++) {
        let f, g; const r = i >> 4;
        if (r === 0) { f = (Bb & C) | (~Bb & D); g = i; } else if (r === 1) { f = (D & Bb) | (~D & C); g = (5 * i + 1) % 16; }
        else if (r === 2) { f = Bb ^ C ^ D; g = (3 * i + 5) % 16; } else { f = C ^ (Bb | ~D); g = (7 * i) % 16; }
        const t = D; D = C; C = Bb; const x = (A + f + K[i] + w[o + g]) | 0, s = R[r * 4 + (i % 4)];
        Bb = (Bb + ((x << s) | (x >>> (32 - s)))) | 0; A = t;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + Bb) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    return [a0, b0, c0, d0].map((v) => Array.from({ length: 4 }, (_, k) => ((v >>> (k * 8)) & 255).toString(16).padStart(2, '0')).join('')).join('');
  };
})();
const _cacheItem = new Map();
function urlItemWiki(nome) {
  nome = String(nome || '').trim(); if (!nome || nome.length > 60 || !/^[\w '().-]+$/.test(nome)) return '';
  if (_cacheItem.has(nome)) return _cacheItem.get(nome);
  const arq = nome.charAt(0).toUpperCase() + nome.slice(1).replace(/ /g, '_') + '.gif', h = md5(arq);
  const u = `https://static.wikia.nocookie.net/tibia/images/${h[0]}/${h.slice(0, 2)}/${arq}/revision/latest?path-prefix=en&format=original`;
  _cacheItem.set(nome, u); return u;
}
// <img> pequeno do item, que some sozinho (vira um ícone discreto) se a TibiaWiki não tiver a imagem
const imgDoItem = (nome, cls = '') => imgAnimada(urlItemWiki(nome), '', '', 'item-mini ' + cls, '▫');

document.addEventListener('load', (e) => {
  const i = e.target; if (!(i instanceof HTMLImageElement) || !i.classList.contains('img-wiki')) return;
  if (i.naturalWidth === 300 && i.naturalHeight === 171 && i.src.includes('wikia.nocookie.net')) falhaImg(i);   // imagem genérica da Fandom
}, true);
const imgSegura = (u) => (typeof u === 'string' && /^https:\/\/static\.tibia\.com\//.test(u) ? u : '');
const YASIR_WIKI = 'https://static.wikia.nocookie.net/tibia/images/4/4a/Yasir.gif/revision/latest?path-prefix=en&format=original';
const CIDADES_YASIR = [['Carlin', 'Carlin'], ['Liberty Bay', 'Liberty Bay'], ['Ankrahmun', 'Ankrahmun']];
S.yasir = null; S.hoje = undefined;
const diaTibiaISO = diaTibia;
// Yasir: só o jogo avisa onde ele está (World Board); aqui os jogadores do mesmo mundo avisam uns aos outros
// mundo do Yasir: o escolhido no seletor (fica salvo neste navegador) ou o do personagem
const mundoYasir = () => { let m = null; try { m = localStorage.getItem('tc_yasir_mundo'); } catch { /* ok */ } return (m && (!S.mundos || S.mundos.includes(m)) ? m : null) || S.perfil?.mundo || null; };
// tempo real: quando alguém do mesmo mundo avisa, o servidor manda só um "mudou" (sem dado nenhum) num canal privado;
// aí o site busca o resumo de novo. Só quem está logado escuta, e ninguém consegue mandar mensagem pelo navegador.
let canalYasir = null, mundoOuvido = null, tYasir = null;
function ouvirYasir(mundo) {
  if (mundoOuvido === mundo && canalYasir) return;
  if (canalYasir) { sb.removeChannel(canalYasir); canalYasir = null; }
  mundoOuvido = mundo;
  try {
    canalYasir = sb.channel('yasir:' + mundo, { config: { private: true } })
      .on('broadcast', { event: 'mudou' }, () => { clearTimeout(tYasir); tYasir = setTimeout(() => { if (mundoYasir() === mundo) carregarYasir(); }, 400 + Math.random() * 600); })
      .subscribe();
  } catch { canalYasir = null; }
}
async function carregarYasir() {
  if (!S.mundos) { const { data } = await sb.from('mundos').select('nome').order('nome'); S.mundos = (data || []).map((w) => w.nome); }
  const mundo = mundoYasir(); if (!mundo) { S.yasir = []; renderHoje(S.hoje); return; }
  ouvirYasir(mundo);
  // resumo do mundo pelo servidor (não expõe quem avisou); se a função ainda não existir, usa a leitura antiga
  let { data, error } = await sb.rpc('yasir_hoje', { p_mundo: mundo });
  if (error) ({ data } = await sb.from('yasir_avisos').select('user_id,cidade').eq('mundo', mundo).eq('dia', diaTibiaISO()));
  else data = (data || []).map((a) => ({ cidade: a.cidade, user_id: a.meu ? S.user.id : null }));
  S.yasir = data || []; renderHoje(S.hoje);
}
async function avisarYasir(cidade) {
  const mundo = mundoYasir(); if (!mundo) return toast('Escolha o mundo no seletor do Yasir.');
  const meu = (S.yasir || []).find((a) => a.user_id === S.user.id);
  const r = meu && meu.cidade === cidade
    ? await sb.from('yasir_avisos').delete().eq('user_id', S.user.id).eq('mundo', mundo).eq('dia', diaTibiaISO())
    : await sb.from('yasir_avisos').upsert({ user_id: S.user.id, mundo, dia: diaTibiaISO(), cidade }, { onConflict: 'user_id,mundo,dia' });
  if (r.error) return erro(r.error);
  toast(meu && meu.cidade === cidade ? 'Aviso retirado.' : cidade === 'nao_veio' ? 'Obrigado! Avisado que o Yasir não veio hoje.' : `Obrigado! Avisado: Yasir em ${cidade} (${mundo}).`);
  carregarYasir();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-yasir]'); if (b) avisarYasir(b.dataset.yasir); });
document.addEventListener('change', (e) => {
  if (!e.target.matches?.('[data-yasir-mundo]')) return;
  const m = e.target.value; if (!S.mundos?.includes(m)) return;
  try { localStorage.setItem('tc_yasir_mundo', m); } catch { /* ok */ }
  S.yasir = null; carregarYasir();
});

function renderHoje(d) {
  if (d) S.hojeDados = d; else d = S.hojeDados || null;
  if (d !== undefined) S.hoje = d;
  const dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const tile = (rot, nome, sprite, extra = '', cls = '') => `<div class="hoje-tile ${cls}"><div class="hoje-img">${sprite}</div><div class="hoje-txt"><div class="hoje-rot">${rot}</div><div class="hoje-nome" title="${esc(nome || '')}">${esc(nome || (d ? '—' : 'carregando...'))}</div>${extra}</div></div>`;
  const spr = (wiki, img, nome, ico) => (imgSegura(img) || urlWiki(wiki) ? imgAnimada(wiki, img, nome || '', 'hoje-sprite', ico) : '<span class="hoje-vazio">?</span>');
  // Yasir no mundo do jogador
  const av = S.yasir || [], conta = new Map(); for (const a of av) conta.set(a.cidade, (conta.get(a.cidade) || 0) + 1);
  const meu = av.find((a) => a.user_id === S.user?.id)?.cidade;
  const top = [...conta].filter(([c]) => c !== 'nao_veio').sort((a, b) => b[1] - a[1])[0];
  const naoVeio = conta.get('nao_veio') || 0;
  const yNome = top ? top[0] : naoVeio ? 'não veio hoje' : 'sem aviso hoje';
  const yInfo = top ? `${top[1]} aviso${top[1] > 1 ? 's' : ''}` : naoVeio ? `${naoVeio} aviso${naoVeio > 1 ? 's' : ''}` : 'viu ele? avise:';
  const mY = mundoYasir();
  const ySel = `<select class="yasir-mundo" data-yasir-mundo aria-label="Mundo do Yasir" title="Em qual mundo você está">${mY ? '' : '<option value="">escolha o mundo</option>'}${(S.mundos || (mY ? [mY] : [])).map((w) => `<option ${w === mY ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>`;
  const yBtns = ySel + `<span class="yasir-btns">${CIDADES_YASIR.map(([c, r]) => `<button type="button" class="yb ${meu === c ? 'ativo' : ''}" data-yasir="${c}" title="Vi o Yasir em ${c}">${r === 'Liberty Bay' ? 'LB' : r.slice(0, 3)}</button>`).join('')}<button type="button" class="yb ${meu === 'nao_veio' ? 'ativo' : ''}" data-yasir="nao_veio" title="O Yasir não veio hoje">✕</button></span>`;
  $('#card-hoje').innerHTML = `<div class="pt-titulo">Hoje no Tibia</div><div class="hoje-grid">` +
    tile('Criatura em boost', d?.criatura, spr(d?.criaturaWiki, d?.criaturaImg, d?.criatura, '❔'), '<small class="muted">mais XP e loot</small>') +
    tile('Boss em boost', d?.boss, spr(d?.bossWiki, d?.bossImg, d?.boss, '💀'), '<small class="muted">mais chance de loot</small>') +
    tile('Rashid', rashidHoje(), imgAnimada(RASHID_WIKI, 'rashid.png', 'Rashid', 'hoje-sprite img-rashid', '🧳'), `<small class="muted">${dias[new Date(Date.now() - 6 * 3600e3).getDay()]} · muda no server save</small>${rashidMeu()}`) +
    tile('Yasir', yNome, imgAnimada(YASIR_WIKI, '', 'Yasir', 'hoje-sprite', '⛵'), `<small class="muted">${yInfo}</small>${yBtns}`, `yasir ${top ? 'visto' : ''}`) +
    `</div>`;
}

// Rashid × seu inventário: itens guardados que o Rashid é quem paga mais (lista de NPC da TibiaWiki)
async function carregarInvResumo() {
  if (!S.user) return;
  const { data, error } = await sb.from('inventario').select('item,qtd,so_market').gt('qtd', 0).limit(2000);
  if (error) return; S.invResumo = (data || []).filter((x) => !x.so_market); // itens marcados “vendo no Market” não contam para NPC renderHoje(S.hojeDados ?? null);
}
function rashidMeu() {
  if (!S.invResumo?.length || !S.itens?.length) return '';
  const paga = new Map(); for (const i of S.itens) if (i.npc === 'Rashid') paga.set(i.item.toLowerCase(), i.preco);
  let n = 0, tot = 0; for (const x of S.invResumo) { const p = paga.get(String(x.item).toLowerCase()); if (p) { n += x.qtd; tot += p * x.qtd; } }
  return n ? `<button type="button" class="link hoje-rashid-meu" data-ir="inventario" title="Itens do seu inventário que o Rashid compra pelo melhor preço">🎒 ${n} ite${n > 1 ? 'ns' : 'm'} seu${n > 1 ? 's' : ''} · ${fmtC(tot)}</button>` : '';
}
window.addEventListener('inventario-mudou', () => carregarInvResumo());
async function carregarPremium() {
  const [g, hp, dc] = await Promise.all([
    sb.from('gastos_extras').select('*').order('data', { ascending: false }),
    sb.from('historico_precos').select('*').order('data', { ascending: false }),
    sb.from('dados_conta').select('chave,valor'),
  ]);
  S.gastos = g.data || []; S.historico = hp.data || [];
  S.dadosConta = Object.fromEntries((dc.data || []).map((r) => [r.chave, r.valor]));
  setTimeout(avisarRevenda, 1500);
}
// ---------- dados guardados na conta (VIP): calculadoras e alertas ----------
const _filaConta = {};
function salvarNaConta(chave, valor) {
  if (!premium() || !['imbuements', 'party', 'timers', 'alertas', 'rotas', 'camadas'].includes(chave)) return;
  S.dadosConta = { ...(S.dadosConta || {}), [chave]: valor };
  clearTimeout(_filaConta[chave]);
  _filaConta[chave] = setTimeout(async () => {
    const { error } = await sb.from('dados_conta').upsert({ user_id: S.user.id, chave, valor, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id,chave' });
    if (error) erro(error);
  }, 800);
}
// alerta de revenda: itens do histórico cujo lucro por unidade passa do valor escolhido
const lucroMinRevenda = () => { const v = S.dadosConta?.alertas?.lucro_min; return Number.isFinite(v) && v > 0 ? v : null; };
function oportunidadesRevenda() {
  const min = lucroMinRevenda(); if (!min) return [];
  const vistos = new Set(), out = [];
  for (const h of S.historico || []) {
    const k = h.item.toLowerCase(); if (vistos.has(k)) continue; vistos.add(k);   // só o preço mais recente de cada item
    const n = melhorPreco(h.item); if (n && n.preco - h.preco >= min) out.push({ item: h.item, l: n.preco - h.preco, npc: n.npc });
  }
  return out.sort((x, y) => y.l - x.l);
}
let _avisouRevenda = false;
function avisarRevenda() {
  if (_avisouRevenda || !premium()) return; const ops = oportunidadesRevenda(); if (!ops.length) return;
  _avisouRevenda = true;
  toast(`🔔 ${ops.length} item${ops.length > 1 ? 's' : ''} do seu histórico com lucro de revenda acima de ${fmtC(lucroMinRevenda())}/un. Melhor: ${ops[0].item} (+${fmtC(ops[0].l)}).`);
}
// ---------- exportar planilhas (VIP) ----------
function baixarCsv(nome, linhas) {
  // ';' para o Excel em português; células que começam com = + - @ ganham ' na frente (evita fórmula maliciosa na planilha)
  const cel = (v) => { let t = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+(\.\d+)?$/.test(t)) t = "'" + t; return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const csv = '\ufeff' + linhas.map((l) => l.map(cel).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const el = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.appendChild(el); el.click(); el.remove(); URL.revokeObjectURL(url);
}
async function exportarCsv(tipo) {
  if (!premium()) return toast('Exportar planilhas é para apoiadores.');
  try {
    if (tipo === 'hunts') {
      const { data, error } = await sb.from('hunts').select('data,local,duracao_min,loot,gasto,profit,xp,obs').order('data');
      if (error) throw error;
      baixarCsv(`tibiahub-hunts-${hojeISO()}.csv`, [['Data', 'Local', 'Minutos', 'Loot', 'Gasto', 'Profit', 'XP', 'Observação'], ...(data || []).map((h) => [h.data, h.local, h.duracao_min, h.loot, h.gasto, h.profit, h.xp, h.obs])]);
    } else {
      const { data, error } = await sb.from('banco_movimentos').select('criado_em,origem,descricao,valor').order('criado_em');
      if (error) throw error;
      baixarCsv(`tibiahub-extrato-${hojeISO()}.csv`, [['Data e hora', 'Origem', 'Descrição', 'Valor (gp)'], ...(data || []).map((m) => [new Date(m.criado_em).toLocaleString('pt-BR'), m.origem, m.descricao, m.valor])]);
    }
  } catch (e) { erro(e); }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-csv]'); if (b) exportarCsv(b.dataset.csv); });
document.addEventListener('change', (e) => {
  if (e.target.id !== 'alerta-lucro') return;
  const v = gold(e.target.value); salvarNaConta('alertas', { lucro_min: v && v > 0 ? Math.min(v, 1e9) : null }); _avisouRevenda = false; renderHistorico();
});
function renderTudo() { renderPersonagem(); renderHoje(null); renderPainel(); renderHunts(); renderRanking(); renderNpc(); renderMarket(); renderGastos(); renderHistorico(); renderConta(); }

// ---------- level atual: o robô atualiza de 15 em 15 min (quando o personagem está online); a tela relê sozinha ----------
async function atualizarLevel() {
  if (!S.user || !S.perfil || document.hidden) return;
  const { data } = await sb.from('profiles').select('level').eq('id', S.user.id).single();
  if (data && data.level !== S.perfil.level) {
    const subiu = S.perfil.level && data.level > S.perfil.level;
    S.perfil.level = data.level; renderPersonagem(); renderPainel();
    if (subiu) toast(`Parabéns! Level ${data.level} 🎉`);
  }
}
setInterval(atualizarLevel, 5 * 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizarLevel(); });

// ---------- números do catálogo do site ----------
S.catalogo = null;
async function carregarCatalogo() {
  const { data } = await sb.rpc('estatisticas_site'); if (!data) return;
  S.catalogo = data; renderCatalogo(); renderNpcResumo(); window.renderBossesCatalogo?.();
}
function renderCatalogo() {
  const el = $('#catalogo-painel'), c = S.catalogo; if (!el || !c) return;
  const pct = c.itens_wiki ? Math.round((c.itens_lidos / c.itens_wiki) * 100) : 100;
  const chip = (ico, n, rot, extra = '', ir = '') => `<${ir ? `button type="button" data-ir="${ir}"` : 'div'} class="cat-chip"><span class="cat-ico" aria-hidden="true">${ico}</span><b>${fmt(n)}</b><span>${rot}${extra}</span></${ir ? 'button' : 'div'}>`;
  el.innerHTML = `<span class="cat-tit">O TibiaHub conhece</span>` +
    chip('🐉', c.criaturas, 'criaturas') + chip('💀', c.bosses_rastreados, 'bosses', '', 'bosses') +
    chip('💰', c.itens_npc, 'itens no NPC', pct < 100 ? ` <small class="muted">(${pct}%)</small>` : '', 'npc') +
    chip('🛡️', c.equipamentos, 'equipamentos', '', 'metas') + chip('🌍', c.mundos, 'mundos');
}

// ---------- navegação ----------
$$('#menu button').forEach((b) => b.onclick = () => {
  $$('#menu button').forEach((x) => x.classList.toggle('ativo', x === b));
  $$('.pag').forEach((p) => p.classList.toggle('hidden', p.id !== 'pag-' + b.dataset.pag));
  try { history.replaceState(null, '', b.dataset.pag === 'painel' ? location.pathname : '#' + b.dataset.pag); } catch { /* ok */ }
  window.scrollTo(0, 0);
});

// ---------- painel ----------
function somaDesde(iso) { return S.hunts.filter((h) => h.data >= iso).reduce((a, h) => a + h.profit, 0); }
// metas: só a diária é escolhida; a semanal (×7) e a mensal (× dias do mês) saem dela
function metasDe(p) {
  const d = (p && p.meta_diaria) || 0, h = hojeISO(), dm = new Date(Date.UTC(+h.slice(0, 4), +h.slice(5, 7), 0)).getUTCDate();
  return { dia: d, semana: d * 7, mes: d * dm, diasMes: dm };
}


// custo real por hora: lucro/h (já sem supplies) − imbuements do set do Oráculo (preços anotados) − gastos extras do mês por hora de hunt
async function carregarImbsCusto() {
  if (S.imbsCusto || S._imbsCarregando) return; S._imbsCarregando = true;
  const { data } = await sb.from('imbuements').select('nome,nivel,materiais').limit(300);
  S.imbsCusto = data || []; S._imbsCarregando = false; renderPainel();
}
function custoSetHora() {
  const v = ['knight', 'paladin', 'sorcerer', 'druid', 'monk'].find((x) => String(S.perfil?.vocacao || '').toLowerCase().includes(x));
  const set = v && S.perfil?.analista?.set?.[v]; if (!set || typeof set !== 'object') return null;
  const nomes = Object.values(set).flatMap((x) => (Array.isArray(x?.m) ? x.m : [])).filter((n) => typeof n === 'string');
  if (!nomes.length) return null;
  if (!S.imbsCusto) { carregarImbsCusto(); return null; }
  let tot = 0, falta = 0;
  for (const n of nomes) { const im = S.imbsCusto.find((x) => x.nome === n), c = im && window.custoImbTH ? window.custoImbTH(im) : null; if (c) tot += c.porHora; else falta++; }
  return { porHora: tot, n: nomes.length, falta };
}
function custoRealHTML(porHora, gastosMes, hMes) {
  if (porHora == null) return '';
  const set = custoSetHora(), minMes = hMes.reduce((a, h) => a + (h.duracao_min || 0), 0), extrasH = minMes ? (gastosMes * 60) / minMes : 0;
  if (!set?.porHora && !extrasH) return '';
  const real = porHora - (set?.porHora || 0) - extrasH;
  return `<div class="pn-real"><div class="pn-linha"><span>Lucro real por hora</span><b class="${cls(real)}">${fmtC(Math.round(real))}/h</b></div>
    <small class="muted">${fmtC(Math.round(porHora))} das hunts${set?.porHora ? ` − ${fmtC(Math.round(set.porHora))} de imbuements` : ''}${extrasH ? ` − ${fmtC(Math.round(extrasH))} de gastos extras` : ''}${set?.falta ? ` · ${set.falta} imbuement(s) sem preço` : ''}</small></div>`;
}
// previsão de level pelo ritmo de XP das hunts dos últimos 14 dias (usa a XP exata informada, se houver)
const expLevelTH = (l) => Math.round((50 / 3) * (l ** 3 - 6 * l ** 2 + 17 * l - 12));
function previsaoLevel() {
  const lvl = S.perfil?.level; if (!lvl) return '';
  const desde = (() => { const d = new Date(hojeISO() + 'T12:00'); d.setDate(d.getDate() - 13); return d.toISOString().slice(0, 10); })();
  const hs = S.hunts.filter((h) => h.data >= desde && h.xp > 0), xp14 = hs.reduce((a, h) => a + h.xp, 0);
  if (!xp14) return kpi('Próximo level', '<small class="muted">registre hunts com XP</small>');
  const fotos = S.xpFotos || [], ult = [...fotos].reverse().find((f) => f.experiencia != null);
  const exata = ult && ult.level === lvl, atual = exata ? ult.experiencia : expLevelTH(lvl), porDia = xp14 / 14, porHunt = xp14 / hs.length;
  const quando = (alvo) => { const falta = Math.max(0, expLevelTH(alvo) - atual), d = Math.ceil(falta / porDia), q = new Date(hojeISO() + 'T12:00'); q.setDate(q.getDate() + d);
    return { d, hunts: Math.ceil(falta / porHunt), data: q.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) }; };
  const p1 = quando(lvl + 1), marco = Math.ceil((lvl + 1) / 50) * 50 === lvl + 1 ? lvl + 51 : Math.ceil((lvl + 1) / 50) * 50, p2 = quando(marco);
  const nota = exata ? '' : ' title="Estimativa a partir do começo do level. Informe a XP do jogo para ficar exata."';
  return kpi(`Level ${lvl + 1}`, `<span${nota}>~${p1.d} dia${p1.d === 1 ? '' : 's'}</span><small class="muted"> ${p1.data} · ~${p1.hunts} hunt${p1.hunts === 1 ? '' : 's'}</small>`)
    + kpi(`Level ${marco}`, `~${p2.d} dias<small class="muted"> ${p2.data} · ~${p2.hunts} hunts</small>`);
}
function renderPainel() {
  window.renderPassos?.(); window.renderRotina?.(); window.renderSemana?.();
  const p = S.perfil, hoje = hojeISO();
  const d = new Date(hoje + 'T12:00'); const seg = new Date(d); seg.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const iniSemana = seg.toISOString().slice(0, 10), iniMes = hoje.slice(0, 8) + '01';
  const pHoje = S.hunts.filter((h) => h.data === hoje).reduce((a, h) => a + h.profit, 0);
  const pSem = somaDesde(iniSemana), pMes = somaDesde(iniMes);
  const total = S.hunts.reduce((a, h) => a + h.profit, 0);
  const comDur = S.hunts.filter((h) => h.duracao_min > 0);
  const porHora = comDur.length ? comDur.reduce((a, h) => a + h.profit, 0) / (comDur.reduce((a, h) => a + h.duracao_min, 0) / 60) : null;
  const xp = S.hunts.reduce((a, h) => a + (h.xp || 0), 0);
  const lootNpc = vendidoNpc(iniMes);
  const gastosMes = S.gastos.filter((g) => g.data >= iniMes).reduce((a, g) => a + g.valor, 0);
  let tradeMes = 0, tradeTotal = 0;
  for (const c of S.compras) { const r = calcCompra(c); tradeTotal += r.realizado; if (diaTrade(c) >= iniMes) tradeMes += r.realizado; }
  const resultadoMes = pMes + tradeMes - gastosMes;
  // painel em 3 blocos, sem repetir número: o mês (com de onde veio), o ritmo e o histórico
  const hMes = S.hunts.filter((h) => h.data >= iniMes), diaHoje = +hoje.slice(8, 10);
  const antIni = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 2, 1)).toISOString().slice(0, 10);
  const antFim = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 2, diaHoje)).toISOString().slice(0, 10);
  const pAnt = S.hunts.filter((h) => h.data >= antIni && h.data <= antFim).reduce((a, h) => a + h.profit, 0);
  const varMes = pAnt > 0 ? ((pMes - pAnt) / pAnt) * 100 : null;
  const xpDur = S.hunts.filter((h) => h.duracao_min > 0 && h.xp > 0), xpH = xpDur.length ? xpDur.reduce((a, h) => a + h.xp, 0) / (xpDur.reduce((a, h) => a + h.duracao_min, 0) / 60) : null;
  const melhor = hMes.reduce((m, h) => (!m || h.profit > m.profit ? h : m), null);
  const porDia = []; for (let i = 1; i <= diaHoje; i++) porDia.push(0);
  for (const h of hMes) { const i = +h.data.slice(8, 10) - 1; if (i >= 0 && i < porDia.length) porDia[i] += h.profit; }
  let acum = 0; const linhaAc = porDia.map((v) => (acum += v));
  const spark = (() => { if (porDia.length < 2) return ''; const W = 300, H = 56, mx = Math.max(1, ...linhaAc), mn = Math.min(0, ...linhaAc), Y = (v) => H - 4 - ((v - mn) / (mx - mn || 1)) * (H - 8), X = (i) => (i / (porDia.length - 1)) * W;
    const pts = linhaAc.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    return `<svg class="pn-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Lucro acumulado no mês"><polygon points="0,${Y(mn)} ${pts} ${W},${Y(mn)}" fill="${corTema('--ouro')}" opacity=".14"/><polyline points="${pts}" fill="none" stroke="${corTema('--ouro')}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; })();
  const parte = (rot, v, c) => (v ? `<span class="pn-parte"><i class="${c}"></i>${rot} <b class="${cls(v)}">${v > 0 && c !== 'g' ? '+' : ''}${fmt(v)}</b></span>` : '');
  const linhas = (arr) => arr.filter(Boolean).map(([r, v]) => `<div class="pn-linha"><span>${r}</span><b>${v}</b></div>`).join('');
  // hoje: lucro das hunts e o que entrou no banco vendendo ao NPC (dia pelo relógio do jogador)
  const diaLocal = diaDe;
  const npcDesde = (de, ate = '9999') => (S.vendasNpc || []).filter((v) => { const k = diaLocal(v.criado_em); return k >= de && k <= ate; });
  const npcHoje = npcDesde(hoje), vNpcHoje = npcHoje.reduce((t, v) => t + v.valor, 0), vNpcSem = npcDesde(iniSemana).reduce((t, v) => t + v.valor, 0);
  const hHoje = S.hunts.filter((h) => h.data === hoje);
  const tradeHoje = S.compras.reduce((t, c) => (diaTrade(c) === hoje ? t + calcCompra(c).realizado : t), 0);
  const gastosHoje = S.gastos.filter((g) => g.data === hoje).reduce((a, g) => a + g.valor, 0);
  // esta semana (segunda a domingo): lucro das hunts e a meta com a sobra das semanas anteriores do mês
  const hSem = S.hunts.filter((h) => h.data >= iniSemana && h.data <= hoje), jogSem = new Set(hSem.map((h) => h.data)).size;
  const blocoSemana = (() => {
    const md0 = p.meta_diaria || 0;
    let metaHTML = '';
    if (md0) {
      const hAnt = iniSemana > iniMes ? S.hunts.filter((h) => h.data >= iniMes && h.data < iniSemana) : [];
      const ini = hAnt.length ? hAnt.reduce((a, h) => a + h.profit, 0) - md0 * new Set(hAnt.map((h) => h.data)).size : 0;
      const alvo = md0 * jogSem, d = pSem - alvo + ini;
      if (jogSem || Math.abs(ini) > 999) metaHTML = `<div class="pn-meta"><span title="${Math.abs(ini) > 999 ? `inclui ${ini > 0 ? 'sobra' : 'falta'} de ${fmtC(Math.abs(ini))} das semanas anteriores do mês` : ''}">Meta (${fmtC(md0)} × ${jogSem} dia${jogSem === 1 ? '' : 's'})${Math.abs(ini) > 999 ? ` ${ini > 0 ? '+' : '−'}${fmtC(Math.abs(ini))} ant.` : ''}</span><b class="${d >= -999 ? 'pos' : 'neg'}">${Math.abs(d) < 1000 ? 'em dia' : d > 0 ? `sobra ${fmtC(d)}` : `falta ${fmtC(-d)}`}</b><div class="barra"><div class="${d >= -999 ? 'ok' : ''}" style="width:${alvo ? Math.min(100, Math.max(0, ((pSem + Math.max(0, ini)) / alvo) * 100)) : 100}%"></div></div></div>`;
    }
    return `<div class="pn-bloco pn-sem pn-clica" data-relat="semana" role="button" tabindex="0" title="Ver relatório da semana"><div class="pn-tit">Esta semana <span class="pn-ver">ver detalhes ›</span></div>
      <div class="pn-num ${cls(pSem)}">${fmt(pSem)}<small> gp</small></div><div class="pn-sub">lucro das hunts desde segunda, ${iniSemana.slice(8, 10)}/${iniSemana.slice(5, 7)}</div>
      ${metaHTML}${linhas([['Hunts na semana', fmt(hSem.length)], vNpcSem && ['Vendido ao NPC', `<span class="pos">${fmtC(vNpcSem)}</span>`], hSem.length && ['Média por hunt', `<span class="${cls(pSem)}">${fmtC(Math.round(pSem / hSem.length))}</span>`]])}</div>`;
  })();
  const blocoHoje = `<div class="pn-bloco pn-hoje pn-clica" data-relat="hoje" role="button" tabindex="0" title="Ver relatório de hoje"><div class="pn-tit">Hoje <span class="pn-ver">ver detalhes ›</span></div>
      <div class="pn-num ${cls(pHoje)}">${fmt(pHoje)}<small> gp</small></div><div class="pn-sub">lucro das hunts hoje</div>
      ${linhas([['Hunts hoje', hHoje.length ? `${fmt(hHoje.length)} <small class="muted">· ${fmtC(hHoje.reduce((t, h) => t + (h.loot || 0), 0))} de loot</small>` : '0'],
        ['Vendido ao NPC hoje', vNpcHoje ? `<span class="pos">${fmtC(vNpcHoje)}</span> <small class="muted">· ${fmt(npcHoje.length)}x</small>` : '<span class="muted">—</span>'],
        tradeHoje && ['Lucro Market → NPC hoje', `<span class="${cls(tradeHoje)}">${fmt(tradeHoje)}</span>`],
        gastosHoje && ['Gastos extras hoje', `<span class="neg">−${fmt(gastosHoje)}</span>`]])}
      ${vNpcHoje ? '<small class="muted pn-obs">A venda ao NPC é o loot virando gold no banco: não soma de novo no lucro.</small>' : ''}</div>`;
  // faixa no topo: quanto falta para a meta CHEIA da semana e do mês (meta diária × todos os dias) e quanto precisa por dia
  const alvos = (() => {
    const mt = metasDe(p); if (!mt.dia) return `<div class="pn-alvos vazio"><span>🎯 Defina a sua meta diária nas <b>Metas</b> para ver quanto falta na semana e no mês.</span></div>`;
    const diaSemIdx = (new Date(hoje + 'T12:00').getDay() + 6) % 7, diaMes = +hoje.slice(8, 10);
    const hojeFeito = pHoje > 0;
    const item = (rot, feito, alvo, diasTot, diasPassados) => {
      const falta = Math.max(0, alvo - feito), pct = alvo ? Math.min(100, Math.max(0, (feito / alvo) * 100)) : 0;
      const resta = diasTot - diasPassados - (hojeFeito ? 1 : 0), restaComHoje = diasTot - diasPassados;
      const dias = Math.max(1, hojeFeito ? resta : restaComHoje), porDia = falta / dias;
      const txt = !falta ? `<b class="pos">✅ batida!</b> sobrou ${fmtC(feito - alvo)}`
        : `faltam <b class="neg">${fmt(falta)}</b> · <span>${hojeFeito && !resta ? (rot.includes('semana') ? 'a semana termina hoje' : 'o mês termina hoje') : `${fmtC(Math.round(porDia))} por dia nos ${dias} dia${dias > 1 ? 's' : ''} que ${hojeFeito ? 'faltam depois de hoje' : 'restam (com hoje)'}`}</span>`;
      // ritmo: comparado com o esperado até hoje (meta diária × dias já passados, contando hoje)
      const esperado = mt.dia * (diasPassados + 1), dif = esperado ? ((feito - esperado) / esperado) * 100 : 0;
      const ritmoTxt = !falta ? '' : `<span class="pn-ritmo ${dif >= 0 ? 'pos' : 'neg'}" title="Esperado até hoje: ${fmt(esperado)} (${fmtC(mt.dia)} × ${diasPassados + 1} dia${diasPassados ? 's' : ''})">${dif >= 0 ? '▲' : '▼'} ${Math.abs(dif).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% ${dif >= 0 ? 'adiantado' : 'atrasado'}</span>`;
      return `<div class="pn-alvo"><div class="pn-alvo-topo"><span class="pn-alvo-rot">${rot} ${ritmoTxt}</span><span class="pn-alvo-num"><b class="${cls(feito)}">${fmtC(feito)}</b> de ${fmtC(alvo)} <small>${Math.floor(pct)}%</small></span></div>
        <div class="barra pn-alvo-barra"><div class="${!falta ? 'ok' : ''}" style="width:${pct}%"></div><i class="pn-alvo-marca" style="left:${alvo ? Math.min(100, (mt.dia * (diasPassados + 1) / alvo) * 100) : 0}%" title="onde deveria estar hoje"></i></div><div class="pn-alvo-txt">${txt}${falta ? ` · <span>esperado até hoje: ${fmtC(mt.dia * (diasPassados + 1))}</span>` : ''}</div></div>`;
    };
    return `<div class="pn-alvos">${item('🎯 Meta do mês', pMes, mt.mes, mt.diasMes, diaMes - 1)}${item('📅 Meta da semana', pSem, mt.semana, 7, diaSemIdx)}</div>`;
  })();
  $('#kpis').innerHTML = alvos + blocoHoje + blocoSemana + `<div class="pn-bloco pn-mes pn-clica" data-relat="mes" role="button" tabindex="0" title="Ver relatório do mês"><div class="pn-tit">Este mês <span class="pn-ver">ver detalhes ›</span></div>
      <div class="pn-num ${cls(resultadoMes)}">${fmt(resultadoMes)}<small> gp</small></div>
      <div class="pn-sub">${varMes == null ? 'resultado do mês' : `<span class="${varMes >= 0 ? 'pos' : 'neg'}">${varMes >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(varMes))}%</span> vs. o mesmo período do mês passado`}</div>
      ${tradeMes || gastosMes ? `<div class="pn-partes">${parte('Hunts', pMes, 'h')}${parte('Market → NPC', tradeMes, 'm')}${gastosMes ? parte('Gastos', -gastosMes, 'g') : ''}</div>` : ''}
      ${(() => { const md0 = p.meta_diaria || 0; if (!md0) return ''; const jog = new Set(hMes.map((h) => h.data)).size, alvo = md0 * jog, d = pMes - alvo; if (!jog) return '';
        return `<div class="pn-meta"><span>Meta do mês (${fmtC(md0)} × ${jog} dia${jog === 1 ? '' : 's'} com hunt)</span><b class="${d >= -999 ? 'pos' : 'neg'}">${Math.abs(d) < 1000 ? 'em dia' : d > 0 ? `sobra ${fmtC(d)}` : `falta ${fmtC(-d)}`}</b><div class="barra"><div class="${d >= -999 ? 'ok' : ''}" style="width:${Math.min(100, Math.max(0, (pMes / alvo) * 100))}%"></div></div></div>`; })()}
      ${linhas([lootNpc && ['Vendido ao NPC', `<span class="pos">${fmtC(lootNpc)}</span>`]])}
</div>
    <div class="pn-bloco pn-clica" data-relat="ritmo" role="button" tabindex="0" title="Ver o ritmo por local de hunt"><div class="pn-tit">Seu ritmo <span class="pn-ver">ver detalhes ›</span></div>
      <div class="pn-num">${porHora == null ? '—' : fmtC(Math.round(porHora))}<small> /hora</small></div><div class="pn-sub">lucro médio por hora de hunt</div>
      ${custoRealHTML(porHora, gastosMes, hMes)}
      ${linhas([hMes.length && ['Média por hunt no mês', `<span class="${cls(pMes)}">${fmtC(Math.round(pMes / hMes.length))}</span>`], ['Hunts no mês', fmt(hMes.length)], melhor && ['Melhor hunt do mês', `${esc(melhor.local)} · <span class="${cls(melhor.profit)}">${fmtC(melhor.profit)}</span>`], ['Desde o começo', `<span class="${cls(total)}">${fmtC(total)}</span>`], tradeTotal && ['Lucro Market → NPC (total)', `<span class="${cls(tradeTotal)}">${fmtC(tradeTotal)}</span>`]])}</div>`;
  const meta = (rot, atual, alvo) => {
    const pct = alvo > 0 ? Math.min(100, Math.max(0, (atual / alvo) * 100)) : 0;
    const txt = !alvo ? 'defina a meta' : atual >= alvo ? '✅ batida!' : `faltam ${fmt(alvo - atual)}`;
    return `<div class="meta"><div class="topo-meta"><span>${rot}: <b>${fmt(atual)}</b> / ${fmt(alvo)}</span><span class="muted">${txt}</span></div><div class="barra"><div class="${atual >= alvo && alvo ? 'ok' : ''}" style="width:${pct}%"></div></div></div>`;
  };
  // aba XP farmada: resumo compacto da XP das hunts
  { const xpMes = hMes.reduce((a, h) => a + (h.xp || 0), 0), comXp = S.hunts.filter((h) => h.xp > 0);
    const melhorXp = hMes.reduce((m, h) => (h.xp > 0 && (!m || h.xp > m.xp) ? h : m), null);
    const el = $('#xp-resumo'); if (el) el.innerHTML = kpi('XP das hunts no mês', xpMes ? fmtC(xpMes) : '—') + kpi('XP por hora', xpH ? fmtC(Math.round(xpH)) : '—')
      + previsaoLevel() + kpi('Média por hunt', comXp.length ? fmtC(Math.round(comXp.reduce((a, h) => a + h.xp, 0) / comXp.length)) : '—') + kpi('Melhor hunt do mês', melhorXp ? `${fmtC(melhorXp.xp)}<small class="muted"> ${esc(melhorXp.local)}</small>` : '—') + kpi('XP de todas as hunts', xp ? fmtC(xp) : '—'); }
  // meta diária com saldo: o que sobra num dia abate a falta dos outros (só dias com hunt, dentro do mês)
  const md = p.meta_diaria || 0;
  let blocoDia = meta('Hoje', pHoje, md);
  if (md) {
    const dias = new Map(); for (const h of hMes) dias.set(h.data, (dias.get(h.data) || 0) + h.profit);
    const ordem = [...dias.keys()].sort(), extrato = []; let saldoAnt = 0;
    for (const d of ordem) { if (d === hoje) continue; saldoAnt += dias.get(d) - md; extrato.push([d, dias.get(d), saldoAnt]); }
    const jogouHoje = dias.has(hoje), alvoHoje = Math.max(0, md - saldoAnt), saldo = saldoAnt + (jogouHoje ? pHoje - md : 0);
    if (jogouHoje) extrato.push([hoje, pHoje, saldo]);
    const kk = (v) => fmtC(Math.abs(Math.round(v)));
    const selo = Math.round(saldo) === 0 ? '<span class="ms-selo pos">✅ Meta em dia: saldo zerado</span>' : saldo > 0 ? `<span class="ms-selo pos">✅ Sobra de ${kk(saldo)} no mês</span>` : `<span class="ms-selo neg">⚠️ Faltam ${kk(saldo)} no mês</span>`;
    const pct = alvoHoje > 0 ? Math.min(100, Math.max(0, (pHoje / alvoHoje) * 100)) : 100;
    const txtHoje = alvoHoje <= 0 ? `✅ a sobra dos outros dias já cobre a meta de hoje${pHoje ? ` (e você ainda fez ${fmtC(pHoje)})` : ''}`
      : pHoje >= alvoHoje ? `✅ batida!${pHoje - alvoHoje >= 1000 ? ` sobraram ${kk(pHoje - alvoHoje)}` : ''}` : `faltam ${kk(alvoHoje - pHoje)}`;
    const ajuste = saldoAnt > 0 ? `a sobra de ${kk(saldoAnt)} dos outros dias abate ${kk(Math.min(md, saldoAnt))} da meta de hoje`
      : saldoAnt < 0 ? `inclui ${kk(saldoAnt)} que faltou nos outros dias` : '';
    blocoDia = `<div class="ms-wrap"><div class="meta ms-dia"><div class="topo-meta"><span>Hoje: <b>${fmt(pHoje)}</b>${alvoHoje > 0 ? ` / ${fmt(alvoHoje)}${alvoHoje !== md ? ` <small class="muted">(meta ${fmtC(md)})</small>` : ''}` : ` <small class="muted">(meta de ${fmtC(md)} já coberta pela sobra)</small>`}</span><span class="muted">${txtHoje}</span></div>
      <div class="barra"><div class="${pct >= 100 ? 'ok' : ''}" style="width:${pct}%"></div></div>${ajuste ? `<small class="muted ms-ajuste">${ajuste}</small>` : ''}</div>
      <div class="ms-saldo">${selo}<small class="muted">meta de ${fmtC(md)} por dia jogado · ${fmt(extrato.length)} dia${extrato.length === 1 ? '' : 's'} com hunt neste mês</small></div>
      ${extrato.length ? `<div class="ms-extrato" aria-label="Extrato da meta diária">${extrato.slice(-7).map(([d, v, ac]) => { const dif = v - md; return `<div class="ms-dia-chip ${dif >= 0 ? 'ok' : ac >= 0 ? 'coberto' : 'nao'}"><b>${d.slice(8)}/${d.slice(5, 7)}</b><span>${fmtC(v)}</span><small class="${dif >= 0 ? 'pos' : 'neg'}">${dif >= 0 ? 'sobrou' : 'faltou'} ${kk(dif)}</small>${dif < 0 && ac >= 0 ? '<small class="pos">✓ coberto pela sobra</small>' : ''}<small class="muted">saldo ${ac >= 0 ? '+' : '−'}${kk(ac)}</small></div>`; }).join('')}</div>` : ''}</div>`;
  }
  const mt = metasDe(p);
  // semana e mês com a MESMA regra do saldo: meta diária × dias em que você caçou (o dia sem hunt não vira falta)
  const metaSaldo = (rot, desde, cheia, qtdDias, ini = 0) => {
    const hs = S.hunts.filter((h) => h.data >= desde && h.data <= hoje), feito = hs.reduce((a, h) => a + h.profit, 0), jog = new Set(hs.map((h) => h.data)).size;
    if (!md) return meta(rot, feito, 0);
    const alvo = md * jog, d = feito - alvo + ini, pct = alvo ? Math.min(100, Math.max(0, ((feito + Math.max(0, ini)) / alvo) * 100)) : 0;
    const txt = !jog && Math.abs(ini) < 1000 ? 'nenhum dia com hunt ainda' : Math.abs(d) < 1000 ? '✅ em dia' : d > 0 ? `✅ sobra ${fmtC(d)}` : `⚠️ falta ${fmtC(-d)}`;
    return `<div class="meta"><div class="topo-meta"><span>${rot}: <b>${fmt(feito)}</b> / ${fmt(alvo)} <small class="muted">(${fmtC(md)} × ${jog} dia${jog === 1 ? '' : 's'} com hunt)</small></span><span class="${d >= -999 ? 'pos' : 'neg'}">${txt}</span></div>
      <div class="barra"><div class="${d >= -999 && jog ? 'ok' : ''}" style="width:${pct}%"></div></div><small class="muted ms-ajuste">${Math.abs(ini) > 999 ? `inclui ${ini > 0 ? 'sobra' : 'falta'} de ${fmtC(Math.abs(ini))} das semanas anteriores do mês · ` : ''}se caçar todos os ${qtdDias} dias: ${fmtC(cheia)}</small></div>`;
  };
  // a semana herda o saldo das semanas anteriores do mesmo mês
  const iniSem = !md || iniSemana <= iniMes ? 0 : (() => { const hs = S.hunts.filter((h) => h.data >= iniMes && h.data < iniSemana); return hs.reduce((a, h) => a + h.profit, 0) - md * new Set(hs.map((h) => h.data)).size; })();
  $('#metas').innerHTML = blocoDia + metaSaldo('Semana', iniSemana, mt.semana, 7, iniSem) + metaSaldo('Mês', iniMes, mt.mes, mt.diasMes);
  const f = $('#form-metas');
  if (document.activeElement !== f.meta_diaria) f.meta_diaria.value = p.meta_diaria ? fmt(p.meta_diaria) : '';
  { const c = $('#metas-calc'); if (c) c.innerHTML = mt.dia ? `Semana: <b>${fmt(mt.semana)}</b> · Mês: <b>${fmt(mt.mes)}</b> <small class="muted">(calculadas da diária)</small>` : '<span class="muted">A semanal e a mensal saem da diária.</span>'; }
  renderGrafico();
}
$('#form-metas').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target, upd = {};
  upd.meta_diaria = Math.max(0, gold(f.meta_diaria.value) ?? 0); const mt = metasDe(upd); upd.meta_semanal = mt.semana; upd.meta_mensal = mt.mes;
  const { data, error } = await sb.from('profiles').update(upd).eq('id', S.user.id).select().single();
  if (error) return erro(error);
  S.perfil = data; renderPainel(); toast('Salvo!');
};
function renderGrafico() {
  const dias = [], hoje = new Date(hojeISO() + 'T12:00');
  const nDias = premium() ? 30 : 7, tit = $('#grafico')?.closest('.card')?.querySelector('h2');
  if (tit) tit.textContent = `Profit por dia (últimos ${nDias} dias)${premium() ? '' : ' · 30 dias para apoiadores'}`;
  for (let i = nDias - 1; i >= 0; i--) { const d = new Date(hoje); d.setDate(d.getDate() - i); dias.push(d.toISOString().slice(0, 10)); }
  const por = new Map(dias.map((d) => [d, 0]));
  for (const h of S.hunts) if (por.has(h.data)) por.set(h.data, por.get(h.data) + h.profit);
  const vals = dias.map((d) => por.get(d)), meta = S.perfil.meta_diaria || 0;
  const W = Math.max(520, Math.round($('#grafico').clientWidth || 900)), H = 260, L = 60, T = 20, B = 30, max = Math.max(meta, ...vals, 1), min = Math.min(0, ...vals);
  const y = (v) => T + (H - T - B) * (1 - (v - min) / (max - min || 1)), bw = (W - L - 10) / dias.length;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Profit por dia">`;
  for (let i = 0; i <= 4; i++) { const v = min + ((max - min) * i) / 4; s += `<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="${corTema('--grade')}"/><text x="${L - 6}" y="${y(v) + 4}" fill="${corTema('--muted')}" font-size="11" text-anchor="end">${fmtC(v)}</text>`; }
  vals.forEach((v, i) => {
    const x = L + i * bw + bw * 0.15, top = Math.min(y(v), y(0)), h = Math.abs(y(v) - y(0));
    s += `<rect x="${x}" y="${top}" width="${bw * 0.7}" height="${Math.max(h, v ? 1 : 0)}" rx="2" fill="${v < 0 ? corTema('--verm') : meta && v >= meta ? corTema('--verde') : corTema('--ouro')}"><title>${fmtData(dias[i])}: ${fmt(v)} gp</title></rect>`;
    if (i % 5 === 4 || i === 29) s += `<text x="${x + bw * 0.35}" y="${H - 10}" fill="${corTema('--muted')}" font-size="11" text-anchor="middle">${dias[i].slice(8)}/${dias[i].slice(5, 7)}</text>`;
  });
  if (meta) s += `<line x1="${L}" x2="${W - 10}" y1="${y(meta)}" y2="${y(meta)}" stroke="${corTema('--verde')}" stroke-width="2"/><text x="${W - 12}" y="${y(meta) - 6}" fill="${corTema('--verde')}" font-size="12" text-anchor="end">meta ${fmtC(meta)}</text>`;
  const comHunt = vals.filter((v) => v !== 0);
  if (comHunt.length) { const md = comHunt.reduce((a, v) => a + v, 0) / comHunt.length; s += `<line x1="${L}" x2="${W - 10}" y1="${y(md)}" y2="${y(md)}" stroke="${corTema('--muted')}" stroke-width="1.2" stroke-dasharray="4 4"/><text x="${L + 4}" y="${y(md) - 5}" fill="${corTema('--muted')}" font-size="11">média dos dias com hunt ${fmtC(md)}</text>`; }
  $('#grafico').innerHTML = s + '</svg>';
}

// ---------- hunts ----------
const metaDif = (d) => `<span class="meta-dif ${d >= 0 ? 'pos' : 'neg'}">${d > 0 ? '+' : ''}${fmt(d)}</span>`;
function renderHunts() {
  $('#limite-hunts').textContent = premium() ? 'Apoiador: hunts ilimitadas' : `Plano grátis: ${S.hunts.length}/${LIMITE_GRATIS} hunts`;
  $('#locais').innerHTML = [...new Set(S.hunts.map((h) => h.local))].map((n) => `<option value="${esc(n)}">`).join('');
  const t = $('#tabela-hunts');
  if (!S.hunts.length) return (t.innerHTML = '<tr><td class="bloqueio">Nenhuma hunt ainda. Registre a primeira acima.</td></tr>');
  const meta = S.perfil.meta_diaria || 0, porDia = new Map();
  for (const h of S.hunts) porDia.set(h.data, (porDia.get(h.data) || 0) + h.profit);
  const opH = (v) => Array.from({ length: 13 }, (_, k) => `<option value="${k}" ${k === v ? 'selected' : ''}>${k} h</option>`).join('');
  const opM = (v) => Array.from({ length: 12 }, (_, k) => k * 5).map((m) => `<option value="${m}" ${m === v ? 'selected' : ''}>${String(m).padStart(2, '0')} min</option>`).join('');
  const linha = (h) => {
    if (editandoHunt.has(h.id)) {
      const d = h.duracao_min || 0;
      return `<tr data-id="${h.id}" class="hunt-editando"><td><input type="date" data-h="data" value="${esc(h.data)}" required></td><td><input data-h="local" list="locais" maxlength="80" value="${esc(h.local)}"></td>` +
        `<td class="num"><input class="qtd" data-h="loot" data-gold data-sem-dica value="${fmt(h.loot)}"></td><td class="num"><input class="qtd" data-h="gasto" data-gold data-sem-dica value="${fmt(h.gasto)}"></td>` +
        `<td class="num muted">—</td><td class="num"><span class="dur"><select data-h="dur_h" aria-label="Horas">${opH(Math.floor(d / 60))}</select><select data-h="dur_m" aria-label="Minutos">${opM(d % 60 - (d % 5))}</select></span></td>` +
        `<td class="num muted">—</td><td class="num muted">—</td><td><input data-h="obs" maxlength="200" value="${esc(h.obs || '')}"></td>` +
        `<td class="acao-npc"><div class="acoes-hunt"><button class="btn-ok" type="button" data-hunt-acao="salvar" title="Salvar" aria-label="Salvar hunt"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="del" type="button" data-hunt-acao="cancelar" title="Cancelar edição">↺</button></div></td></tr>`;
    }
    return `<tr data-id="${h.id}"><td>${fmtData(h.data)}</td><td>${esc(h.local)}</td><td class="num">${fmt(h.loot)}</td><td class="num">${fmt(h.gasto)}</td><td class="num ${cls(h.profit)}"><b>${fmt(h.profit)}</b></td><td class="num">${fmtDur(h.duracao_min)}</td><td class="num">${h.duracao_min ? fmt(h.profit / (h.duracao_min / 60)) : '—'}</td>` +
      `<td class="num">${meta ? metaDif(porDia.get(h.data) - meta) : '<span class="muted">defina</span>'}</td><td class="muted">${esc(h.obs)}</td>` +
      `<td class="acao-npc"><div class="acoes-hunt"><button class="btn-editar" type="button" data-hunt-acao="editar" title="Editar" aria-label="Editar hunt de ${esc(fmtData(h.data))}">✎ Editar</button><button class="del" type="button" data-hunt-acao="apagar" title="Apagar">✕</button></div></td></tr>`;
  };
  t.innerHTML = `<tr><th>Data</th><th>Hunt</th><th class="num">Loot</th><th class="num">Supplies</th><th class="num">Profit</th><th class="num">Duração</th><th class="num">Profit/h</th><th class="num" title="Profit do dia menos a meta diária">Meta do dia</th><th>Obs.</th><th></th></tr>` +
    paginar('tabela-hunts', S.hunts, 15, renderHunts).map(linha).join('');
}
// histórico de hunts: editar na própria linha, salvar com ✓, apagar com ✕
const editandoHunt = new Set();
$('#tabela-hunts').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-hunt-acao]'); if (!b) return;
  const tr = b.closest('tr'), id = +tr.dataset.id, acao = b.dataset.huntAcao;
  if (acao === 'editar') { editandoHunt.add(id); renderHunts(); $(`#tabela-hunts tr[data-id="${id}"] [data-h=loot]`)?.focus(); return; }
  if (acao === 'cancelar') { editandoHunt.delete(id); renderHunts(); return; }
  if (acao === 'apagar') {
    if (!await confirmar('Apagar esta hunt?', 'Ela sai do histórico, das metas e do ranking.', { tipo: 'perigo', ok: 'Apagar' })) return;
    const { error } = await sb.from('hunts').delete().eq('id', id);
    if (error) return erro(error);
    S.hunts = S.hunts.filter((h) => h.id !== id); renderPainel(); renderHunts(); renderRanking(); return;
  }
  if (acao === 'salvar') {
    const v = (c) => $(`[data-h=${c}]`, tr).value;
    const row = { data: v('data'), local: v('local').trim().slice(0, 80), loot: gold(v('loot')), gasto: gold(v('gasto')), duracao_min: (+v('dur_h') * 60 + +v('dur_m')) || null, obs: v('obs').trim().slice(0, 200) || null };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.data)) return toast('Confira a data.');
    if (!row.local) return toast('Digite o nome da hunt.');
    if (row.loot == null || row.gasto == null || row.loot < 0 || row.gasto < 0) return toast('Confira os valores de loot e supplies.');
    b.disabled = true;
    const { data, error } = await sb.from('hunts').update(row).eq('id', id).select().single();
    if (error) { b.disabled = false; return erro(error); }
    Object.assign(S.hunts.find((h) => h.id === id), data);
    S.hunts.sort((a, c) => (c.data > a.data ? 1 : c.data < a.data ? -1 : c.id - a.id));
    editandoHunt.delete(id); renderPainel(); renderPersonagem(); renderHunts(); renderRanking();
    toast(`Hunt atualizada: profit de ${fmt(data.profit)} gp`);
  }
});
$('#tabela-hunts').addEventListener('keydown', (e) => {
  const tr = e.target.closest('tr.hunt-editando'); if (!tr) return;
  if (e.key === 'Enter') { e.preventDefault(); $('[data-hunt-acao=salvar]', tr).click(); }
  if (e.key === 'Escape') { e.preventDefault(); $('[data-hunt-acao=cancelar]', tr).click(); }
});
$('#form-hunt').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  const row = { data: f.data.value, local: f.local.value.trim(), loot: gold(f.loot.value), gasto: gold(f.gasto.value), duracao_min: (+f.dur_h.value * 60 + +f.dur_m.value) || null, xp: gold(f.xp.value), obs: f.obs.value.trim() || null };
  if (row.loot == null || row.gasto == null) return toast('Confira os valores de loot e supplies.');
  if (!(await salvarHunt(row))) return;
  f.reset(); f.data.value = hojeISO(); $$('.gold-dica', f).forEach((h) => (h.textContent = ''));
};
// grava uma hunt (formulário ou leitor do Hunt Analyzer) e atualiza as telas
async function salvarHunt(row) {
  const { data, error } = await sb.from('hunts').insert(row).select().single();
  if (error) { erro(error); return null; }
  S.hunts.unshift(data); S.hunts.sort((a, b) => (b.data > a.data ? 1 : b.data < a.data ? -1 : b.id - a.id));
  renderPainel(); renderPersonagem(); renderHunts(); renderRanking(); toast(`Hunt salva: profit de ${fmt(data.profit)} gp`);
  return data;
}

// ---------- ranking ----------
function bloqueado(txt) { return `<div class="bloqueio">🔒 ${txt}<br><br><button class="btn" type="button" data-ir="conta">Seja apoiador</button></div>`; }
function renderRanking() {
  const el = $('#ranking');
  if (!premium()) return (el.innerHTML = bloqueado('O ranking mostra qual hunt rende mais por vez e por hora. Para apoiadores do TibiaHub.'));
  const g = new Map();
  for (const h of S.hunts) {
    const r = g.get(h.local) || { local: h.local, n: 0, profit: 0, min: 0, pDur: 0, xp: 0 };
    r.n++; r.profit += h.profit; r.xp += h.xp || 0; if (h.duracao_min) { r.min += h.duracao_min; r.pDur += h.profit; } g.set(h.local, r);
  }
  const rs = [...g.values()].sort((a, b) => b.profit / b.n - a.profit / a.n);
  if (!rs.length) return (el.innerHTML = '<div class="bloqueio">Registre hunts para ver o ranking.</div>');
  el.innerHTML = `<div class="tabela-wrap"><table><tr><th>#</th><th>Hunt</th><th class="num">Profit médio</th><th class="num">Profit/h</th><th class="num">Profit total</th><th class="num">Vezes</th><th class="num">XP total</th></tr>` +
    rs.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.local)}</td><td class="num ${cls(r.profit)}"><b>${fmt(r.profit / r.n)}</b></td><td class="num">${r.min ? fmt(r.pDur / (r.min / 60)) : '—'}</td><td class="num">${fmt(r.profit)}</td><td class="num">${r.n}</td><td class="num">${fmtC(r.xp)}</td></tr>`).join('') + '</table></div>';
}

// ---------- Vender no NPC: digita a quantidade, vê o lucro e confirma (o valor entra no banco) ----------
const L = (id) => S.loot.get(id) || { qtd: 0, pm: null, qm: null };
const qtdNpc = new Map();                                  // quantidade digitada em cada linha (ainda não vendida)
S.vendasNpc = [];
async function carregarVendasNpc() {
  const d = new Date(); d.setMonth(d.getMonth() - 6, 1); const ini = d.toISOString().slice(0, 10);   // 6 meses, para as métricas por semana e mês
  const { data } = await sb.from('banco_movimentos').select('criado_em,descricao,valor').eq('origem', 'venda_npc').gte('criado_em', ini).order('criado_em', { ascending: false }).limit(5000);
  S.vendasNpc = data || []; renderNpcResumo(); renderPainel();
}
const vendidoNpc = (desde) => (S.vendasNpc || []).filter((v) => diaDe(v.criado_em) >= desde).reduce((t, v) => t + v.valor, 0);
const grupoNpc = (i) => (i.fonte === 'wiki' ? 'Outros NPCs' : i.npc);
function renderNpc() {
  const npcs = ['Todos', ...new Set(S.itens.filter((i) => i.fonte !== 'wiki').map((i) => i.npc)), ...(S.itens.some((i) => i.fonte === 'wiki') ? ['Outros NPCs'] : [])];
  if (!npcs.includes(S.filtroNpc)) S.filtroNpc = 'Todos';
  $('#chips-npc').innerHTML = npcs.map((n) => `<button class="chip ${n === S.filtroNpc ? 'ativo' : ''}" data-npc="${esc(n)}">${esc(n)}</button>`).join('');
  $$('#chips-npc .chip').forEach((c) => c.onclick = () => { S.filtroNpc = c.dataset.npc; PG['tabela-npc'] = 1; renderNpc(); });
  renderNpcResumo(); tabelaNpc();
}
function linhaNpc(i) {
  const q = qtdNpc.get(i.id) || 0;
  const outros = String(i.npcs || '').replace(/\|.*$/s, '').split(',').map((x) => x.trim()).filter((x) => x && x !== i.npc && /^[A-Z][A-Za-z' .()-]*(:\s*\d+)?$/.test(x));
  return `<tr data-id="${i.id}"><td><span class="item-nome">${imgDoItem(i.item)}${esc(i.item)}</span></td><td class="muted">${esc(i.npc)}${outros.length ? ` <small class="npc-mais" title="Também compram: ${esc(outros.join(', '))}">+${outros.length}</small>` : ''}</td><td class="num">${fmt(i.preco)}</td>` +
    `<td class="num"><input class="qtd" data-campo="vender" data-num inputmode="numeric" placeholder="0" value="${q ? fmt(q) : ''}" aria-label="Quantidade de ${esc(i.item)}"></td>` +
    `<td class="num lucro-npc ${q ? 'pos' : 'muted'}"><b>${q ? fmt(q * i.preco) : '—'}</b></td>` +
    `<td class="acao-npc"><button class="btn-ok btn-ok-txt" type="button" data-npc-acao="vender" ${q ? '' : 'disabled'} title="Vendi: o valor entra no banco">💰 Vendi</button></td></tr>`;
}
function tabelaNpc() {
  const q = $('#busca-item').value.trim().toLowerCase();
  const lista = S.itens.filter((i) => (S.filtroNpc === 'Todos' || grupoNpc(i) === S.filtroNpc) && (!q || i.item.toLowerCase().includes(q)));
  // itens já digitados ficam no topo; o resto é dividido em páginas
  const ordenada = [...lista.filter((i) => qtdNpc.get(i.id)), ...lista.filter((i) => !qtdNpc.get(i.id))];
  const vis = paginar('tabela-npc', ordenada, 25, tabelaNpc);
  $('#tabela-npc').innerHTML = `<tr><th>Item</th><th>NPC</th><th class="num">Preço NPC</th><th class="num">Quantidade</th><th class="num">Lucro</th><th></th></tr>` +
    (vis.length ? vis.map(linhaNpc).join('') : `<tr><td colspan="6" class="bloqueio">Nenhum item encontrado${q ? ` para "${esc(q)}"` : ''}.${q.length >= 3 ? `<br><small class="muted">A lista completa da TibiaWiki ainda está chegando.</small><br><button class="btn mini-btn" type="button" data-pedir-item>Buscar "${esc(q)}" na TibiaWiki agora</button>` : ''}</td></tr>`) +
    '';
}
$('#busca-item').oninput = () => { PG['tabela-npc'] = 1; tabelaNpc(); };
// item que ainda não chegou: passa na frente da fila do robô (chega em até ~2 minutos)
$('#tabela-npc').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pedir-item]'); if (!b) return;
  const q = $('#busca-item').value.trim(); b.disabled = true;
  const { data, error } = await sb.rpc('pedir_item_npc', { p_busca: q });
  if (error) { b.disabled = false; return erro(error); }
  if (data.na_fila) toast(`Pedido feito: ${data.na_fila} item(ns) com "${q}" chegam em até 2 minutos. Recarregue a página depois.`);
  else if (data.ja_lido) toast(`A TibiaWiki já foi consultada: nenhum NPC compra itens com "${q}".`);
  else toast(`Nenhum item com "${q}" na TibiaWiki. Confira o nome em inglês.`);
});
// lucro aparece enquanto digita
$('#tabela-npc').addEventListener('input', (e) => {
  if (!e.target.matches('input[data-campo=vender]')) return;
  const tr = e.target.closest('tr'), id = +tr.dataset.id, it = S.itens.find((i) => i.id === id); if (!it) return;
  const q = inteiro(e.target.value) || 0; qtdNpc.set(id, q);
  const td = $('.lucro-npc', tr); td.className = `num lucro-npc ${q ? 'pos' : 'muted'}`; td.innerHTML = `<b>${q ? fmt(q * it.preco) : '—'}</b>`;
  $('[data-npc-acao=vender]', tr).disabled = !q;
});
$('#tabela-npc').addEventListener('click', (e) => { const b = e.target.closest('[data-npc-acao=vender]'); if (b) venderNpc(+b.closest('tr').dataset.id, b); });
$('#tabela-npc').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches('input[data-campo=vender]')) return;
  e.preventDefault(); const tr = e.target.closest('tr'); venderNpc(+tr.dataset.id, $('[data-npc-acao=vender]', tr));
});
// o servidor confere o preço pela lista do site e põe o valor no banco
async function venderNpc(id, btn, op = {}) { // op: { semConfirmar, silencioso } (venda em lote do inventário)
  const it = S.itens.find((i) => i.id === id), q = qtdNpc.get(id) || 0; if (!it || !q) return toast('Digite a quantidade que vendeu.');
  if (!op.semConfirmar && !await confirmar(`Vendeu ${fmt(q)} ${it.item}?`, `${it.npc} paga ${fmt(it.preco)} gp cada.\nEntra no seu banco: ${fmt(q * it.preco)} gp.`, { ok: '💰 Vendi' })) return;
  if (btn) btn.disabled = true;
  const l = L(id);
  const g = await sb.from('loot_guardado').upsert({ user_id: S.user.id, item_id: id, qtd: (l.qtd || 0) + q, preco_market: l.pm, qtd_market: l.qm });
  if (g.error) { if (btn) btn.disabled = false; return erro(g.error); }
  const { data, error } = await sb.rpc('vender_loot_npc', { p_item: id, p_qtd: q });
  if (error) { if (btn) btn.disabled = false; return erro(error); }
  S.loot.set(id, { ...l, qtd: data.qtd });
  if (data.banco != null) S.perfil.banco = data.banco;
  qtdNpc.delete(id);
  S.vendasNpc.unshift({ criado_em: new Date().toISOString(), descricao: `${q}x ${it.item} (${it.npc})`, valor: data.recebido });
  const tr = $(`#tabela-npc tr[data-id="${id}"]`); if (tr) tr.outerHTML = linhaNpc(it);
  renderNpcResumo(); renderPersonagem(); renderPainel();
  if (op.silencioso) return data.recebido || 0;
  toast(`+${fmt(data.recebido)} gp no banco (${fmt(q)} ${it.item})`);
  window.dispatchEvent(new Event('inventario-mudou'));
  return data.recebido || 0;
}
function renderNpcResumo() {
  const hoje = hojeISO(), mes = hoje.slice(0, 8) + '01';
  $('#resumo-npc').innerHTML = kpi('Vendido ao NPC hoje', `<span class="pos">${fmt(vendidoNpc(hoje))}</span>`, 'ouro') +
    kpi('Vendido ao NPC no mês', `<span class="pos">${fmt(vendidoNpc(mes))}</span>`) +
    kpi('Vendas no mês', String((S.vendasNpc || []).filter((v) => diaDe(v.criado_em) >= mes).length)) +
    kpi('Itens no catálogo', `${fmt(S.itens.length)}${S.catalogo && S.catalogo.itens_lidos < S.catalogo.itens_wiki ? `<small class="muted"> · ${Math.round((S.catalogo.itens_lidos / S.catalogo.itens_wiki) * 100)}% da TibiaWiki lido</small>` : ''}`);
}

// ---------- Market ----------
function calcCompra(c) {
  const q = c.qtd_comprada ?? c.qtd;                                  // o que de fato foi comprado (ou o planejado)
  const sub = q * c.preco_unit, tx = c.tipo === 'criar' ? taxa(c.qtd * c.preco_unit) : 0, total = sub + tx, npc = melhorPreco(c.item);
  const unit = q ? total / q : 0, vend = c.qtd_vendida || 0;
  return { q, sub, tx, total, unit, npc, vend,
    lucro: npc ? npc.preco * q - total : null,                           // lucro previsto vendendo tudo no NPC
    realizado: npc && vend ? Math.round(vend * (npc.preco - unit)) : 0 }; // lucro do que já foi vendido
}
function previewMarket() {
  const f = $('#form-market'), c = { item: f.item.value, qtd: inteiro(f.qtd.value), preco_unit: gold(f.preco.value), tipo: f.tipo.value }, el = $('#preview-market');
  if (!c.item || !c.qtd || c.preco_unit == null) return el.classList.remove('on');
  const r = calcCompra(c); el.classList.add('on');
  el.innerHTML = `Subtotal <b>${fmt(r.sub)}</b> · Taxa <b>${fmt(r.tx)}</b> · Total pago <b>${fmt(r.total)}</b> · Custo por unidade <b>${fmt(r.unit)}</b><br>` +
    (r.npc ? `${esc(r.npc.npc)} paga <b>${fmt(r.npc.preco)}</b> cada → lucro de <b class="${cls(r.lucro)}">${fmt(r.lucro)} gp</b>` : 'Nenhum NPC da lista compra esse item.');
}
['input', 'change'].forEach((ev) => $('#form-market').addEventListener(ev, previewMarket));
$('#form-market').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  const row = { item: f.item.value.trim(), qtd: inteiro(f.qtd.value), preco_unit: gold(f.preco.value), tipo: f.tipo.value };
  if (!row.qtd) return toast('Confira a quantidade.');
  if (row.preco_unit == null) return toast('Confira o preço.');
  const r = calcCompra(row);
  if (!await confirmar('Lançar esta compra?', `${fmt(row.qtd)} ${row.item} por ${fmt(row.preco_unit)} gp cada.\nSai do seu banco agora: ${fmt(r.total)} gp${r.tx ? ` (com ${fmt(r.tx)} gp de taxa)` : ''}.\nSe a oferta não for aceita, apague a compra e o ouro volta (a taxa não).`, { ok: 'Lançar compra' })) return;
  const { data, error } = await sb.from('compras_market').insert(row).select().single();
  if (error) return erro(error);
  S.compras.unshift(data); f.reset(); previewMarket(); renderMarket(); renderPainel(); syncBanco(); toast(`Compra salva! −${fmt(r.total)} gp no banco`);
};
const kpi = (rot, val, c = '') => `<div class="kpi ${c}"><div class="rot">${rot}</div><div class="val">${val}</div></div>`;
// cada compra: mostra o que foi salvo (com Editar) ou os campos Comprei/Vendi com o ✓ verde
const editandoCompra = new Set();
const ICONE_OK = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function linhaCompra(c) {
  const r = calcCompra(c), ed = editandoCompra.has(c.id);
  const ini = `<tr data-id="${c.id}"${ed ? ' class="npc-editando"' : ''}><td><span class="item-nome">${imgDoItem(c.item)}${esc(c.item)}</span></td><td class="num">${fmt(c.qtd)}</td>`;
  const meio = `<td class="num">${fmt(c.preco_unit)}</td><td class="muted">${c.tipo === 'criar' ? 'Criei' : 'Aceitei'}</td><td class="num">${fmt(r.tx)}</td><td class="num">${fmt(r.total)}</td><td class="num">${r.npc ? fmt(r.npc.preco) : '—'}</td>`;
  const apagar = `<button class="del" data-id="${c.id}" title="Apagar" aria-label="Apagar compra de ${esc(c.item)}">✕</button>`;
  if (ed) return `<tr data-id="${c.id}" class="npc-editando"><td><span class="item-nome">${imgDoItem(c.item)}${esc(c.item)}</span></td>` +
    `<td class="num"><input class="qtd" data-campo="planejado" data-num inputmode="numeric" value="${fmt(c.qtd)}" title="Quantidade da oferta" aria-label="Quantidade planejada"></td>` +
    `<td class="num"><input class="qtd" data-campo="comprada" data-num inputmode="numeric" placeholder="${fmt(c.qtd)}" value="${c.qtd_comprada != null ? fmt(c.qtd_comprada) : ''}" aria-label="Quantidade comprada"></td>` +
    `<td class="num"><input class="qtd" data-campo="preco" data-gold data-sem-dica value="${fmt(c.preco_unit)}" title="Preço por unidade" aria-label="Preço unitário"></td>` +
    meio.slice(meio.indexOf('</td>') + 5) +
    `<td class="num"><input class="qtd" data-campo="vendida" data-num inputmode="numeric" placeholder="0" value="${c.qtd_vendida ? fmt(c.qtd_vendida) : ''}"></td>` +
    `<td class="num muted">—</td><td class="num muted">—</td><td class="acao-npc"><button class="btn-ok" type="button" data-compra-acao="salvar" title="Confirmar e salvar" aria-label="Confirmar compra de ${esc(c.item)}">${ICONE_OK}</button> ${apagar}</td></tr>`;
  const comprou = c.qtd_comprada != null, vendeuTudo = comprou && (c.qtd_vendida || 0) >= c.qtd_comprada && c.qtd_comprada > 0;
  const confirmar = !comprou
    ? `<button class="btn-ok btn-ok-txt" type="button" data-compra-acao="confirmar-compra" title="A oferta foi aceita: recebi os itens pelo preço que coloquei">${ICONE_OK}<span>Comprei</span></button>`
    : !vendeuTudo && r.npc ? `<button class="btn-ok btn-ok-txt" type="button" data-compra-acao="confirmar-venda" title="Vendi no NPC (pergunta quantos)">${ICONE_OK}<span>Vendi</span></button>` : '';
  return ini +
    `<td class="num">${comprou ? `<button type="button" class="tag-ok tag-btn" data-compra-acao="corrigir-comprada" title="Corrigir quantos vieram">✓ ${fmt(c.qtd_comprada)}${c.qtd_comprada < c.qtd ? `<small> de ${fmt(c.qtd)}</small>` : ''} ✎</button>` : '<span class="tag-espera" title="Oferta no Market ainda não confirmada">⏳ aguardando</span>'}</td>` + meio +
    `<td class="num">${c.qtd_vendida ? `<span class="${vendeuTudo ? 'tag-ok' : ''}">${vendeuTudo ? '✓ ' : ''}${fmt(c.qtd_vendida)}</span>` : '<span class="muted">0</span>'}</td>` +
    `<td class="num ${cls(r.lucro)}"><b>${r.lucro == null ? '—' : fmt(r.lucro)}</b></td><td class="num ${cls(r.realizado)}">${r.vend ? `<b>${fmt(r.realizado)}</b>` : '<span class="muted">—</span>'}</td>` +
    `<td class="acao-npc">${confirmar} <button class="btn-editar" type="button" data-compra-acao="editar" title="Editar quantidade, preço, Comprei e Vendi" aria-label="Editar compra de ${esc(c.item)}">✎</button> ${apagar}</td></tr>`;
}
function renderMarketResumo() {
  let tot = 0, tx = 0, lu = 0, re = 0; for (const c of S.compras) { const r = calcCompra(c); tot += r.total; tx += r.tx; lu += r.lucro || 0; re += r.realizado; }
  $('#resumo-market').innerHTML = kpi('Compras', S.compras.length) + kpi('Total pago', fmt(tot)) + kpi('Taxas do Market', fmt(tx)) +
    kpi('Lucro previsto no NPC', `<span class="${cls(lu)}">${fmt(lu)}</span>`) + kpi('Lucro já realizado', `<span class="${cls(re)}">${fmt(re)}</span>`, 'ouro');
  $('#total-market').innerHTML = S.compras.length ? `Total pago: <b>${fmt(tot)}</b> · Lucro previsto: <b class="${cls(lu)}">${fmt(lu)}</b>` : '';
}
function renderMarket() {
  const t = $('#tabela-market');
  renderMarketResumo();
  if (!S.compras.length) return (t.innerHTML = '<tr><td class="bloqueio">Nenhuma compra planejada.</td></tr>');
  t.innerHTML = `<tr><th>Item</th><th class="num">Planejado</th><th class="num" title="Quantos você conseguiu comprar">Comprei</th><th class="num">Preço unit.</th><th title="Criei a oferta ou aceitei uma oferta">Oferta</th><th class="num">Taxa</th><th class="num">Total pago</th><th class="num">Preço NPC</th><th class="num" title="Quantos já vendeu no NPC">Vendi</th><th class="num">Lucro previsto</th><th class="num">Lucro realizado</th><th></th></tr>` +
    paginar('tabela-market', S.compras, 15, renderMarket).map(linhaCompra).join('');
}
function trocarLinhaCompra(id) {
  const tr = $(`#tabela-market tr[data-id="${id}"]`), c = S.compras.find((x) => x.id === id); if (tr && c) tr.outerHTML = linhaCompra(c);
}
$('#tabela-market').addEventListener('click', async (e) => {
  const del = e.target.closest('.del');
  if (del) {
    const c = S.compras.find((x) => x.id == del.dataset.id), espera = c && c.no_banco && c.qtd_comprada == null;
    if (!await confirmar('Apagar esta compra?', espera ? `A oferta ainda estava aguardando: ${fmt(c.qtd * c.preco_unit)} gp voltam para o seu banco (a taxa do Market não volta).` : 'Ela sai das compras planejadas e do painel. O banco não muda.', { tipo: 'perigo', ok: 'Apagar' })) return;
    const { error } = await sb.from('compras_market').delete().eq('id', del.dataset.id);
    if (error) return erro(error);
    S.compras = S.compras.filter((x) => x.id != del.dataset.id); editandoCompra.delete(+del.dataset.id); renderMarket(); renderPainel(); syncBanco(); return;
  }
  const b = e.target.closest('[data-compra-acao]'); if (!b) return;
  const id = +b.closest('tr').dataset.id;
  if (b.dataset.compraAcao === 'editar') { editandoCompra.add(id); trocarLinhaCompra(id); $(`#tabela-market tr[data-id="${id}"] input`)?.focus(); }
  else if (b.dataset.compraAcao === 'corrigir-comprada') corrigirComprada(id);
  else if (b.dataset.compraAcao === 'confirmar-compra' || b.dataset.compraAcao === 'confirmar-venda') confirmarCompraVenda(id, b.dataset.compraAcao === 'confirmar-venda');
  else salvarCompra(id, b);
});
$('#tabela-market').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches('input[data-campo]')) return;
  e.preventDefault(); salvarCompra(+e.target.closest('tr').dataset.id);
});
// "Comprei": pergunta quantos vieram (a oferta pode ter sido aceita só em parte, ex.: 130 de 150).
// "Vendi": pergunta quantos vendeu no NPC (soma ao que já tinha vendido)
async function confirmarCompraVenda(id, venda) {
  const c = S.compras.find((x) => x.id === id); if (!c) return;
  const so = (v) => parseInt(String(v).replace(/\D/g, ''), 10) || 0;
  let upd;
  if (venda) {
    const r = calcCompra(c), falta = (c.qtd_comprada || 0) - (c.qtd_vendida || 0); if (falta < 1 || !r.npc) return;
    const q = await dialogo({ titulo: `Vendi no NPC · ${c.item}`, texto: `Quantos vendeu para ${r.npc.npc} (${fmt(r.npc.preco)} gp cada)? Faltam vender ${fmt(falta)}.`, ok: '✓ Vendi',
      campo: { valor: String(falta), placeholder: 'ex: 100' }, validar: (v) => (so(v) >= 1 && so(v) <= falta ? '' : `Digite de 1 a ${fmt(falta)}.`) });
    if (q == null) return; upd = { qtd_vendida: (c.qtd_vendida || 0) + so(q) };
  } else {
    const q = await dialogo({ titulo: `Comprei · ${c.item}`, texto: `Quantos você recebeu por ${fmt(c.preco_unit)} gp cada? A oferta era de ${fmt(c.qtd)}. Se veio só uma parte (ex.: 130 de 150), digite o que veio.`, ok: '✓ Comprei',
      campo: { valor: String(c.qtd), placeholder: 'ex: 130' }, validar: (v) => (so(v) >= 1 && so(v) <= c.qtd ? '' : `Digite de 1 a ${fmt(c.qtd)}.`) });
    if (q == null) return; upd = { qtd_comprada: so(q) };
  }
  const { data, error } = await sb.from('compras_market').update(upd).eq('id', id).select().single();
  if (error) return erro(error);
  Object.assign(c, data); trocarLinhaCompra(id); renderMarketResumo(); renderPainel(); syncBanco();
  const rr = calcCompra(c);
  toast(venda ? `Venda registrada! Lucro realizado: ${fmt(rr.realizado)} gp · saiu do inventário` : `Compra confirmada: ${fmt(c.qtd_comprada)} ${c.item}${c.qtd_comprada < c.qtd ? ` de ${fmt(c.qtd)}` : ''} · entrou no inventário`);
  window.dispatchEvent(new Event('inventario-mudou'));
}
// tocar no "✓ 130" corrige quantos vieram
async function corrigirComprada(id) {
  const c = S.compras.find((x) => x.id === id); if (!c) return;
  const so = (v) => parseInt(String(v).replace(/\D/g, ''), 10) || 0, min = c.qtd_vendida || 0;
  const q = await dialogo({ titulo: `Corrigir quantos vieram · ${c.item}`, texto: `A oferta era de ${fmt(c.qtd)}.${min ? ` Você já vendeu ${fmt(min)}.` : ''}`, ok: 'Salvar',
    campo: { valor: String(c.qtd_comprada ?? c.qtd), placeholder: 'ex: 130' }, validar: (v) => (so(v) >= Math.max(1, min) && so(v) <= c.qtd ? '' : `Digite de ${fmt(Math.max(1, min))} a ${fmt(c.qtd)}.`) });
  if (q == null) return;
  const { data, error } = await sb.from('compras_market').update({ qtd_comprada: so(q) }).eq('id', id).select().single();
  if (error) return erro(error);
  Object.assign(c, data); trocarLinhaCompra(id); renderMarketResumo(); renderPainel(); syncBanco(); toast(`Salvo: ${fmt(c.qtd_comprada)} de ${fmt(c.qtd)} ${c.item}`);
  window.dispatchEvent(new Event('inventario-mudou'));
}
async function salvarCompra(id, btn) {
  const tr = $(`#tabela-market tr[data-id="${id}"]`), c = S.compras.find((x) => x.id === id); if (!tr || !c) return;
  const comprada = inteiro($('[data-campo=comprada]', tr).value), vendida = inteiro($('[data-campo=vendida]', tr).value);
  const qtd = inteiro($('[data-campo=planejado]', tr)?.value) ?? c.qtd, preco = $('[data-campo=preco]', tr) ? gold($('[data-campo=preco]', tr).value) : c.preco_unit;
  if (!qtd || qtd < 1) return toast('Confira a quantidade planejada.');
  if (preco == null || preco < 1) return toast('Confira o preço unitário.');
  if (comprada != null && comprada > qtd) return toast(`Você não pode ter comprado mais do que a oferta (${fmt(qtd)}). Aumente o Planejado se a oferta era maior.`);
  if (vendida && vendida > (comprada ?? qtd)) return toast('Você não pode ter vendido mais do que comprou.');
  if (btn) btn.disabled = true;
  const { data, error } = await sb.from('compras_market').update({ qtd, preco_unit: preco, qtd_comprada: comprada, qtd_vendida: vendida }).eq('id', id).select().single();
  if (error) { if (btn) btn.disabled = false; return erro(error); }
  Object.assign(c, data); editandoCompra.delete(id); trocarLinhaCompra(id); renderMarketResumo(); renderPainel(); syncBanco();
  const r = calcCompra(c);
  toast(vendida ? `Salvo! Lucro realizado: ${fmt(r.realizado)} gp` : `Salvo! Lucro previsto: ${fmt(r.lucro)} gp`);
}

// ---------- Gastos (premium) ----------
function renderGastos() {
  const f = $('#form-gasto'), t = $('#tabela-gastos');
  f.classList.toggle('hidden', !premium());
  if (!premium()) { $('#total-gastos').textContent = ''; $('#resumo-gastos').innerHTML = ''; return (t.innerHTML = `<tr><td>${bloqueado('Controle de imbuements, blessings, casa e outros gastos. Para apoiadores do TibiaHub.')}</td></tr>`); }
  $('#total-gastos').innerHTML = `Total: <b class="neg">${fmt(S.gastos.reduce((a, g) => a + g.valor, 0))}</b>`;
  { const mes = hojeISO().slice(0, 8) + '01', porCat = new Map(); for (const g of S.gastos) porCat.set(g.categoria, (porCat.get(g.categoria) || 0) + g.valor);
    const top = [...porCat].sort((x, y) => y[1] - x[1])[0];
    $('#resumo-gastos').innerHTML = kpi('Gasto total', `<span class="neg">${fmt(S.gastos.reduce((t, g) => t + g.valor, 0))}</span>`) + kpi('Gasto este mês', `<span class="neg">${fmt(S.gastos.filter((g) => g.data >= mes).reduce((t, g) => t + g.valor, 0))}</span>`) + kpi('Lançamentos', S.gastos.length) + kpi('Maior categoria', top ? `${esc(top[0])}<small class="muted"> ${fmtC(top[1])}</small>` : '—', 'ouro'); }
  if (!S.gastos.length) return (t.innerHTML = '<tr><td class="bloqueio">Nenhum gasto lançado.</td></tr>');
  t.innerHTML = `<tr><th>Data</th><th>Categoria</th><th>Descrição</th><th class="num">Valor</th><th></th></tr>` +
    paginar('tabela-gastos', S.gastos, 15, renderGastos).map((g) => `<tr><td>${fmtData(g.data)}</td><td>${esc(g.categoria)}</td><td class="muted">${esc(g.descricao)}</td><td class="num neg">${fmt(g.valor)}</td><td><button class="del" data-id="${g.id}">✕</button></td></tr>`).join('');
  $$('.del', t).forEach((b) => b.onclick = async () => {
    const g = S.gastos.find((x) => x.id == b.dataset.id);
    if (!await confirmar('Apagar este gasto?', g?.no_banco ? `${fmt(g.valor)} gp voltam para o seu banco.` : 'Ele sai da lista. O banco não muda.', { tipo: 'perigo', ok: 'Apagar' })) return;
    const { error } = await sb.from('gastos_extras').delete().eq('id', b.dataset.id);
    if (error) return erro(error); S.gastos = S.gastos.filter((x) => x.id != b.dataset.id); renderGastos(); renderPainel(); syncBanco();
  });
}
$('#form-gasto').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  const row = { data: f.data.value, categoria: f.categoria.value, descricao: f.descricao.value.trim() || null, valor: gold(f.valor.value) };
  if (row.valor == null) return toast('Confira o valor.');
  const { data, error } = await sb.from('gastos_extras').insert(row).select().single();
  if (error) return erro(error);
  S.gastos.unshift(data); f.reset(); f.data.value = hojeISO(); renderGastos(); renderPainel(); syncBanco(); toast(`Gasto lançado: −${fmt(row.valor)} gp no banco`);
};

// ---------- Histórico de preços (premium) ----------
function renderHistorico() {
  const f = $('#form-historico'), t = $('#tabela-historico');
  f.classList.toggle('hidden', !premium());
  if (!premium()) $('#resumo-historico').innerHTML = '';
  if (!premium()) return (t.innerHTML = `<tr><td>${bloqueado('Anote preços do Market e veja o lucro de revender no NPC. Para apoiadores do TibiaHub.')}</td></tr>`);
  { let comLucro = 0, melhor = null; for (const h of S.historico) { const n = melhorPreco(h.item); if (n && n.preco > h.preco) { comLucro++; if (!melhor || n.preco - h.preco > melhor.l) melhor = { item: h.item, l: n.preco - h.preco }; } }
    $('#resumo-historico').innerHTML = kpi('Preços anotados', S.historico.length) + kpi('Itens diferentes', new Set(S.historico.map((h) => h.item.toLowerCase())).size) + kpi('Com lucro no NPC', comLucro) + kpi('Melhor oportunidade', melhor ? `${esc(melhor.item)}<small class="pos"> +${fmtC(melhor.l)}/un</small>` : '—', 'ouro'); }
  { const min = lucroMinRevenda(), ops = oportunidadesRevenda(), cx = $('#alerta-revenda');
    if (cx) cx.innerHTML = `<label>🔔 Me avise quando o lucro de revenda passar de <input data-gold data-sem-dica id="alerta-lucro" placeholder="ex: 2k" value="${min ? fmt(min) : ''}"> por unidade</label>` +
      (min ? `<span class="${ops.length ? 'pos' : 'muted'}">${ops.length ? `${ops.length} item${ops.length > 1 ? 's' : ''} acima disso: ${ops.slice(0, 5).map((o) => `${esc(o.item)} (+${fmtC(o.l)})`).join(', ')}` : 'nenhum item acima disso agora'}</span>` : '<span class="muted">o aviso aparece quando você entra no site</span>'); }
  if (!S.historico.length) return (t.innerHTML = '<tr><td class="bloqueio">Nenhum preço anotado.</td></tr>');
  t.innerHTML = `<tr><th>Data</th><th>Item</th><th class="num">Preço Market</th><th class="num">Preço NPC</th><th class="num">Lucro/unid.</th><th></th></tr>` +
    paginar('tabela-historico', S.historico, 15, renderHistorico).map((h) => { const n = melhorPreco(h.item), l = n ? n.preco - h.preco : null;
      const alerta = lucroMinRevenda() && l != null && l >= lucroMinRevenda();
      return `<tr${alerta ? ' class="linha-alerta"' : ''}><td>${fmtData(h.data)}</td><td><span class="item-nome">${imgDoItem(h.item)}${esc(h.item)}${alerta ? ' 🔔' : ''}</span></td><td class="num">${fmt(h.preco)}</td><td class="num">${n ? fmt(n.preco) : '—'}</td><td class="num ${cls(l)}">${l == null ? '—' : fmt(l)}</td><td><button class="del" data-id="${h.id}">✕</button></td></tr>`; }).join('');
  $$('.del', t).forEach((b) => b.onclick = async () => {
    if (!await confirmar('Apagar este preço anotado?', '', { tipo: 'perigo', ok: 'Apagar' })) return;
    const { error } = await sb.from('historico_precos').delete().eq('id', b.dataset.id);
    if (error) return erro(error); S.historico = S.historico.filter((x) => x.id != b.dataset.id); renderHistorico();
  });
}
function previewHistorico() {
  const f = $('#form-historico'), el = $('#preview-historico'), npc = f.item.value.trim() ? melhorPreco(f.item.value) : null, p = gold(f.preco.value);
  if (!f.item.value.trim()) return el.classList.remove('on');
  el.classList.add('on');
  el.innerHTML = npc ? `${imgDoItem(npc.item, 'grande')}<b>${esc(npc.npc)}</b> paga <b>${fmt(npc.preco)} gp</b> por ${esc(npc.item)}` +
    (p != null ? ` · comprando a ${fmt(p)} no Market: <b class="${cls(npc.preco - p)}">${npc.preco - p > 0 ? '+' : ''}${fmt(npc.preco - p)} gp por unidade</b>` : '')
    : 'Nenhum NPC da lista compra esse item.';
}
['input', 'change'].forEach((ev) => $('#form-historico').addEventListener(ev, previewHistorico));
$('#form-historico').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  const row = { data: f.data.value, item: f.item.value.trim(), preco: gold(f.preco.value) };
  if (row.preco == null) return toast('Confira o preço.');
  const { data, error } = await sb.from('historico_precos').insert(row).select().single();
  if (error) return erro(error);
  S.historico.unshift(data); f.reset(); f.data.value = hojeISO(); previewHistorico(); renderHistorico();
};

// ---------- Conta ----------
function renderConta() {
  const p = S.perfil;
  const fp = $('#form-perfil'); if (document.activeElement?.form !== fp) { fp.primeiro_nome.value = p.primeiro_nome || ''; fp.personagem.value = p.personagem || ''; }
  $('#info-conta').innerHTML = `<p><b>${esc(p.primeiro_nome || p.nome || '')}</b> · ${esc(S.user.email)}</p><p>Plano atual: <span class="selo">${premium() ? 'Apoiador' : 'Free'}</span>${p.admin ? ' <span class="selo selo-adm">Master</span>' : ''}${p.premium_ate ? ` <span class="muted">até ${new Date(p.premium_ate).toLocaleDateString('pt-BR')}</span>` : ''}</p>`;
  $('#btn-assinar').classList.toggle('hidden', premium() && !emTeste());
  $('#menu [data-pag=admin]').classList.toggle('hidden', !p.admin);
  renderPlanos();
}
// teste VIP de 15 dias das contas novas
function emTeste() { const p = S.perfil; return !!(p?.vip_teste_ate && p.premium_ate && p.vip_teste_ate === p.premium_ate && new Date(p.premium_ate) > new Date()); }
function diasVip() { const p = S.perfil; return p?.premium_ate ? Math.max(0, Math.ceil((new Date(p.premium_ate) - Date.now()) / 864e5)) : null; }
const PLANO_LINHAS = [
  ['Notícias traduzidas, calendário de eventos, calculadoras, Rashid, Yasir e Hoje no Tibia', '✔', '✔'],
  ['Mapa de monstros completo: respawns, monstros e NPCs no mapa, camadas, ficha com fraquezas, onde caçar por level e vocação', '✔', '✔'],
  ['Boss Tracker completo: histórico de 30 dias e bosses com mais chance hoje', '✔', '✔'],
  ['Vender NPC, Market e metas', '✔', '✔'],
  ['Hunts', `até ${LIMITE_GRATIS}`, 'ilimitadas + ranking de hunts'],
  ['Desempenho', 'semana atual', 'mês, 8 semanas, 6 meses e comparação com o período anterior'],
  ['XP farmada', 'últimos 7 dias', 'histórico completo, calendário e previsão de level'],
  ['Histórico de preços do Market e alerta de revenda', '—', '✔'],
  ['Gastos fora da hunt (imbuements, blessings, casa)', '—', '✔'],
  ['Suas hunts, favoritos e anotações no mapa', '—', '✔'],
  ['Calculadoras e favoritos salvos na conta (qualquer aparelho)', 'só neste navegador', '✔'],
  ['Exportar planilha (CSV) das hunts e do extrato', '—', '✔'],
];
function renderPlanos() {
  const el = $('#planos-vip'); if (!el) return;
  const vip = premium(), teste = emTeste(), d = diasVip();
  const aviso = teste ? `<div class="vip-aviso ${d <= 3 ? 'urgente' : ''}">🎁 Você está no <b>teste grátis de apoiador</b>: ${d === 0 ? 'termina hoje' : `faltam <b>${d} dia${d > 1 ? 's' : ''}</b>`}. Depois disso a conta volta para o Free sozinha, sem cobrança, e todos os seus dados continuam guardados.</div>`
    : !vip && S.perfil?.vip_teste_ate ? '<div class="vip-aviso">Seu teste de apoiador terminou. Seus dados continuam guardados: virando apoiador, tudo volta a aparecer.</div>' : '';
  el.innerHTML = aviso + `<div class="tabela-wrap"><table class="planos-tab"><tr><th></th><th>Free</th><th class="vip-col">Apoiador ⭐</th></tr>` +
    PLANO_LINHAS.map(([r, f, v]) => `<tr><td>${r}</td><td>${f === '✔' ? '<span class="pos">✔</span>' : f === '—' ? '<span class="muted">—</span>' : `<small>${f}</small>`}</td><td class="vip-col">${v === '✔' ? '<span class="pos">✔</span>' : `<small>${v}</small>`}</td></tr>`).join('') +
    `</table></div><p class="dica">O apoio ajuda a pagar os custos do site (servidor, banco de dados e tradução). Pagamento por Pix chegando em breve; enquanto isso, o acesso de apoiador é liberado com códigos.</p>`;
}
$('#form-codigo').onsubmit = async (e) => {
  e.preventDefault(); const inp = e.target.codigo, cod = inp.value.trim(); if (!cod) return;
  const { data, error } = await sb.rpc('resgatar_codigo', { p_codigo: cod });
  if (error) return toast(error.message);
  inp.value = '';
  const r = await sb.from('profiles').select('*').eq('id', S.user.id).single(); if (!r.error) S.perfil = r.data;
  await carregarPremium(); renderTudo();
  toast(`Código ativado! Apoiador por ${data.meses} meses${data.premium_ate ? ', até ' + new Date(data.premium_ate).toLocaleDateString('pt-BR') : ''}.`);
};
$('#form-perfil').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  const upd = { primeiro_nome: f.primeiro_nome.value.trim() || null, personagem: f.personagem.value.trim() || null };
  if (upd.personagem !== S.perfil.personagem) Object.assign(upd, { level: null, vocacao: null, mundo: null });
  const { data, error } = await sb.from('profiles').update(upd).eq('id', S.user.id).select().single();
  if (error) return erro(error);
  S.perfil = data; renderPersonagem(); renderConta(); toast('Salvo! Buscando no Tibia.com...');
  atualizarPersonagem(true);
};
// LGPD: portabilidade
$('#btn-exportar').onclick = async () => {
  try {
    const tabs = ['profiles', 'hunts', 'loot_guardado', 'compras_market', 'gastos_extras', 'historico_precos', 'metas_sets', 'metas_itens', 'banco_movimentos', 'compras_tc', 'dados_conta', 'mapa_notas', 'yasir_avisos'];
    const res = await Promise.all([...tabs.map((t) => (t === 'yasir_avisos' ? sb.from(t).select('*').eq('user_id', S.user.id) : sb.from(t).select('*'))), sb.rpc('exportar_meu_xp')]);
    const out = { exportado_em: new Date().toISOString(), email: S.user.email };
    tabs.forEach((t, i) => (out[t] = res[i].data || []));
    out.xp_snapshots = res[tabs.length].data || [];   // XP completo, mesmo no plano grátis
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `tibiahub-meus-dados-${hojeISO()}.json` });
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  } catch (e) { erro(e); }
};
// LGPD: exclusão
$('#btn-excluir').onclick = async () => {
  const r = await dialogo({ tipo: 'perigo', titulo: 'Excluir sua conta?', texto: 'Isso apaga sua conta e TODOS os seus dados, sem volta.\nPara confirmar, digite EXCLUIR.', ok: 'Excluir tudo',
    campo: { placeholder: 'EXCLUIR' }, validar: (v) => (v.trim().toUpperCase() !== 'EXCLUIR' ? 'Digite EXCLUIR para confirmar.' : '') });
  if (!r) return;
  const { error } = await sb.rpc('excluir_minha_conta');
  if (error) return erro(error);
  await sb.auth.signOut(); toast('Sua conta foi excluída.');
};

// sem handlers inline (permite uma Content-Security-Policy rígida)
document.addEventListener('click', (e) => { const b = e.target.closest('[data-ir]'); if (b) $(`#menu [data-pag="${b.dataset.ir}"]`)?.click(); });

// modais Quem somos / Privacidade
function abrirModal(qual) {
  $$('#modal article').forEach((a) => a.classList.toggle('hidden', a.id !== 'modal-' + qual));
  $('#modal').classList.remove('hidden'); $('#modal .modal-caixa').scrollTop = 0;
}
document.addEventListener('click', (e) => {
  const l = e.target.closest('[data-modal]'); if (l) { e.preventDefault(); abrirModal(l.dataset.modal); }
});
$('#modal-fechar').onclick = () => $('#modal').classList.add('hidden');
$('#modal').onclick = (e) => { if (e.target.id === 'modal') $('#modal').classList.add('hidden'); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#modal').classList.add('hidden'); });

$('#btn-assinar').onclick = () => toast('O pagamento por Pix chega em breve!');

// mostra a tela de login se não houver sessão
sb.auth.getSession().then(({ data }) => { if (!data.session) $('#tela-auth').classList.remove('hidden'); });

// abas do painel: Resumo e XP farmada (a escolha fica neste aparelho)
(() => {
  const abrir = (qual) => {
    qual = ['xp', 'profit'].includes(qual) ? qual : 'resumo';
    $$('[data-pn-aba]').forEach((b) => { const on = b.dataset.pnAba === qual; b.classList.toggle('ativo', on); b.setAttribute('aria-selected', String(on)); });
    for (const id of ['resumo', 'profit', 'xp']) $('#pn-' + id).hidden = qual !== id;
    try { localStorage.setItem('tc_pn_aba', qual); } catch { /* ok */ }
    window.dispatchEvent(new Event('resize'));   // os gráficos se redesenham com a largura certa da aba
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-pn-aba]'); if (b) abrir(b.dataset.pnAba); });
  let ini = 'resumo'; try { ini = localStorage.getItem('tc_pn_aba') || 'resumo'; } catch { /* ok */ }
  abrir(ini);
})();


// ===== Relatório detalhado ao clicar nos cartões do Profit (Hoje, Esta semana, Este mês, Seu ritmo) =====
(() => {
  const diaLoc = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const horaLoc = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  const dur = (m) => (m ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : '—');
  const diaSem = (k) => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(k + 'T12:00').getDay()];
  let el = null;
  function fechar() { if (!el) return; el.remove(); el = null; document.removeEventListener('keydown', tecla, true); }
  function tecla(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); } }
  function abrir(titulo, corpo) {
    fechar();
    el = document.createElement('div'); el.className = 'dlg relat'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="dlg-caixa relat-caixa"><div class="relat-topo"><h3>${titulo}</h3><button type="button" class="mm-modal-x" data-relat-fechar aria-label="Fechar">✕</button></div><div class="relat-corpo">${corpo}</div></div>`;
    document.body.appendChild(el);
    el.addEventListener('mousedown', (e) => { if (e.target === el) fechar(); });
    el.addEventListener('click', (e) => { if (e.target.closest('[data-relat-fechar]')) fechar(); });
    document.addEventListener('keydown', tecla, true);
    el.querySelector('[data-relat-fechar]').focus();
  }
  const chip = (rot, v, c = '') => `<div class="relat-chip"><small>${rot}</small><b class="${c}">${v}</b></div>`;
  const tabela = (cab, linhas, vazio) => (linhas.length ? `<div class="relat-tab"><table><thead><tr>${cab.map((c) => `<th${/^[#$]/.test(c) ? ' class="num"' : ''}>${c.replace(/^[#$]/, '')}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table></div>` : `<p class="muted">${vazio}</p>`);

  function periodo(de, ate, titulo) {
    const hs = S.hunts.filter((h) => h.data >= de && h.data <= ate).sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.id - a.id));
    const vs = (S.vendasNpc || []).filter((v) => { const k = diaLoc(v.criado_em); return k >= de && k <= ate; });
    const gs = S.gastos.filter((g) => g.data >= de && g.data <= ate);
    const cs = S.compras.filter((c) => { const k = diaTrade(c); return k >= de && k <= ate; }).map((c) => ({ c, r: calcCompra(c) })).filter((x) => x.r.realizado);
    const soma = (arr, f) => arr.reduce((t, x) => t + (f(x) || 0), 0);
    const lucro = soma(hs, (h) => h.profit), loot = soma(hs, (h) => h.loot), sup = soma(hs, (h) => h.gasto), min = soma(hs, (h) => h.duracao_min);
    const npc = soma(vs, (v) => v.valor), gas = soma(gs, (g) => g.valor), mkt = soma(cs, (x) => x.r.realizado);
    const md = S.perfil?.meta_diaria || 0, dias = new Set(hs.map((h) => h.data)).size;
    // saldo da meta que vem de antes do período, dentro do mesmo mês (igual às Metas)
    const iniM = de.slice(0, 8) + '01', hAnt = md && de > iniM ? S.hunts.filter((h) => h.data >= iniM && h.data < de) : [];
    const ant = hAnt.length ? soma(hAnt, (h) => h.profit) - md * new Set(hAnt.map((h) => h.data)).size : 0, saldo = lucro - md * dias + ant;
    let html = `<p class="muted relat-sub">${de === ate ? `${diaSem(de)} ${fmtData(de)}` : `${fmtData(de)} a ${fmtData(ate)}`}</p><div class="relat-chips">` +
      chip('Lucro das hunts', fmt(lucro), cls(lucro)) + chip('Loot', fmt(loot)) + chip('Supplies', sup ? '−' + fmt(sup) : '0', sup ? 'neg' : '') +
      chip('Vendido ao NPC', fmt(npc), npc ? 'pos' : '') + (mkt ? chip('Market → NPC', fmt(mkt), cls(mkt)) : '') + (gas ? chip('Gastos extras', '−' + fmt(gas), 'neg') : '') +
      chip('Hunts', `${fmt(hs.length)} <small>· ${dur(min)}</small>`) + chip('Lucro por hora', min ? fmtC(Math.round(lucro / (min / 60))) : '—') +
      (md && (dias || Math.abs(ant) > 999) ? chip(`Meta (${fmtC(md)} × ${dias} dia${dias === 1 ? '' : 's'})${Math.abs(ant) > 999 ? ` ${ant > 0 ? '+' : '−'}${fmtC(Math.abs(ant))} de antes` : ''}`, (saldo >= 0 ? 'sobra ' : 'falta ') + fmtC(Math.abs(saldo)), saldo >= 0 ? 'pos' : 'neg') : '') + '</div>';
    if (de !== ate) {
      const ks = []; for (let k = ate; k >= de; k = (() => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); })()) ks.push(k);
      const ls = ks.map((k) => { const h = hs.filter((x) => x.data === k), v = vs.filter((x) => diaLoc(x.criado_em) === k); if (!h.length && !v.length) return ''; const l = soma(h, (x) => x.profit);
        return `<tr><td>${diaSem(k)} ${fmtData(k).slice(0, 5)}</td><td class="num">${h.length || '—'}</td><td class="num ${cls(l)}">${h.length ? fmt(l) : '—'}</td><td class="num">${md && h.length ? `<span class="${l >= md ? 'pos' : 'neg'}">${l >= md ? '+' : '−'}${fmtC(Math.abs(l - md))}</span>` : '—'}</td><td class="num">${v.length ? `<span class="pos">${fmt(soma(v, (x) => x.valor))}</span>` : '—'}</td></tr>`; }).filter(Boolean);
      html += `<h4>Dia a dia</h4>` + tabela(['Dia', '#Hunts', '$Lucro', '$Meta do dia', '$Vendido NPC'], ls, 'Nenhum dia com movimento.');
    }
    html += `<h4>Hunts (${fmt(hs.length)})</h4>` + tabela(['Data', 'Local', '#Tempo', '$Loot', '$Supplies', '$Lucro', '$Por hora'], hs.slice(0, 200).map((h) =>
      `<tr><td>${fmtData(h.data).slice(0, 5)}</td><td>${esc(h.local || '—')}</td><td class="num">${dur(h.duracao_min)}</td><td class="num">${fmt(h.loot || 0)}</td><td class="num neg">${h.gasto ? '−' + fmt(h.gasto) : '0'}</td><td class="num ${cls(h.profit)}"><b>${fmt(h.profit)}</b></td><td class="num">${h.duracao_min ? fmtC(Math.round(h.profit / (h.duracao_min / 60))) : '—'}</td></tr>`), 'Nenhuma hunt no período.');
    html += `<h4>Vendas ao NPC (${fmt(vs.length)})</h4>` + tabela(['Quando', 'O que vendeu', '$Valor'], vs.slice(0, 200).map((v) =>
      `<tr><td>${fmtData(diaLoc(v.criado_em)).slice(0, 5)} ${horaLoc(v.criado_em)}</td><td>${esc(v.descricao || '')}</td><td class="num pos">${fmt(v.valor)}</td></tr>`), 'Nenhuma venda ao NPC no período.');
    if (gs.length) html += `<h4>Gastos extras</h4>` + tabela(['Data', 'Descrição', '$Valor'], gs.map((g) => `<tr><td>${fmtData(g.data).slice(0, 5)}</td><td>${esc(g.descricao || g.tipo || '')}</td><td class="num neg">−${fmt(g.valor)}</td></tr>`), '');
    abrir(titulo, html);
  }
  function ritmo() {
    const por = new Map();
    for (const h of S.hunts) { const k = h.local || '—', o = por.get(k) || { n: 0, l: 0, m: 0, lm: 0, mx: null }; o.n++; o.l += h.profit; if (h.duracao_min > 0) { o.m += h.duracao_min; o.lm += h.profit; } if (!o.mx || h.profit > o.mx.profit) o.mx = h; por.set(k, o); }
    const ls = [...por.entries()].sort((a, b) => (b[1].m ? b[1].lm / b[1].m : -1e15) - (a[1].m ? a[1].lm / a[1].m : -1e15));
    const tm = S.hunts.reduce((t, h) => t + (h.duracao_min > 0 ? h.duracao_min : 0), 0), tl = S.hunts.reduce((t, h) => t + (h.duracao_min > 0 ? h.profit : 0), 0), tot = S.hunts.reduce((t, h) => t + h.profit, 0);
    let html = `<div class="relat-chips">${chip('Lucro por hora (média)', tm ? fmtC(Math.round(tl / (tm / 60))) : '—')}${chip('Horas de hunt', dur(tm))}${chip('Hunts registradas', fmt(S.hunts.length))}${chip('Lucro desde o começo', fmt(tot), cls(tot))}</div>`;
    html += `<h4>Por local de hunt</h4>` + tabela(['Local', '#Hunts', '#Horas', '$Lucro total', '$Média por hunt', '$Por hora', '$Melhor hunt'], ls.map(([k, o]) =>
      `<tr><td>${esc(k)}</td><td class="num">${fmt(o.n)}</td><td class="num">${dur(o.m)}</td><td class="num ${cls(o.l)}">${fmt(o.l)}</td><td class="num">${fmtC(Math.round(o.l / o.n))}</td><td class="num"><b>${o.m ? fmtC(Math.round(o.lm / (o.m / 60))) : '—'}</b></td><td class="num">${fmtC(o.mx.profit)} <small class="muted">${fmtData(o.mx.data).slice(0, 5)}</small></td></tr>`), 'Nenhuma hunt registrada.');
    abrir('Seu ritmo por local', html);
  }
  function semanaIni(h) { const d = new Date(h + 'T12:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
  function abrirRelat(t) {
    const h = hojeISO();
    if (t === 'hoje') return periodo(h, h, 'Relatório de hoje');
    if (t === 'semana') return periodo(semanaIni(h), h, 'Relatório da semana');
    if (t === 'mes') return periodo(h.slice(0, 8) + '01', h, 'Relatório do mês');
    if (t === 'ritmo') return ritmo();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-relat]'); if (b && b.closest('#kpis')) abrirRelat(b.dataset.relat); });
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('#kpis [data-relat]')) { e.preventDefault(); abrirRelat(e.target.dataset.relat); } });
})();
