import { el } from './el';

interface Lado {
  endereco: string;
  data: string;
}

export interface Comparador {
  elemento: HTMLElement;
  ir(corte: number): void;
  /** Passa a linha de um lado ao outro e para no corte pedido. */
  passear(ate: number): void;
}

/** As duas fotos no mesmo quadro, com uma linha que a pessoa arrasta. À esquerda a entrada, à direita a saída. */
export function criarComparador(
  entrada: Lado,
  saida: Lado,
  { proporcao, marca, nome }: { proporcao: number; marca?: { x: number; y: number } | undefined; nome: string },
): Comparador {
  const controle = el('input', {
    type: 'range',
    min: '0',
    max: '100',
    step: '0.1',
    value: '50',
    'aria-label': `Arraste para comparar ${nome}`,
  });
  const elemento = el(
    'div',
    { class: 'comparador' },
    el('img', { src: entrada.endereco, alt: `${nome} na entrada`, draggable: 'false' }),
    el('img', { class: 'depois', src: saida.endereco, alt: `${nome} na saída`, draggable: 'false' }),
    marca && criarCirculo(marca),
    el('span', { class: 'alca', 'aria-hidden': 'true' }),
    el('span', { class: 'etiqueta esquerda' }, `Entrada, ${entrada.data}`),
    el('span', { class: 'etiqueta direita' }, `Saída, ${saida.data}`),
    controle,
  );
  elemento.style.aspectRatio = String(proporcao);
  // A alça desce quando o defeito está no meio da foto, para não tampar.
  if (marca && marca.y > 0.22 && marca.y < 0.68) elemento.style.setProperty('--alca', '80%');

  let passeio: number | undefined;
  const ir = (corte: number) => {
    controle.value = String(corte);
    elemento.style.setProperty('--corte', `${corte}%`);
    elemento.classList.toggle('so-entrada', corte > 76);
    elemento.classList.toggle('so-saida', corte < 24);
  };
  const parar = () => {
    if (passeio !== undefined) cancelAnimationFrame(passeio);
    passeio = undefined;
  };
  // O dedo e o mouse arrastam a foto inteira. O controle invisível fica para o teclado e o leitor de tela.
  const seguir = (e: PointerEvent) => {
    const lugar = elemento.getBoundingClientRect();
    ir(Math.min(100, Math.max(0, ((e.clientX - lugar.left) / lugar.width) * 100)));
  };
  elemento.addEventListener('pointerdown', (e) => {
    parar();
    elemento.setPointerCapture(e.pointerId);
    seguir(e);
  });
  elemento.addEventListener('pointermove', (e) => {
    if (elemento.hasPointerCapture(e.pointerId)) seguir(e);
  });
  controle.addEventListener('input', () => {
    parar();
    ir(Number(controle.value));
  });
  ir(50);

  return {
    elemento,
    ir,
    passear(ate) {
      parar();
      const inicio = performance.now();
      const duracao = 2600;
      const andar = (agora: number) => {
        const t = Math.min(1, (agora - inicio) / duracao);
        const suave = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        ir(96 + (ate - 96) * suave);
        passeio = t < 1 ? requestAnimationFrame(andar) : undefined;
      };
      ir(96);
      passeio = requestAnimationFrame(andar);
    },
  };
}

/** O círculo de caneta em volta do defeito. */
export function criarCirculo({ x, y }: { x: number; y: number }): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'circulo');
  svg.setAttribute('viewBox', '0 0 100 78');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.left = `${x * 100}%`;
  svg.style.top = `${y * 100}%`;
  const traco = document.createElementNS(NS, 'path');
  traco.setAttribute('d', 'M58 6C30 1 5 16 5 39c0 21 22 33 48 32 25-1 43-14 42-34C94 17 74 4 44 8');
  traco.setAttribute('pathLength', '1');
  svg.append(traco);
  return svg;
}
