import { firebaseConfig } from './config.js';

// A lista da Passagem de Ano vive na mesma coleção que a da Consoada (que fica guardada),
// com ids começados por "ano-". "?" quer dizer que ainda ninguém ficou com a coisa.
export const LIVRE = '?';
const PREFIXO = 'ano-';
const MARCA = '_ano';
const INICIAIS = [
  ['ano-1', 'entradas', 'Queijos e petiscos'], ['ano-2', 'entradas', 'Camarão'],
  ['ano-3', 'pratos', 'Carne para o fondue'],
  ['ano-4', 'bebidas', 'Cerveja'], ['ano-5', 'bebidas', 'Mais álcool'],
  ['ano-6', 'outros', 'Passas'], ['ano-7', 'outros', 'Champanhe'],
];

export async function abrir(aoMudar, aoFalhar) {
  if (new URLSearchParams(location.search).has('demo')) return demo(aoMudar);
  const f = await import('./vendor/firebase.js');
  const db = f.initializeFirestore(f.initializeApp(firebaseConfig), { experimentalAutoDetectLongPolling: true });
  const col = f.collection(db, 'consoada2026');
  let semeado = false;

  // Uma transação garante que a lista inicial só entra uma vez, mesmo com várias pessoas a abrir ao mesmo tempo.
  const semear = () => f.runTransaction(db, async (t) => {
    const marca = f.doc(col, MARCA);
    if ((await t.get(marca)).exists()) return;
    const ts = f.serverTimestamp();
    t.set(marca, { cat: 'outros', item: '-', quem: '-', ts });
    for (const [id, cat, item] of INICIAIS) t.set(f.doc(col, id), { cat, item, quem: LIVRE, ts });
  });

  f.onSnapshot(col, { includeMetadataChanges: true }, (s) => {
    if (s.metadata.fromCache && s.empty) return;
    if (!s.metadata.fromCache && !semeado && !s.docs.some((d) => d.id === MARCA)) {
      semeado = true;
      semear().catch(aoFalhar);
      return;
    }
    aoMudar(s.docs.filter((d) => d.id.startsWith(PREFIXO)).map((d) => {
      const v = d.data({ serverTimestamps: 'estimate' });
      return { id: d.id, cat: v.cat, item: v.item, quem: v.quem, ts: v.ts?.toMillis?.() ?? 0 };
    }));
  }, aoFalhar);

  return {
    juntar: (v) => f.setDoc(f.doc(col, PREFIXO + f.doc(col).id), { ...v, ts: f.serverTimestamp() }),
    mudar: (id, v) => f.updateDoc(f.doc(col, id), v),
    tirar: (id) => f.deleteDoc(f.doc(col, id)),
  };
}

function demo(aoMudar) {
  let l = INICIAIS.map(([id, cat, item], i) => ({ id, cat, item, quem: LIVRE, ts: i }));
  const avisa = () => aoMudar(l.map((x) => ({ ...x })));
  avisa();
  return {
    juntar: async (v) => { l.push({ ...v, id: 'd' + Date.now(), ts: Date.now() }); avisa(); },
    mudar: async (id, v) => { l = l.map((x) => (x.id === id ? { ...x, ...v } : x)); avisa(); },
    tirar: async (id) => { l = l.filter((x) => x.id !== id); avisa(); },
  };
}
