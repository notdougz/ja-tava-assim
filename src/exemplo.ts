import { prepararFoto } from './dados/foto';
import type { Item, Vistoria } from './dados/tipos';

const FOTOS: Pick<Item, 'id' | 'comodo' | 'nota' | 'marca' | 'veredito'>[] = [
  {
    id: 'porta',
    comodo: 'Quarto',
    nota: 'Porta descascada embaixo, madeira inchada.',
    marca: { x: 0.27, y: 0.86 },
    veredito: 'ja-tava',
  },
  {
    id: 'parede',
    comodo: 'Sala',
    nota: 'Parede lisa na entrada. Na saída, dois furos de quadro.',
    marca: { x: 0.356, y: 0.26 },
    veredito: 'conserto',
  },
  {
    id: 'sala',
    comodo: 'Sala',
    nota: 'Mancha de umidade perto do rodapé.',
    marca: { x: 0.7, y: 0.7 },
    veredito: 'ja-tava',
  },
  {
    id: 'cozinha',
    comodo: 'Cozinha',
    nota: 'Azulejo trincado em cima da pia.',
    marca: { x: 0.54, y: 0.38 },
    veredito: 'ja-tava',
  },
];

export const enderecoDoExemplo = (nome: string, lado: 'entrada' | 'saida') =>
  `${import.meta.env.BASE_URL}exemplo/${nome}-${lado}.jpg`;

/** Um apartamento inventado, com as fotos da entrada e da saída no lugar. */
export async function carregarExemplo(): Promise<Vistoria> {
  const baixar = async (nome: string, lado: 'entrada' | 'saida', quando: string) => {
    const resposta = await fetch(enderecoDoExemplo(nome, lado));
    if (!resposta.ok) throw new Error('exemplo fora do ar');
    return { ...(await prepararFoto(await resposta.blob())), quando, origem: 'camera' as const };
  };
  const itens = await Promise.all(
    FOTOS.map(async (item, i): Promise<Item> => ({
      ...item,
      entrada: await baixar(item.id, 'entrada', `2025-02-03T10:${12 + i * 3}`),
      saida: await baixar(item.id, 'saida', `2026-12-18T17:${20 + i * 2}`),
    })),
  );
  return { endereco: 'Rua das Mangueiras, 120, apto 32', itens };
}
