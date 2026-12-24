import { diaDa } from '../dados/datas';
import { ErroDeFoto, prepararFoto } from '../dados/foto';
import { buscar, esquecer, guardar } from '../dados/guardar';
import { VEREDITOS, type Item, type Veredito, type Vistoria } from '../dados/tipos';
import { carregarExemplo } from '../exemplo';
import { fotografarIgual, temCamera } from './camera';
import { criarCirculo, criarComparador } from './comparador';
import { avisar, el, enderecoDe } from './el';
import { entregar } from './entregar';

let vistoria: Vistoria | undefined;
let deExemplo = false;
let raiz: HTMLElement;

const anotar = () => {
  if (vistoria && !deExemplo) void guardar('saida', vistoria).catch(() => undefined);
};

export async function abrirSaida(onde: HTMLElement, exemplo = false) {
  raiz = onde;
  if (exemplo) {
    raiz.replaceChildren(el('p', { class: 'carregando' }, 'Abrindo o apartamento de exemplo.'));
    try {
      vistoria = await carregarExemplo();
      deExemplo = true;
    } catch {
      vistoria = undefined;
      avisar('O exemplo não carregou. Tente de novo.');
    }
  } else if (deExemplo || !vistoria) {
    deExemplo = false;
    vistoria = await buscar('saida').catch(() => undefined);
  }
  desenhar();
}

async function receberPdf(arquivo: File | undefined) {
  if (!arquivo) return;
  raiz.classList.add('trabalhando');
  const { ErroDePdf, lerPdf } = await import('../dados/pdf');
  try {
    vistoria = await lerPdf(await arquivo.arrayBuffer());
    deExemplo = false;
    anotar();
    desenhar();
  } catch (e) {
    avisar(e instanceof ErroDePdf ? e.message : 'Não consegui ler este PDF. Procure a cópia que você mandou por e-mail.');
  } finally {
    raiz.classList.remove('trabalhando');
  }
}

async function desenharPorta() {
  const rascunho = await buscar('entrada').catch(() => undefined);
  const entrada = el('input', { type: 'file', id: 'pdf', accept: 'application/pdf,.pdf', class: 'so-leitor' });
  entrada.addEventListener('change', () => void receberPdf(entrada.files?.[0]));
  const quantas = rascunho?.itens.length ?? 0;
  raiz.replaceChildren(
    el('div', { class: 'cabeca' }, el('h1', {}, 'Vistoria de saída')),
    el(
      'div',
      { class: 'solte' },
      el('p', { class: 'grande' }, 'Abra aqui o PDF da entrada'),
      el(
        'p',
        {},
        'É o que você mandou para a imobiliária por e-mail. As fotos daquele dia voltam, e você tira as novas no mesmo ângulo.',
      ),
      entrada,
      el('label', { class: 'botao', for: 'pdf' }, 'Escolher o PDF'),
      quantas > 0 &&
        el(
          'button',
          {
            type: 'button',
            class: 'botao claro',
            click: () => {
              vistoria = structuredClone(rascunho);
              deExemplo = false;
              anotar();
              desenhar();
            },
          },
          `Usar ${quantas === 1 ? 'a foto guardada' : `as ${quantas} fotos guardadas`} neste aparelho`,
        ),
    ),
    el(
      'div',
      { class: 'sem-pdf' },
      el('h2', {}, 'Não fez na entrada?'),
      el(
        'p',
        {},
        'Junte as fotos antigas do celular em ',
        el('a', { href: '#entrada' }, 'uma vistoria de entrada'),
        '. A data que a câmera gravou vai junto. Ou ',
        el('a', { href: '#exemplo' }, 'veja uma saída pronta'),
        '.',
      ),
    ),
  );
}

const nomeDe = (item: Item) => item.nota || item.comodo;

async function fotografar(item: Item) {
  if (temCamera() && matchMedia('(pointer: coarse)').matches) {
    const nova = await fotografarIgual(item.entrada, nomeDe(item));
    if (!nova) return;
    if (nova !== 'galeria') return usar(item, nova);
  }
  const entrada = el('input', { type: 'file', accept: 'image/*' });
  entrada.addEventListener('change', () => {
    const arquivo = entrada.files?.[0];
    if (!arquivo) return;
    prepararFoto(arquivo).then(
      (foto) => usar(item, foto),
      (e: unknown) => avisar(e instanceof ErroDeFoto ? e.message : 'Não consegui usar esta foto.'),
    );
  });
  entrada.click();
}

function usar(item: Item, foto: NonNullable<Item['saida']>) {
  item.saida = foto;
  delete item.veredito;
  anotar();
  desenhar();
  raiz.querySelector(`[data-id="${CSS.escape(item.id)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function parDeFotos(item: Item) {
  const cartaz = el('article', { class: 'par', 'data-id': item.id });
  const botao = (texto: string, classe: string) =>
    el('button', { type: 'button', class: classe, click: () => void fotografar(item) }, texto);

  if (!item.saida) {
    const foto = el('img', { src: enderecoDe(item.entrada.jpeg), alt: `${nomeDe(item)} na entrada` });
    foto.style.aspectRatio = String(item.entrada.largura / item.entrada.altura);
    const moldura = el('div', { class: 'moldura' }, foto, item.marca && criarCirculo(item.marca));
    moldura.append(el('span', { class: 'etiqueta esquerda' }, `Entrada, ${diaDa(item.entrada)}`));
    cartaz.append(
      moldura,
      el(
        'div',
        { class: 'fala' },
        el('h2', {}, item.comodo),
        item.nota && el('p', {}, item.nota),
        botao('Fotografar igual', 'botao'),
      ),
    );
    return cartaz;
  }

  const comparador = criarComparador(
    { endereco: enderecoDe(item.entrada.jpeg), data: diaDa(item.entrada) },
    { endereco: enderecoDe(item.saida.jpeg), data: diaDa(item.saida) },
    { proporcao: item.entrada.largura / item.entrada.altura, marca: item.marca, nome: nomeDe(item) },
  );
  if (item.marca) comparador.ir(item.marca.x * 100);

  const colada = el('span', { class: (item.marca?.x ?? 0) > 0.5 ? 'fita colada a-esquerda' : 'fita colada' });
  const colar = () => {
    colada.hidden = !item.veredito;
    if (!item.veredito) return;
    colada.textContent = VEREDITOS[item.veredito].nome;
    colada.dataset.veredito = item.veredito;
  };
  colar();
  comparador.elemento.append(colada);

  const opcoes = (Object.keys(VEREDITOS) as Veredito[]).map((v) => {
    const radio = el('input', { type: 'radio', name: `veredito-${item.id}`, value: v });
    radio.checked = item.veredito === v;
    radio.addEventListener('change', () => {
      item.veredito = v;
      colada.classList.remove('colando');
      void colada.offsetWidth;
      colada.classList.add('colando');
      colar();
      anotar();
      atualizarBarra();
    });
    return el('label', { class: 'fita opcao', 'data-veredito': v, title: VEREDITOS[v].explica }, radio, VEREDITOS[v].nome);
  });

  cartaz.append(
    comparador.elemento,
    el(
      'div',
      { class: 'fala' },
      el('h2', {}, item.comodo),
      item.nota && el('p', {}, item.nota),
      el('p', { class: 'pergunta', id: `pergunta-${item.id}` }, 'O que aconteceu aqui?'),
      el('div', { class: 'fitas', role: 'radiogroup', 'aria-labelledby': `pergunta-${item.id}` }, ...opcoes),
      botao('Trocar a foto da saída', 'ligacao'),
    ),
  );
  return cartaz;
}

function atualizarBarra() {
  const conta = raiz.querySelector('.barra strong');
  const fazer = raiz.querySelector<HTMLButtonElement>('.barra .botao');
  if (!conta || !fazer || !vistoria) return;
  const total = vistoria.itens.length;
  const fotografados = vistoria.itens.filter((i) => i.saida).length;
  const semFita = vistoria.itens.filter((i) => i.saida && !i.veredito).length;
  // Sem nenhuma foto nova, não existe comparação para mandar.
  fazer.disabled = fotografados === 0;
  if (fotografados < total) conta.textContent = `${fotografados} de ${total} fotografadas.`;
  else if (semFita > 0) conta.textContent = `Falta dizer o que aconteceu em ${semFita} ${semFita === 1 ? 'foto' : 'fotos'}.`;
  else conta.textContent = `${total} de ${total} comparadas.`;
}

function desenhar() {
  if (!vistoria) return void desenharPorta();
  const atual = vistoria;
  const fazer = el('button', { type: 'button', class: 'botao' }, 'Fazer o PDF');
  fazer.addEventListener('click', () => {
    fazer.disabled = true;
    entregar(atual, 'saida')
      .catch(() => avisar('Não consegui montar o PDF. Tente de novo.'))
      .finally(() => (fazer.disabled = false));
  });

  raiz.replaceChildren(
    el(
      'div',
      { class: 'cabeca' },
      el('h1', {}, 'Vistoria de saída'),
      el('p', {}, atual.endereco || 'Imóvel sem endereço', deExemplo && '. Apartamento inventado, para você ver como fica.'),
    ),
    ...atual.itens.map(parDeFotos),
    el(
      'div',
      { class: 'barra' },
      el(
        'p',
        {},
        el('strong', {}, ''),
        ' ',
        el(
          'button',
          {
            type: 'button',
            class: 'ligacao',
            click: () => {
              vistoria = undefined;
              if (deExemplo) location.hash = '#saida';
              else void esquecer('saida').catch(() => undefined);
              deExemplo = false;
              desenhar();
            },
          },
          deExemplo ? 'Usar o meu PDF' : 'Abrir outro PDF',
        ),
      ),
      fazer,
    ),
  );
  atualizarBarra();
}

/** Soltar um PDF em qualquer lugar da tela de saída. */
export const soltarNaSaida = (arquivo: File | undefined) => receberPdf(arquivo);
