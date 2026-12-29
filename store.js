import { firebaseConfig } from './config.js';

// Lista de compras da Passagem de Ano. quem e onde ficam vazios até alguém os preencher.
const COLECAO = 'passagem2026';
const INICIAIS = [
  ['a1', 'entradas', 'Queijos e petiscos'], ['a2', 'entradas', 'Camarão'],
  ['a3', 'pratos', 'Carne para o fondue'],
  ['a4', 'bebidas', 'Cerveja'], ['a5', 'bebidas', 'Mais álcool'],
  ['a6', 'outros', 'Passas'], ['a7', 'outros', 'Champanhe'],
];
const novo = (cat, item) => ({ cat, item, quem: '', onde: '', feito: false });

export async function abrir(aoMudar, aoFalhar) {
  if (new URLSearchParams(location.search).has('demo')) return demo(aoMudar);
  const f = await import('./vendor/firebase.js');
  const db = f.initializeFirestore(f.initializeApp(firebaseConfig), { experimentalAutoDetectLongPolling: true });
  const col = f.collection(db, COLECAO);
  let semeado = false;

  // Uma transação garante que a lista inicial só entra uma vez, mesmo com várias pessoas a abrir ao mesmo tempo.
  const semear = () => f.runTransaction(db, async (t) => {
    const marca = f.doc(col, '_inicio');
    if ((await t.get(marca)).exists()) return;
    const ts = f.serverTimestamp();
    t.set(marca, { ...novo('outros', '-'), ts });
    for (const [id, cat, item] of INICIAIS) t.set(f.doc(col, id), { ...novo(cat, item), ts });
  });

  f.onSnapshot(col, { includeMetadataChanges: true }, (s) => {
    if (s.metadata.fromCache && s.empty) return;
    if (!s.metadata.fromCache && !semeado && !s.docs.some((d) => d.id === '_inicio')) {
      semeado = true;
      semear().catch(aoFalhar);
      return;
    }
    aoMudar(s.docs.filter((d) => d.id !== '_inicio').map((d) => {
      const v = d.data({ serverTimestamps: 'estimate' });
      return { id: d.id, cat: v.cat, item: v.item, quem: v.quem, onde: v.onde, feito: v.feito, ts: v.ts?.toMillis?.() ?? 0 };
    }));
  }, aoFalhar);

  return {
    juntar: (v) => f.addDoc(col, { ...v, ts: f.serverTimestamp() }),
    mudar: (id, v) => f.updateDoc(f.doc(col, id), v),
    tirar: (id) => f.deleteDoc(f.doc(col, id)),
  };
}

function demo(aoMudar) {
  let l = INICIAIS.map(([id, cat, item], i) => ({ id, ...novo(cat, item), ts: i }));
  const avisa = () => aoMudar(l.map((x) => ({ ...x })));
  avisa();
  return {
    juntar: async (v) => { l.push({ ...v, id: 'd' + Date.now(), ts: Date.now() }); avisa(); },
    mudar: async (id, v) => { l = l.map((x) => (x.id === id ? { ...x, ...v } : x)); avisa(); },
    tirar: async (id) => { l = l.filter((x) => x.id !== id); avisa(); },
  };
}
