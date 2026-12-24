import { agora } from './datas';
import { dataDaCamera } from './exif';
import type { Imagem } from './tipos';

/** Dá para ler um defeito na tela cheia, e 80 fotos ainda cabem em um anexo de e-mail. */
export const MAIOR_LADO = 1400;
const QUALIDADE = 0.78;

export class ErroDeFoto extends Error {}

export async function emJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((pronto) => canvas.toBlob(pronto, 'image/jpeg', QUALIDADE));
  if (!blob) throw new ErroDeFoto('Não consegui guardar esta foto. Tente uma menor.');
  return blob;
}

/** Diminui e regrava. Regravar também apaga o lugar e o aparelho que a câmera escreve dentro do arquivo. */
export async function prepararFoto(arquivo: Blob): Promise<Imagem> {
  let foto: ImageBitmap;
  try {
    foto = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new ErroDeFoto('Não consegui abrir esta foto. Mande em JPG ou PNG.');
  }
  const escala = Math.min(1, MAIOR_LADO / Math.max(foto.width, foto.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(foto.width * escala);
  canvas.height = Math.round(foto.height * escala);
  const pincel = canvas.getContext('2d')!;
  pincel.fillStyle = '#fff';
  pincel.fillRect(0, 0, canvas.width, canvas.height);
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(foto, 0, 0, canvas.width, canvas.height);
  foto.close();
  const data = dataDaCamera(await arquivo.arrayBuffer());
  return {
    jpeg: await emJpeg(canvas),
    largura: canvas.width,
    altura: canvas.height,
    quando: data ?? agora(),
    origem: data ? 'camera' : 'agora',
  };
}
