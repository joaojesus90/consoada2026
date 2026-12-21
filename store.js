import { firebaseConfig } from './config.js';

// O que a Ana já tinha posto na lista original.
const INICIAIS = [
  ['ana-1', 'pratos', 'Bacalhau'], ['ana-2', 'pratos', 'Peru'],
  ['ana-3', 'entradas', 'Sapateira'],
  ['ana-4', 'doces', 'Azevias'], ['ana-5', 'doces', 'Sonhos'], ['ana-6', 'doces', 'Filhoses'],
  ['ana-7', 'outros', 'Fruta'],
];

export async function abrir(aoMudar, aoFalhar) {
  if (new URLSearchParams(location.search).has('demo')) return demo(aoMudar);
  const f = await import('./vendor/firebase.js');
  const db = f.initializeFirestore(f.initializeApp(firebaseConfig), { experimentalAutoDetectLongPolling: true });
  const col = f.collection(db, 'consoada2026');
  let semeado = false;

  // Uma transação garante que a lista inicial só entra uma vez, mesmo com várias pessoas a abrir ao mesmo tempo.
  const semear = () => f.runTransaction(db, async (t) => {
    const marca = f.doc(col, '_inicio');
    if ((await t.get(marca)).exists()) return;
    const ts = f.serverTimestamp();
    t.set(marca, { cat: 'outros', item: '-', quem: '-', ts });
    for (const [id, cat, item] of INICIAIS) t.set(f.doc(col, id), { cat, item, quem: 'Ana', ts });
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
      return { id: d.id, cat: v.cat, item: v.item, quem: v.quem, ts: v.ts?.toMillis?.() ?? 0 };
    }));
  }, aoFalhar);

  return {
    juntar: (v) => f.addDoc(col, { ...v, ts: f.serverTimestamp() }),
    mudar: (id, v) => f.updateDoc(f.doc(col, id), v),
    tirar: (id) => f.deleteDoc(f.doc(col, id)),
  };
}

function demo(aoMudar) {
  let l = INICIAIS.map(([id, cat, item], i) => ({ id, cat, item, quem: 'Ana', ts: i }));
  const avisa = () => aoMudar(l.map((x) => ({ ...x })));
  avisa();
  return {
    juntar: async (v) => { l.push({ ...v, id: 'd' + Date.now(), ts: Date.now() }); avisa(); },
    mudar: async (id, v) => { l = l.map((x) => (x.id === id ? { ...x, ...v } : x)); avisa(); },
    tirar: async (id) => { l = l.filter((x) => x.id !== id); avisa(); },
  };
}
