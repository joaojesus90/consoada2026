import { abrir } from './store.js?v=3';

const CATS = [
  ['entradas', 'Entradas'], ['pratos', 'Jantar'], ['bebidas', 'Bebidas'],
  ['doces', 'Sobremesas'], ['outros', 'Outros'],
];
const NOME = Object.fromEntries(CATS);
const $ = (id) => document.getElementById(id);
const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};
const botao = (classe, texto, acao) => {
  const b = el('button', classe, texto);
  b.type = 'button';
  b.onclick = acao;
  return b;
};
const guardado = (k, v) => {
  try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch { return ''; }
};

let loja = null, itens = null, vistos = null, aberto = null, novaCat = 'outros', relogio;
let vista = guardado('ano-vista') === 'loja' ? 'loja' : 'tipo';
let eu = guardado('ano-nome');

const atual = () => itens?.find((x) => x.id === aberto);
const lojas = () => [...new Set((itens || []).map((x) => x.onde).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
const nomes = () => [...new Set((itens || []).map((x) => x.quem).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));

// ---------- lista
function linha(x, novos, mostrarCat) {
  const li = el('li', (novos.includes(x.id) ? 'nova ' : '') + (x.feito ? 'feito' : ''));
  const v = botao('visto', '', () => gravar(loja.mudar(x.id, { feito: !x.feito }), x.feito ? 'Voltou a faltar.' : 'Comprado.'));
  v.setAttribute('aria-pressed', String(!!x.feito));
  v.setAttribute('aria-label', (x.feito ? 'Desmarcar ' : 'Marcar como comprado: ') + x.item);
  const meta = el('span', 'meta');
  meta.append(x.quem ? el('span', '', x.quem) : el('span', 'falta', 'Quem compra?'));
  if (x.onde) meta.append(el('span', 'onde', x.onde));
  if (mostrarCat) meta.append(el('span', 'onde', NOME[x.cat]));
  const b = botao('abrir', null, () => mostrar(x.id));
  b.append(el('span', 'oque', x.item), meta);
  li.append(v, b);
  return li;
}

function grupo(titulo, lista, novos, mostrarCat, cat) {
  const s = el('section'), topo = el('div', 'topo');
  topo.append(el('h2', '', titulo));
  if (cat) {
    const mais = botao('mais', '+ Juntar', () => mostrarNova(cat));
    mais.setAttribute('aria-label', 'Juntar a ' + titulo);
    topo.append(mais);
  }
  s.append(topo);
  if (!lista.length) { s.append(el('p', 'vazia', 'Ainda nada aqui.')); return s; }
  const ul = el('ul');
  for (const x of lista) ul.append(linha(x, novos, mostrarCat));
  s.append(ul);
  return s;
}

function desenhar(novosItens) {
  if (novosItens) itens = novosItens;
  if (!itens) return;
  $('estado').textContent = '';
  $('fundo').hidden = false;
  $('vistas').hidden = false;
  itens.sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id));
  const novos = vistos && novosItens ? itens.filter((x) => !vistos.has(x.id)).map((x) => x.id) : [];
  vistos = new Set(itens.map((x) => x.id));
  const semQuem = itens.filter((x) => !x.quem).length, porComprar = itens.filter((x) => !x.feito).length;
  $('falta').textContent = semQuem
    ? (semQuem === 1 ? 'Falta alguém para comprar 1 coisa. Toca nela.' : `Falta alguém para comprar ${semQuem} coisas. Toca numa delas.`)
    : porComprar ? `Já há quem compre tudo. Faltam comprar ${porComprar}.` : 'Está tudo comprado.';
  $('falta').className = semQuem ? '' : 'feito';
  for (const b of document.querySelectorAll('#vistas button')) b.setAttribute('aria-pressed', String(b.dataset.v === vista));

  if (vista === 'tipo') {
    $('lista').replaceChildren(...CATS.map(([cat, nome]) => grupo(nome, itens.filter((x) => x.cat === cat), novos, false, cat)));
  } else {
    const gs = lojas().map((o) => grupo(o, itens.filter((x) => x.onde === o), novos, true, null));
    const sem = itens.filter((x) => !x.onde);
    if (sem.length) gs.push(grupo('Ainda sem loja', sem, novos, true, null));
    $('lista').replaceChildren(...gs);
  }
  if ($('folha').open) preencher();
}

// ---------- folha de uma compra
function mostrar(id) {
  aberto = id;
  $('f-nome').hidden = true;
  $('f-loja-form').hidden = true;
  $('f-mais').open = false;
  $('f-tirar').dataset.certo = '';
  $('f-tirar').textContent = 'Tirar da lista';
  preencher(true);
  $('folha').showModal();
  $('f-titulo').focus?.();
}

function preencher(tudo) {
  const x = atual();
  if (!x) { $('folha').close(); return; }
  $('f-titulo').textContent = x.item;
  const meu = eu && x.quem === eu;
  $('f-quem-atual').textContent = x.quem ? (meu ? 'Compras tu.' : `Compra: ${x.quem}`) : 'Ainda ninguém.';
  $('f-eu').hidden = meu;
  $('f-eu').textContent = x.quem && !meu ? 'Afinal compro eu' : 'Eu compro isto';
  $('f-eu').className = x.quem && !meu ? 'secundario' : 'principal';
  $('f-largar').hidden = !x.quem;
  $('f-largar').textContent = meu ? 'Afinal não posso' : 'Ninguém compra';

  const chips = lojas().map((o) => {
    const b = botao('chip', o, () => mudar({ onde: o === x.onde ? '' : o }, o === x.onde ? 'Loja tirada.' : 'Loja guardada.'));
    b.setAttribute('aria-pressed', String(o === x.onde));
    return b;
  });
  chips.push(botao('chip outra', lojas().length ? '+ Outra loja' : '+ Escrever a loja', () => {
    $('f-loja-form').hidden = false;
    $('f-loja-input').value = '';
    $('f-loja-input').focus();
  }));
  $('f-lojas').replaceChildren(...chips);

  $('f-feito').setAttribute('aria-pressed', String(!!x.feito));
  $('f-feito').textContent = x.feito ? 'Já está comprado' : 'Marcar como comprado';

  if (tudo) {
    $('f-item').value = x.item;
    for (const r of document.getElementsByName('cat')) r.checked = r.value === x.cat;
  }
}

function mudar(v, texto) {
  const x = atual();
  if (x) gravar(loja.mudar(x.id, v), texto);
}

function ficarComIsto(nome) {
  eu = nome;
  guardado('ano-nome', nome);
  $('f-nome').hidden = true;
  mudar({ quem: nome }, 'Ficou para ti. Obrigado!');
}

$('f-eu').onclick = () => {
  if (eu) { ficarComIsto(eu); return; }
  const ns = nomes().map((n) => botao('chip', n, () => ficarComIsto(n)));
  $('f-nomes').replaceChildren(...ns);
  $('f-nomes').hidden = !ns.length;
  $('f-nome').hidden = false;
  $('f-nome-input').value = '';
  if (!ns.length) $('f-nome-input').focus();
};
$('f-nome-form').onsubmit = (e) => {
  e.preventDefault();
  const n = $('f-nome-input').value.trim();
  if (n) ficarComIsto(n); else $('f-nome-input').focus();
};
$('f-largar').onclick = () => mudar({ quem: '' }, 'Voltou a ficar livre.');
$('f-loja-form').onsubmit = (e) => {
  e.preventDefault();
  const o = $('f-loja-input').value.trim();
  if (!o) { $('f-loja-input').focus(); return; }
  $('f-loja-form').hidden = true;
  mudar({ onde: o }, 'Loja guardada.');
};
$('f-feito').onclick = () => {
  const x = atual();
  if (x) mudar({ feito: !x.feito }, x.feito ? 'Voltou a faltar.' : 'Comprado.');
};
$('f-editar').onsubmit = (e) => {
  e.preventDefault();
  const item = $('f-item').value.trim(), cat = document.querySelector('[name=cat]:checked')?.value;
  if (!item) { $('f-item').focus(); return; }
  mudar({ item, cat }, 'Guardado.');
  $('f-mais').open = false;
};
$('f-tirar').onclick = () => {
  if ($('f-tirar').dataset.certo !== aberto) {
    $('f-tirar').dataset.certo = aberto;
    $('f-tirar').textContent = 'Tirar mesmo? Toca outra vez';
    return;
  }
  const id = aberto;
  $('folha').close();
  gravar(loja.tirar(id), 'Saiu da lista.');
};
$('f-fechar').onclick = () => $('folha').close();
$('folha').onclick = (e) => { if (e.target === $('folha')) $('folha').close(); };
$('folha').onclose = () => { aberto = null; };

for (const [id, nome] of CATS) {
  const l = el('label', 'chip-radio'), i = el('input');
  Object.assign(i, { type: 'radio', name: 'cat', value: id });
  l.append(i, el('span', '', nome));
  $('cats').append(l);
}

// ---------- juntar uma coisa nova
function mostrarNova(cat) {
  novaCat = cat || 'outros';
  $('n-titulo').textContent = cat ? `O que é preciso em ${NOME[cat]}?` : 'O que é preciso?';
  $('n-item').value = '';
  $('n-erro').textContent = '';
  $('nova').showModal();
  $('n-item').focus();
}
$('n-form').onsubmit = (e) => {
  e.preventDefault();
  const item = $('n-item').value.trim();
  if (!item) { $('n-erro').textContent = 'Escreve o que é preciso.'; $('n-item').focus(); return; }
  $('nova').close();
  gravar(loja.juntar({ cat: novaCat, item, quem: '', onde: '', feito: false }), 'Está na lista.');
};
$('n-item').oninput = () => { $('n-erro').textContent = ''; };
$('n-fechar').onclick = () => $('nova').close();
$('nova').onclick = (e) => { if (e.target === $('nova')) $('nova').close(); };
$('novo').onclick = () => mostrarNova(null);

// ---------- avisos e gravação
function avisar(t) {
  $('aviso').textContent = t;
  $('aviso').classList.add('on');
  clearTimeout(relogio);
  relogio = setTimeout(() => $('aviso').classList.remove('on'), 3000);
}
const falhou = (e) => { console.error(e); avisar('Não ficou guardado. Tenta outra vez.'); };
// Sem rede, o Firestore guarda o pedido e envia-o quando a ligação voltar (com a página aberta).
function gravar(promessa, texto) {
  if (!navigator.onLine) avisar('Sem internet. Deixa a página aberta para enviar.');
  promessa.then(() => avisar(texto), falhou);
}

for (const b of document.querySelectorAll('#vistas button')) {
  b.onclick = () => { vista = b.dataset.v; guardado('ano-vista', vista); desenhar(); scrollTo({ top: 0, behavior: 'smooth' }); };
}
$('partilhar').onclick = async () => {
  const url = location.origin + location.pathname;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'Passagem de Ano', url }); } catch { /* cancelado */ }
    return;
  }
  try { await navigator.clipboard.writeText(url); avisar('Link copiado.'); } catch { avisar(url); }
};

const demora = setTimeout(() => {
  if (!itens) $('estado').textContent = 'Está a demorar. Confirma se tens internet.';
}, 10000);
const semLista = (e) => {
  console.error(e);
  clearTimeout(demora);
  $('fundo').hidden = true;
  $('vistas').hidden = true;
  $('lista').replaceChildren();
  $('falta').textContent = '';
  $('estado').textContent = e?.code === 'permission-denied'
    ? 'A lista ainda não está aberta. Falta publicar as regras no Firebase.'
    : 'Não consegui abrir a lista. Atualiza a página para tentar outra vez.';
};
abrir(desenhar, semLista).then((l) => { loja = l; }, semLista);
