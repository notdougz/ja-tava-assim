/** O que cada foto da saída mostra em relação à da entrada. */
export type Veredito = 'ja-tava' | 'uso' | 'conserto';

export type Origem = 'camera' | 'pessoa' | 'agora';

export interface Imagem {
  jpeg: Blob;
  largura: number;
  altura: number;
  /** Quando a foto foi tirada, no horário do aparelho: AAAA-MM-DDTHH:MM. */
  quando: string;
  /** De onde veio a data: gravada pela câmera, contada pela pessoa ou só a hora em que a foto entrou aqui. */
  origem: Origem;
}

export interface Item {
  id: string;
  comodo: string;
  nota: string;
  /** Onde está o defeito, de 0 a 1 em relação à foto. */
  marca?: { x: number; y: number };
  entrada: Imagem;
  saida?: Imagem;
  veredito?: Veredito;
}

export interface Vistoria {
  endereco: string;
  itens: Item[];
}

export const VEREDITOS: Record<Veredito, { nome: string; explica: string }> = {
  'ja-tava': { nome: 'Já tava assim', explica: 'Está igual à foto da entrada.' },
  uso: { nome: 'Desgaste do uso', explica: 'Mudou com o uso normal da casa.' },
  conserto: { nome: 'Vou consertar', explica: 'Mudou e é por minha conta.' },
};

export const COMODOS = ['Sala', 'Quarto', 'Cozinha', 'Banheiro', 'Área de serviço', 'Lado de fora'];
