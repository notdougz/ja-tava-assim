import { agora } from '../dados/datas';
import { emJpeg, MAIOR_LADO } from '../dados/foto';
import type { Imagem } from '../dados/tipos';
import { el, enderecoDe } from './el';

export const temCamera = () => Boolean(navigator.mediaDevices?.getUserMedia);

/**
 * Abre a câmera com a foto antiga transparente por cima, para a pessoa repetir o mesmo ângulo.
 * Devolve a foto nova, 'galeria' se ela preferir escolher um arquivo, ou undefined se desistir.
 */
export async function fotografarIgual(antiga: Imagem, nome: string): Promise<Imagem | 'galeria' | undefined> {
  let fluxo: MediaStream;
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
    });
  } catch {
    // Sem câmera ou sem permissão: segue pela galeria.
    return 'galeria';
  }

  const video = el('video', { autoplay: true, muted: true, playsinline: true });
  video.muted = true;
  video.srcObject = fluxo;
  const fantasma = el('img', { class: 'fantasma', src: enderecoDe(antiga.jpeg), alt: '' });
  const quadro = el('div', { class: 'quadro' }, video, fantasma);
  const proporcao = antiga.largura / antiga.altura;
  quadro.style.setProperty('--proporcao', String(proporcao));

  const forca = el('input', { type: 'range', min: '0', max: '100', value: '45', 'aria-label': 'Força da foto antiga' });
  const aplicar = () => (fantasma.style.opacity = String(Number(forca.value) / 100));
  forca.addEventListener('input', aplicar);
  aplicar();

  return new Promise((pronto) => {
    let resposta: Imagem | 'galeria' | undefined;
    const janela = el('dialog', { class: 'camera', 'aria-label': `Fotografar ${nome}` });
    const terminar = (r?: Imagem | 'galeria') => {
      resposta = r;
      janela.close();
    };

    const disparar = async () => {
      if (!video.videoWidth) return;
      // Recorta o vídeo do mesmo jeito que ele aparece no quadro.
      const daCamera = video.videoWidth / video.videoHeight;
      const largura = daCamera > proporcao ? video.videoHeight * proporcao : video.videoWidth;
      const altura = largura / proporcao;
      const escala = Math.min(1, MAIOR_LADO / Math.max(largura, altura));
      const canvas = el('canvas');
      canvas.width = Math.round(largura * escala);
      canvas.height = Math.round(altura * escala);
      canvas
        .getContext('2d')!
        .drawImage(
          video,
          (video.videoWidth - largura) / 2,
          (video.videoHeight - altura) / 2,
          largura,
          altura,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      terminar({ jpeg: await emJpeg(canvas), largura: canvas.width, altura: canvas.height, quando: agora(), origem: 'camera' });
    };

    janela.append(
      quadro,
      el(
        'div',
        { class: 'comandos' },
        el('p', {}, 'Encaixe a foto antiga na parede e aperte.'),
        el('label', { class: 'forca' }, 'Foto antiga', forca),
        el(
          'div',
          { class: 'linha' },
          el('button', { type: 'button', class: 'ligacao', click: () => terminar('galeria') }, 'Usar a galeria'),
          el('button', { type: 'button', class: 'disparo', 'aria-label': 'Fotografar', click: () => void disparar() }),
          el('button', { type: 'button', class: 'ligacao', click: () => terminar() }, 'Cancelar'),
        ),
      ),
    );
    janela.addEventListener('close', () => {
      for (const trilha of fluxo.getTracks()) trilha.stop();
      janela.remove();
      pronto(resposta);
    });
    addEventListener('hashchange', () => janela.close(), { once: true });
    document.body.append(janela);
    janela.showModal();
  });
}
