import { readFile } from 'node:fs/promises';
import { PDFDocument, PDFHexString, PDFName } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { agora, diaDa, diaEHora, fotosDe, legenda, periodo } from '../src/dados/datas';
import { dataDaCamera } from '../src/dados/exif';
import { ErroDePdf, gerarPdf, lerPdf, resumoDaSaida } from '../src/dados/pdf';
import type { Imagem, Item, Vistoria } from '../src/dados/tipos';

const ler = async (nome: string) => {
  const b = await readFile(`testes/arquivos/${nome}`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const imagem = async (nome: string, quando: string): Promise<Imagem> => ({
  jpeg: new Blob([await ler(nome)], { type: 'image/jpeg' }),
  largura: 640,
  altura: 480,
  quando,
  origem: 'camera',
});

async function vistoria(quantas: number, comSaida = false): Promise<Vistoria> {
  const itens: Item[] = [];
  for (let i = 0; i < quantas; i++)
    itens.push({
      id: `f${i}`,
      comodo: i < 3 ? 'Sala' : 'Cozinha',
      nota: 'Mancha perto da tomada 😬 já estava na parede quando peguei as chaves',
      marca: { x: 0.7, y: 0.6 },
      entrada: await imagem('entrada.jpg', '2025-02-03T14:32'),
      ...(comSaida && { saida: await imagem('saida.jpg', '2026-12-18T17:05'), veredito: i ? 'ja-tava' : 'conserto' }),
    });
  return { endereco: 'Rua das Mangueiras, 120, apto 32', itens };
}

describe('data da foto', () => {
  it('lê quando a câmera tirou', async () => {
    expect(dataDaCamera(await ler('entrada.jpg'))).toBe('2025-02-03T14:32');
  });

  it('arquivo sem data ou quebrado não derruba nada', async () => {
    expect(dataDaCamera(new ArrayBuffer(0))).toBeUndefined();
    expect(dataDaCamera((await ler('entrada.jpg')).slice(0, 60))).toBeUndefined();
    expect(dataDaCamera(new TextEncoder().encode('isto não é foto').buffer as ArrayBuffer)).toBeUndefined();
  });

  it('escreve do jeito que se lê', () => {
    expect(agora(new Date(2026, 11, 24, 9, 5))).toBe('2026-12-24T09:05');
    expect(diaEHora('2025-02-03T14:32')).toBe('03/02/2025 às 14:32');
    expect(periodo(['2025-02-05T10:00', '2025-02-03T14:32'])).toBe('03/02/2025 a 05/02/2025');
  });
});

it('foto sem data nunca vira foto de hoje', async () => {
  const com = await imagem('entrada.jpg', '2025-02-03T14:32');
  const sem: Imagem = { ...com, quando: '2026-12-24T09:05', origem: 'agora' };
  expect(legenda(sem)).toBe('sem data, incluída em 24/12/2026 às 09:05');
  expect(legenda({ ...com, origem: 'pessoa' })).toBe('03/02/2025, data informada');
  expect(diaDa(sem)).toBe('sem data');
  expect(fotosDe([com, com, sem])).toBe('2 fotos de 03/02/2025 e 1 foto sem data, incluída em 24/12/2026');
});

describe('PDF', () => {
  it('na saída, as fotos da entrada voltam idênticas de dentro do PDF', async () => {
    const original = await vistoria(5);
    const volta = await lerPdf((await gerarPdf(original)).buffer as ArrayBuffer);
    expect(volta.endereco).toBe(original.endereco);
    expect(volta.itens).toHaveLength(5);
    for (const [i, item] of volta.itens.entries()) {
      const { entrada, ...resto } = original.itens[i]!;
      expect(item).toMatchObject(resto);
      expect(Buffer.from(await item.entrada.jpeg.arrayBuffer()).equals(Buffer.from(await entrada.jpeg.arrayBuffer()))).toBe(true);
      expect(item.entrada.quando).toBe('2025-02-03T14:32');
    }
  });

  it('cada foto entra uma vez só', async () => {
    const pdf = await gerarPdf(await vistoria(5));
    const fotos = 5 * (await ler('entrada.jpg')).byteLength;
    expect(pdf.byteLength).toBeLessThan(fotos + 20_000);
  });

  it('a vistoria de saída também abre de novo, com os vereditos', async () => {
    const volta = await lerPdf((await gerarPdf(await vistoria(4, true))).buffer as ArrayBuffer);
    expect(volta.itens.map((i) => i.veredito)).toEqual(['conserto', 'ja-tava', 'ja-tava', 'ja-tava']);
    expect(volta.itens[0]!.saida?.quando).toBe('2026-12-18T17:05');
    expect(resumoDaSaida(volta.itens)).toBe('3 itens já estavam assim, 1 é por minha conta');
  });

  it('ficha mexida por outra pessoa não passa valor estranho para a tela', async () => {
    const doc = await PDFDocument.load(await gerarPdf(await vistoria(1)));
    const chave = PDFName.of('JaTavaAssim');
    const ficha = JSON.parse((doc.catalog.get(chave) as PDFHexString).decodeText());
    Object.assign(ficha.itens[0], { id: '"]', comodo: { a: 1 }, marca: { x: 'url(x)', y: 4 }, veredito: 'constructor' });
    doc.catalog.set(chave, PDFHexString.fromText(JSON.stringify(ficha)));
    const [item] = (await lerPdf((await doc.save()).buffer as ArrayBuffer)).itens;
    expect(item).toMatchObject({ id: 'f0', comodo: 'Cômodo' });
    expect(item).not.toHaveProperty('marca');
    expect(item).not.toHaveProperty('veredito');

    doc.catalog.set(chave, PDFHexString.fromText('{"itens":7}'));
    await expect(lerPdf((await doc.save()).buffer as ArrayBuffer)).rejects.toThrow('ficha danificada');
  });

  it('recusa um PDF que não foi feito aqui', async () => {
    const outro = await PDFDocument.create();
    outro.addPage();
    await expect(lerPdf((await outro.save()).buffer as ArrayBuffer)).rejects.toThrow('não foi feito aqui');
    await expect(lerPdf(new ArrayBuffer(3))).rejects.toBeInstanceOf(ErroDePdf);
  });
});
