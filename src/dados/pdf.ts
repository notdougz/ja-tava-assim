import { PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, StandardFonts, rgb } from '@cantoo/pdf-lib';
import type { PDFFont, PDFImage, PDFPage } from '@cantoo/pdf-lib';
import { agora, fotosDe, legenda } from './datas';
import { VEREDITOS, type Imagem, type Item, type Origem, type Veredito, type Vistoria } from './tipos';

export class ErroDePdf extends Error {}

/**
 * O PDF é o papel que a pessoa manda e, ao mesmo tempo, a cópia de segurança.
 * As fotos entram uma vez só; a ficha guardada em FICHA diz em que objeto do PDF está cada uma.
 * Por isso, na saída, basta soltar o mesmo PDF para as fotos da entrada voltarem inteiras.
 */
const FICHA = PDFName.of('JaTavaAssim');
const VERSAO = 1;

interface ImagemGuardada extends Omit<Imagem, 'jpeg'> {
  objeto: number;
}
interface FichaGuardada {
  versao: number;
  endereco: string;
  itens: (Omit<Item, 'entrada' | 'saida'> & { entrada: ImagemGuardada; saida?: ImagemGuardada })[];
}

const L = 595.28;
const A = 841.89;
const MARGEM = 40;
const LARGURA_UTIL = L - MARGEM * 2;
const VAO = 16;

const tinta = rgb(0.1, 0.13, 0.13);
const cinza = rgb(0.38, 0.42, 0.42);
const fio = rgb(0.8, 0.83, 0.83);
const fita = rgb(0.38, 0.67, 0.93);
const caneta = rgb(0.9, 0.22, 0.12);
const fitas: Record<Veredito, ReturnType<typeof rgb>> = {
  'ja-tava': fita,
  uso: rgb(0.94, 0.84, 0.56),
  conserto: rgb(0.95, 0.57, 0.47),
};

/** A fonte do PDF não tem emoji nem outros alfabetos. O que ela não sabe escrever some, em vez de quebrar o arquivo. */
function limpar(texto: string, fonte: PDFFont): string {
  return [...texto.replace(/\s+/g, ' ')]
    .filter((letra) => {
      try {
        fonte.encodeText(letra);
        return true;
      } catch {
        return false;
      }
    })
    .join('')
    .trim();
}

function quebrar(texto: string, fonte: PDFFont, tamanho: number, largura: number, maximo = 3): string[] {
  const linhas: string[] = [];
  let atual = '';
  for (let palavra of limpar(texto, fonte).split(' ')) {
    while (fonte.widthOfTextAtSize(palavra, tamanho) > largura) palavra = palavra.slice(0, -1);
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (fonte.widthOfTextAtSize(tentativa, tamanho) <= largura) atual = tentativa;
    else {
      linhas.push(atual);
      atual = palavra;
    }
  }
  if (atual) linhas.push(atual);
  if (linhas.length <= maximo) return linhas;
  const cortadas = linhas.slice(0, maximo);
  cortadas[maximo - 1] = `${cortadas[maximo - 1]!.slice(0, -2)}...`;
  return cortadas;
}

export const contar = (itens: Item[]) => ({
  'ja-tava': itens.filter((i) => i.veredito === 'ja-tava').length,
  uso: itens.filter((i) => i.veredito === 'uso').length,
  conserto: itens.filter((i) => i.veredito === 'conserto').length,
});

const plural = (n: number, um: string, muitos: string) => `${n} ${n === 1 ? um : muitos}`;

/** "3 itens já estavam assim, 1 é desgaste do uso, 1 é por minha conta" */
export function resumoDaSaida(itens: Item[]): string {
  const n = contar(itens);
  return [
    n['ja-tava'] && plural(n['ja-tava'], 'item já estava assim', 'itens já estavam assim'),
    n.uso && plural(n.uso, 'mudou pelo uso normal', 'mudaram pelo uso normal'),
    n.conserto && plural(n.conserto, 'é por minha conta', 'são por minha conta'),
  ]
    .filter(Boolean)
    .join(', ');
}

export async function gerarPdf(vistoria: Vistoria): Promise<Uint8Array> {
  const deSaida = vistoria.itens.some((i) => i.saida);
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const forte = await doc.embedFont(StandardFonts.HelveticaBold);
  let pagina!: PDFPage;
  let y = 0;

  const escrever = (texto: string, x: number, alto: number, tamanho: number, fonte = normal, cor = tinta) =>
    pagina.drawText(limpar(texto, fonte), { x, y: alto - tamanho * 0.8, size: tamanho, font: fonte, color: cor });
  const novaPagina = () => {
    pagina = doc.addPage([L, A]);
    y = A - MARGEM;
  };
  const embutir = async (imagem: Imagem) => doc.embedJpg(new Uint8Array(await imagem.jpeg.arrayBuffer()));

  const comparados = vistoria.itens.filter((i) => i.saida);
  const faltam = vistoria.itens.length - comparados.length;

  novaPagina();
  pagina.drawRectangle({ x: 0, y: A - 8, width: L, height: 8, color: fita });
  escrever(deSaida ? 'Vistoria de saída' : 'Vistoria de entrada', MARGEM, y, 25, forte);
  y -= 36;
  for (const linha of quebrar(vistoria.endereco || 'Endereço não informado', normal, 13, LARGURA_UTIL, 2)) {
    escrever(linha, MARGEM, y, 13);
    y -= 17;
  }
  y -= 4;
  const linhasDeDatas = deSaida
    ? [
        `Entrada: ${fotosDe(vistoria.itens.map((i) => i.entrada))}.`,
        `Saída: ${fotosDe(comparados.map((i) => i.saida!))}.${faltam ? ` ${plural(faltam, 'item ficou', 'itens ficaram')} sem foto na saída.` : ''}`,
      ]
    : [`${fotosDe(vistoria.itens.map((i) => i.entrada))}.`];
  for (const linha of linhasDeDatas) {
    escrever(linha, MARGEM, y, 10.5, normal, cinza);
    y -= 14;
  }
  y -= 3;
  if (deSaida) {
    const resumo = resumoDaSaida(vistoria.itens);
    if (resumo) escrever(`${resumo[0]!.toUpperCase()}${resumo.slice(1)}.`, MARGEM, y, 10.5, forte);
    y -= 18;
    const lei =
      'Lei do Inquilinato (8.245/1991), artigo 23, inciso III: o locatário é obrigado a restituir o imóvel, finda a locação, no estado em que o recebeu, salvo as deteriorações decorrentes do seu uso normal.';
    for (const linha of quebrar(lei, normal, 9, LARGURA_UTIL)) {
      escrever(linha, MARGEM, y, 9, normal, cinza);
      y -= 12;
    }
  }
  y -= 8;

  const guardadas: FichaGuardada['itens'] = [];
  const larguraDaFoto = (LARGURA_UTIL - VAO) / 2;
  const alturaDaFoto = larguraDaFoto * 0.75;

  /** Encaixa a foto inteira no quadro, sem cortar, e devolve onde ela ficou. */
  const pendurar = (imagem: PDFImage, x: number, alto: number) => {
    const escala = Math.min(larguraDaFoto / imagem.width, alturaDaFoto / imagem.height);
    const [largura, altura] = [imagem.width * escala, imagem.height * escala];
    const lugar = { x: x + (larguraDaFoto - largura) / 2, y: alto - alturaDaFoto + (alturaDaFoto - altura) / 2, largura, altura };
    pagina.drawRectangle({
      x,
      y: alto - alturaDaFoto,
      width: larguraDaFoto,
      height: alturaDaFoto,
      color: rgb(0.95, 0.96, 0.96),
    });
    pagina.drawImage(imagem, { x: lugar.x, y: lugar.y, width: largura, height: altura });
    return lugar;
  };
  const circular = (lugar: ReturnType<typeof pendurar>, marca: Item['marca']) => {
    if (!marca) return;
    pagina.drawEllipse({
      x: lugar.x + marca.x * lugar.largura,
      y: lugar.y + (1 - marca.y) * lugar.altura,
      xScale: lugar.largura * 0.13,
      yScale: lugar.largura * 0.1,
      borderColor: caneta,
      borderWidth: 2.2,
    });
  };

  if (deSaida) {
    const alturaDoPar = alturaDaFoto + 74;
    for (const item of vistoria.itens) {
      if (y - alturaDoPar < MARGEM + 14) novaPagina();
      escrever(item.comodo, MARGEM, y, 12, forte);
      if (item.veredito) {
        const nome = VEREDITOS[item.veredito].nome;
        const largura = forte.widthOfTextAtSize(nome, 10.5) + 18;
        pagina.drawRectangle({ x: L - MARGEM - largura, y: y - 14, width: largura, height: 18, color: fitas[item.veredito] });
        escrever(nome, L - MARGEM - largura + 9, y - 0.5, 10.5, forte);
      }
      y -= 22;
      const entrada = await embutir(item.entrada);
      circular(pendurar(entrada, MARGEM, y), item.marca);
      const direita = MARGEM + larguraDaFoto + VAO;
      let saida: PDFImage | undefined;
      if (item.saida) {
        saida = await embutir(item.saida);
        circular(pendurar(saida, direita, y), item.marca);
      } else {
        pagina.drawRectangle({
          x: direita,
          y: y - alturaDaFoto,
          width: larguraDaFoto,
          height: alturaDaFoto,
          borderColor: fio,
          borderWidth: 1,
        });
        escrever('Sem foto na saída', direita + 12, y - 12, 10, normal, cinza);
      }
      y -= alturaDaFoto + 7;
      escrever(`Entrada, ${legenda(item.entrada)}`, MARGEM, y, 9, normal, cinza);
      if (item.saida) escrever(`Saída, ${legenda(item.saida)}`, direita, y, 9, normal, cinza);
      y -= 14;
      if (item.nota) for (const linha of quebrar(item.nota, normal, 10, LARGURA_UTIL, 1)) escrever(linha, MARGEM, y, 10);
      y -= 31;
      guardadas.push(guardarItem(item, entrada, saida));
    }
  } else {
    let coluna = 0;
    let comodo: string | undefined;
    const alturaDoItem = alturaDaFoto + 62;
    const descer = () => {
      if (coluna) y -= alturaDoItem;
      coluna = 0;
    };
    for (const item of vistoria.itens) {
      if (item.comodo !== comodo) {
        descer();
        if (y - alturaDoItem - 26 < MARGEM + 14) novaPagina();
        escrever(item.comodo, MARGEM, y, 14, forte);
        y -= 24;
        comodo = item.comodo;
      } else if (coluna === 0 && y - alturaDoItem < MARGEM + 14) novaPagina();
      const x = MARGEM + coluna * (larguraDaFoto + VAO);
      const imagem = await embutir(item.entrada);
      circular(pendurar(imagem, x, y), item.marca);
      let abaixo = y - alturaDaFoto - 7;
      escrever(legenda(item.entrada), x, abaixo, 9, normal, cinza);
      abaixo -= 13;
      for (const linha of quebrar(item.nota, normal, 10, larguraDaFoto)) {
        escrever(linha, x, abaixo, 10);
        abaixo -= 12;
      }
      guardadas.push(guardarItem(item, imagem));
      if (coluna === 1) descer();
      else coluna = 1;
    }
  }

  const paginas = doc.getPages();
  for (const [i, p] of paginas.entries()) {
    pagina = p;
    escrever(
      `Feita em jatavaassim.techdoug.com.${deSaida ? '' : ' Guarde este arquivo: na saída, ele abre a comparação.'}`,
      MARGEM,
      26,
      8,
      normal,
      cinza,
    );
    const numero = `${i + 1} de ${paginas.length}`;
    escrever(numero, L - MARGEM - normal.widthOfTextAtSize(numero, 8), 26, 8, normal, cinza);
  }

  const ficha: FichaGuardada = { versao: VERSAO, endereco: vistoria.endereco, itens: guardadas };
  doc.catalog.set(FICHA, PDFHexString.fromText(JSON.stringify(ficha)));
  doc.setTitle([deSaida ? 'Vistoria de saída' : 'Vistoria de entrada', vistoria.endereco].filter(Boolean).join(', '));
  doc.setLanguage('pt-BR');
  return doc.save();
}

function guardarItem(item: Item, entrada: PDFImage, saida?: PDFImage): FichaGuardada['itens'][number] {
  const { entrada: e, saida: s, ...resto } = item;
  const guardada = ({ jpeg: _, ...imagem }: Imagem, objeto: PDFImage): ImagemGuardada => ({
    ...imagem,
    objeto: objeto.ref.objectNumber,
  });
  return { ...resto, entrada: guardada(e, entrada), ...(s && saida && { saida: guardada(s, saida) }) };
}

/** Abre um PDF feito aqui e devolve as fotos do jeito que entraram. */
export async function lerPdf(arquivo: ArrayBuffer): Promise<Vistoria> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(arquivo, { updateMetadata: false });
  } catch {
    throw new ErroDePdf('Não consegui abrir este arquivo como PDF.');
  }
  const guardada = doc.catalog.get(FICHA);
  if (!(guardada instanceof PDFHexString))
    throw new ErroDePdf('Este PDF não foi feito aqui. Solte o PDF da entrada que você baixou neste site.');

  let ficha: Partial<FichaGuardada>;
  try {
    ficha = JSON.parse(guardada.decodeText()) as Partial<FichaGuardada>;
    if (!Array.isArray(ficha.itens) || ficha.itens.length === 0) throw new Error('sem itens');
  } catch {
    throw new ErroDePdf('Este PDF está com a ficha danificada. Procure a cópia que você mandou por e-mail.');
  }
  const imagem = (guardada: Partial<ImagemGuardada>): Imagem => {
    const foto = doc.context.lookup(PDFRef.of(Number(guardada?.objeto) || 0));
    if (!(foto instanceof PDFRawStream))
      throw new ErroDePdf(
        'Faltam fotos neste PDF. Algum programa regravou o arquivo. Procure a cópia que você mandou por e-mail.',
      );
    return {
      jpeg: new Blob([foto.contents.slice()], { type: 'image/jpeg' }),
      largura: medida(guardada.largura),
      altura: medida(guardada.altura),
      quando: /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(String(guardada.quando)) ? String(guardada.quando) : agora(),
      origem: ORIGENS.find((o) => o === guardada.origem) ?? 'agora',
    };
  };
  // O PDF pode ter vindo de outra pessoa: só passa o que tem o formato esperado.
  return {
    endereco: texto(ficha.endereco, 120),
    itens: ficha.itens.slice(0, 200).map((item, i): Item => {
      const [x, y] = [Number(item.marca?.x), Number(item.marca?.y)];
      return {
        id: `f${i}`,
        comodo: texto(item.comodo, 30) || 'Cômodo',
        nota: texto(item.nota, 240),
        ...(x >= 0 && x <= 1 && y >= 0 && y <= 1 && { marca: { x, y } }),
        entrada: imagem(item.entrada),
        ...(item.saida && { saida: imagem(item.saida) }),
        ...(item.veredito && Object.hasOwn(VEREDITOS, item.veredito) && { veredito: item.veredito }),
      };
    }),
  };
}

const ORIGENS: Origem[] = ['camera', 'pessoa', 'agora'];
const texto = (valor: unknown, maximo: number) => (typeof valor === 'string' ? valor.slice(0, maximo) : '');
const medida = (valor: unknown) => (Number(valor) > 0 && Number(valor) < 20_000 ? Number(valor) : 1);
