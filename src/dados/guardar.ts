import type { Vistoria } from './tipos';

/** O rascunho fica no próprio aparelho, para a pessoa poder fechar a página no meio da mudança. */
const BANCO = 'ja-tava-assim';
const GAVETA = 'rascunho';

function abrir(): Promise<IDBDatabase> {
  return new Promise((pronto, falhou) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(GAVETA);
    pedido.onsuccess = () => pronto(pedido.result);
    pedido.onerror = () => falhou(pedido.error);
  });
}

async function usar<T>(modo: IDBTransactionMode, fazer: (gaveta: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const banco = await abrir();
  try {
    return await new Promise<T>((pronto, falhou) => {
      const transacao = banco.transaction(GAVETA, modo);
      const pedido = fazer(transacao.objectStore(GAVETA));
      transacao.oncomplete = () => pronto(pedido.result);
      transacao.onerror = () => falhou(transacao.error);
      transacao.onabort = () => falhou(transacao.error);
    });
  } finally {
    banco.close();
  }
}

export type Rascunho = 'entrada' | 'saida';

export const guardar = (qual: Rascunho, vistoria: Vistoria) => usar('readwrite', (g) => g.put(vistoria, qual));
export const buscar = (qual: Rascunho) => usar<Vistoria | undefined>('readonly', (g) => g.get(qual));
export const esquecer = (qual: Rascunho) => usar('readwrite', (g) => g.delete(qual));
