import { abrir, LIVRE } from './store.js';

const CATS = [
  ['entradas', 'Entradas', 'Ainda não há entradas.'],
  ['pratos', 'Jantar', 'Ainda não há jantar.'],
  ['bebidas', 'Bebidas', 'Ainda não há bebidas.'],
  ['doces', 'Sobremesas', 'Ninguém pediu sobremesa, mas há espaço.'],
  ['outros', 'À meia-noite', 'Passas, champanhe, o que fizer falta.'],
];
const livre = (x) => x.quem === LIVRE;
const $ = (id) => document.getElementById(id);
const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};
const lembrar = {
  ler() { try { return localStorage.getItem('ano-nome') || ''; } catch { return ''; } },
  guardar(n) { try { localStorage.setItem('ano-nome', n); } catch { /* sem armazenamento */ } },
};

let loja = null, vistos = null, aEditar = null, relogio;

for (const [id, nome] of CATS) {
  const l = el('label'), i = el('input');
  Object.assign(i, { type: 'radio', name: 'cat', value: id });
  l.append(i, el('span', '', nome));
  $('cats').append(l);
}

function desenhar(itens) {
  $('estado').textContent = '';
  $('fundo').hidden = false;
  itens.sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id));
  const novos = vistos ? itens.filter((x) => !vistos.has(x.id)).map((x) => x.id) : [];
  vistos = new Set(itens.map((x) => x.id));
  const faltam = itens.filter(livre).length;
  $('falta').textContent = faltam ? (faltam === 1 ? 'Falta alguém ficar com 1 coisa.' : `Falta alguém ficar com ${faltam} coisas.`) : 'Já está tudo entregue a alguém.';
  $('falta').className = faltam ? '' : 'feito';
  $('lista').replaceChildren(...CATS.map(([cat, nome, vazio]) => {
    const s = el('section'), topo = el('div', 'topo'), mais = el('button', 'mais', 'Juntar');
    mais.type = 'button';
    mais.setAttribute('aria-label', 'Juntar a ' + nome);
    mais.onclick = () => mostrar({ cat });
    topo.append(el('h2', '', nome), mais);
    s.append(topo);
    const meus = itens.filter((x) => x.cat === cat);
    if (!meus.length) { s.append(el('p', 'vazia', vazio)); return s; }
    const ul = el('ul');
    for (const x of meus) {
      const li = el('li', novos.includes(x.id) ? 'nova' : ''), b = el('button');
      b.type = 'button';
      b.append(el('span', 'oque', x.item), livre(x) ? el('span', 'de livre', 'Quem leva?') : el('span', 'de', x.quem));
      b.onclick = () => mostrar(x);
      li.append(b);
      ul.append(li);
    }
    s.append(ul);
    return s;
  }));
}

function mostrar(x) {
  aEditar = x.id || null;
  const ficar = aEditar && livre(x);
  $('folha-titulo').textContent = ficar ? 'Eu levo isto' : aEditar ? 'Mudar' : 'Eu levo…';
  $('guardar').textContent = ficar ? 'Fico com isto' : aEditar ? 'Guardar' : 'Pôr na lista';
  $('tirar').hidden = !aEditar;
  $('erro').textContent = '';
  $('item').value = x.item || '';
  $('quem').value = (x.quem && !livre(x) ? x.quem : '') || lembrar.ler();
  for (const r of document.getElementsByName('cat')) r.checked = r.value === x.cat;
  $('folha').showModal();
  if (ficar) $('quem').focus();
  else if (!aEditar && x.cat) $('item').focus();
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
  };
  const [falta, campo] = !v.cat ? ['Escolhe a categoria.', document.querySelector('[name=cat]')]
    : !v.item ? ['Escreve o que levas.', $('item')]
    : !v.quem ? ['Falta o teu nome.', $('quem')] : [];
  if (falta) { $('erro').textContent = falta; campo.focus(); return; }
  if (v.quem === LIVRE) { $('erro').textContent = 'Falta o teu nome.'; $('quem').focus(); return; }
  lembrar.guardar(v.quem);
  if (aEditar) gravar(loja.mudar(aEditar, v), 'Guardado.');
  else gravar(loja.juntar(v), 'Está na lista.');
};
$('tirar').onclick = () => {
  if ($('tirar').dataset.certo !== aEditar) {
    $('tirar').dataset.certo = aEditar;
    $('tirar').textContent = 'Tirar mesmo?';
    return;
  }
  gravar(loja.tirar(aEditar), 'Saiu da lista.');
};
$('folha').onclose = () => { $('tirar').dataset.certo = ''; $('tirar').textContent = 'Tirar da lista'; };
for (const c of ['item', 'quem']) $(c).oninput = () => { $('erro').textContent = ''; };
$('fechar').onclick = () => $('folha').close();
$('folha').onclick = (e) => { if (e.target === $('folha')) $('folha').close(); };
$('novo').onclick = () => mostrar({});
$('partilhar').onclick = async () => {
  const url = location.origin + location.pathname;
  // No computador só copia o link; a partilha do Windows abria o WhatsApp do PC sem sessão iniciada.
  const telemovel = matchMedia('(pointer: coarse)').matches;
  if (telemovel && navigator.share) { try { await navigator.share({ title: 'Passagem de Ano', url }); } catch { /* cancelado */ } return; }
  try { await navigator.clipboard.writeText(url); avisar('Link copiado.'); } catch { avisar(url); }
};

const demora = setTimeout(() => {
  if (!vistos) $('estado').textContent = 'Está a demorar. Confirma se tens internet.';
}, 10000);
const semLista = (e) => {
  console.error(e);
  clearTimeout(demora);
  $('fundo').hidden = true;
  $('lista').replaceChildren();
  $('estado').textContent = e?.code === 'permission-denied'
    ? 'A lista ainda não está aberta. Falta publicar as regras no Firebase.'
    : 'Não consegui abrir a lista. Atualiza a página para tentar outra vez.';
};
abrir(desenhar, semLista).then((l) => { loja = l; }, semLista);
