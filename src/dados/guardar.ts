import type { Imagem, Item, Vistoria } from './tipos';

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

type Guardada = Omit<Imagem, 'jpeg'> & { bytes: ArrayBuffer };
type ItemGuardado = Omit<Item, 'entrada' | 'saida'> & { entrada: Guardada; saida?: Guardada };

// O Safari em aba privada recusa Blob no banco, mas aceita os bytes soltos.
const fechar = async ({ jpeg, ...resto }: Imagem): Promise<Guardada> => ({ ...resto, bytes: await jpeg.arrayBuffer() });
const reabrir = ({ bytes, ...resto }: Guardada): Imagem => ({ ...resto, jpeg: new Blob([bytes], { type: 'image/jpeg' }) });

export async function guardar(qual: Rascunho, { endereco, itens }: Vistoria) {
  const prontos: ItemGuardado[] = await Promise.all(
    itens.map(async ({ entrada, saida, ...item }) => ({
      ...item,
      entrada: await fechar(entrada),
      ...(saida && { saida: await fechar(saida) }),
    })),
  );
  await usar('readwrite', (g) => g.put({ endereco, itens: prontos }, qual));
}

export async function buscar(qual: Rascunho): Promise<Vistoria | undefined> {
  const guardada = await usar<{ endereco: string; itens: ItemGuardado[] } | undefined>('readonly', (g) => g.get(qual));
  return (
    guardada && {
      endereco: guardada.endereco,
      itens: guardada.itens.map(({ entrada, saida, ...item }) => ({
        ...item,
        entrada: reabrir(entrada),
        ...(saida && { saida: reabrir(saida) }),
      })),
    }
  );
}

export const esquecer = (qual: Rascunho) => usar('readwrite', (g) => g.delete(qual));
