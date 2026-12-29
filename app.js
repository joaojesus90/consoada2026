import { abrir } from './store.js?v=3';

const CATS = [
  ['entradas', 'Entradas'], ['pratos', 'Jantar'], ['bebidas', 'Bebidas'],
  ['doces', 'Sobremesas'], ['outros', 'À meia-noite'],
];
const NOME = Object.fromEntries(CATS);
const $ = (id) => document.getElementById(id);
const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};
const guardado = (k, v) => {
  try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch { return ''; }
};

let loja = null, itens = null, vistos = null, aEditar = null, relogio;
let vista = guardado('ano-vista') === 'loja' ? 'loja' : 'tipo';

for (const [id, nome] of CATS) {
  const l = el('label'), i = el('input');
  Object.assign(i, { type: 'radio', name: 'cat', value: id });
  l.append(i, el('span', '', nome));
  $('cats').append(l);
}

function linha(x, novos, mostrarCat) {
  const li = el('li', (novos.includes(x.id) ? 'nova ' : '') + (x.feito ? 'feito' : ''));
  const v = el('button', 'visto');
  v.type = 'button';
  v.setAttribute('aria-pressed', String(!!x.feito));
  v.setAttribute('aria-label', (x.feito ? 'Desmarcar ' : 'Marcar como comprado: ') + x.item);
  v.onclick = () => loja.mudar(x.id, { feito: !x.feito }).catch(falhou);
  const b = el('button', 'abrir');
  b.type = 'button';
  const meta = el('span', 'meta');
  meta.append(x.quem ? el('span', '', x.quem) : el('span', 'falta', 'Quem compra?'));
  if (x.onde) meta.append(el('span', 'onde', x.onde));
  if (mostrarCat) meta.append(el('span', 'onde', NOME[x.cat]));
  b.append(el('span', 'oque', x.item), meta);
  b.onclick = () => mostrar(x);
  li.append(v, b);
  return li;
}

function grupo(titulo, lista, novos, mostrarCat, juntar) {
  const s = el('section'), topo = el('div', 'topo');
  topo.append(el('h2', '', titulo));
  if (juntar) {
    const mais = el('button', 'mais', 'Juntar');
    mais.type = 'button';
    mais.setAttribute('aria-label', 'Juntar a ' + titulo);
    mais.onclick = () => mostrar(juntar);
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
    ? (semQuem === 1 ? 'Falta alguém para comprar 1 coisa.' : `Falta alguém para comprar ${semQuem} coisas.`)
    : porComprar ? `Já há quem compre tudo. Faltam comprar ${porComprar}.` : 'Está tudo comprado.';
  $('falta').className = semQuem ? '' : 'feito';
  for (const b of document.querySelectorAll('#vistas button')) b.setAttribute('aria-pressed', String(b.dataset.v === vista));

  if (vista === 'tipo') {
    $('lista').replaceChildren(...CATS.map(([cat, nome]) => grupo(nome, itens.filter((x) => x.cat === cat), novos, false, { cat })));
  } else {
    const lojas = [...new Set(itens.map((x) => x.onde).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
    const grupos = lojas.map((o) => grupo(o, itens.filter((x) => x.onde === o), novos, true, null));
    const sem = itens.filter((x) => !x.onde);
    if (sem.length) grupos.push(grupo('Ainda sem sítio', sem, novos, true, null));
    $('lista').replaceChildren(...grupos);
  }
  const lojas = [...new Set(itens.map((x) => x.onde).filter(Boolean))];
  $('lojas').replaceChildren(...lojas.map((o) => Object.assign(el('option'), { value: o })));
}

function mostrar(x) {
  aEditar = x.id || null;
  $('folha-titulo').textContent = aEditar ? x.item : 'Juntar à lista';
  $('guardar').textContent = aEditar ? 'Guardar' : 'Pôr na lista';
  $('tirar').hidden = !aEditar;
  $('erro').textContent = '';
  $('item').value = x.item || '';
  $('quem').value = x.quem || '';
  $('onde').value = x.onde || '';
  $('feito').checked = !!x.feito;
  const eu = guardado('ano-nome');
  $('eu').hidden = !eu || x.quem === eu;
  $('eu').textContent = 'Sou eu, ' + eu;
  for (const r of document.getElementsByName('cat')) r.checked = r.value === x.cat;
  $('folha').showModal();
  if (!aEditar && x.cat) $('item').focus();
}

function avisar(t) {
  $('aviso').textContent = t;
  $('aviso').classList.add('on');
  clearTimeout(relogio);
  relogio = setTimeout(() => $('aviso').classList.remove('on'), 3500);
}
const falhou = (e) => { console.error(e); avisar('Não ficou guardado. Tenta outra vez.'); };

// Sem rede, o Firestore guarda o pedido e envia-o quando a ligação voltar (com a página aberta).
function gravar(promessa, texto) {
  $('folha').close();
  if (!navigator.onLine) avisar('Sem internet. Deixa a página aberta para enviar.');
  promessa.then(() => avisar(texto), falhou);
}

$('form').onsubmit = (ev) => {
  ev.preventDefault();
  const v = {
    cat: document.querySelector('[name=cat]:checked')?.value,
    item: $('item').value.trim(),
    quem: $('quem').value.trim(),
    onde: $('onde').value.trim(),
    feito: $('feito').checked,
  };
  const [falta, campo] = !v.item ? ['Escreve o que é preciso.', $('item')]
    : !v.cat ? ['Escolhe o tipo.', document.querySelector('[name=cat]')] : [];
  if (falta) { $('erro').textContent = falta; campo.focus(); return; }
  if (aEditar) gravar(loja.mudar(aEditar, v), 'Guardado.');
  else gravar(loja.juntar(v), 'Está na lista.');
};
$('quem').onchange = () => { if ($('quem').value.trim()) guardado('ano-nome', $('quem').value.trim()); };
$('eu').onclick = () => { $('quem').value = guardado('ano-nome'); $('eu').hidden = true; };
for (const c of ['item', 'quem', 'onde']) $(c).oninput = () => { $('erro').textContent = ''; };
$('tirar').onclick = () => {
  if ($('tirar').dataset.certo !== aEditar) {
    $('tirar').dataset.certo = aEditar;
    $('tirar').textContent = 'Tirar mesmo?';
    return;
  }
  gravar(loja.tirar(aEditar), 'Saiu da lista.');
};
$('folha').onclose = () => { $('tirar').dataset.certo = ''; $('tirar').textContent = 'Tirar da lista'; };
$('fechar').onclick = () => $('folha').close();
$('folha').onclick = (e) => { if (e.target === $('folha')) $('folha').close(); };
$('novo').onclick = () => mostrar({});
for (const b of document.querySelectorAll('#vistas button')) {
  b.onclick = () => { vista = b.dataset.v; guardado('ano-vista', vista); desenhar(); };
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
