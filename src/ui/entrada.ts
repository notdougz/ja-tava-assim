import { agora, legenda } from '../dados/datas';
import { ErroDeFoto, prepararFoto } from '../dados/foto';
import { buscar, esquecer, guardar } from '../dados/guardar';
import { COMODOS, type Item, type Vistoria } from '../dados/tipos';
import { criarCirculo } from './comparador';
import { avisar, el, enderecoDe } from './el';
import { entregar } from './entregar';

const LIMITE = 80;

let vistoria: Vistoria = { endereco: '', itens: [] };
let comodosExtras: string[] = [];
let raiz: HTMLElement;
let espera: number | undefined;
let avisouQueNaoGuarda = false;

/** Guarda logo depois da última mudança, sem gravar a cada letra digitada. */
function anotar() {
  clearTimeout(espera);
  espera = window.setTimeout(() => {
    guardar('entrada', vistoria)
      .then(() => navigator.storage?.persist?.())
      .catch(() => {
        if (avisouQueNaoGuarda) return;
        avisouQueNaoGuarda = true;
        avisar('Este navegador não deixa guardar o rascunho. Faça o PDF antes de fechar a página.');
      });
  }, 350);
}

export async function abrirEntrada(onde: HTMLElement) {
  raiz = onde;
  const guardada = await buscar('entrada').catch(() => undefined);
  if (guardada?.itens) vistoria = guardada;
  desenhar();
}

async function receber(comodo: string, arquivos: File[]) {
  const cabem = arquivos.slice(0, LIMITE - vistoria.itens.length);
  if (cabem.length < arquivos.length) avisar(`Cabem ${LIMITE} fotos por PDF, para ele caber em um e-mail.`);
  raiz.classList.add('trabalhando');
  let primeira: string | undefined;
  for (const arquivo of cabem) {
    try {
      const item: Item = { id: crypto.randomUUID(), comodo, nota: '', entrada: await prepararFoto(arquivo) };
      // As fotos do mesmo cômodo ficam juntas, na ordem em que os cômodos apareceram.
      const ultima = vistoria.itens.findLastIndex((i) => i.comodo === comodo);
      vistoria.itens.splice(ultima < 0 ? vistoria.itens.length : ultima + 1, 0, item);
      primeira ??= item.id;
    } catch (e) {
      avisar(e instanceof ErroDeFoto ? e.message : 'Não consegui usar uma das fotos.');
    }
  }
  raiz.classList.remove('trabalhando');
  anotar();
  desenhar();
  if (primeira) raiz.querySelector(`[data-id="${primeira}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function botaoDoComodo(nome: string) {
  const quantas = vistoria.itens.filter((i) => i.comodo === nome).length;
  const entrada = el('input', { type: 'file', accept: 'image/*', multiple: true, class: 'so-leitor' });
  entrada.addEventListener('change', () => {
    void receber(nome, [...(entrada.files ?? [])]);
    entrada.value = '';
  });
  return el('label', { class: 'fita comodo' }, entrada, nome, quantas > 0 && el('span', { class: 'conta' }, String(quantas)));
}

function outroComodo() {
  const campo = el('input', { type: 'text', maxlength: '30', placeholder: 'Outro cômodo', 'aria-label': 'Nome de outro cômodo' });
  return el(
    'form',
    {
      class: 'outro',
      submit: (e: SubmitEvent) => {
        e.preventDefault();
        const nome = campo.value.trim();
        if (nome && ![...COMODOS, ...comodosExtras].includes(nome)) comodosExtras.push(nome);
        desenhar();
      },
    },
    campo,
    el('button', { type: 'submit', class: 'ligacao' }, 'Criar'),
  );
}

/** Tocar no defeito põe o círculo. Tocar de novo no mesmo lugar tira. */
function fotoMarcavel(item: Item) {
  const moldura = el('button', {
    type: 'button',
    class: 'moldura',
    'aria-label': item.marca ? 'Mudar o lugar do círculo' : 'Circular o defeito na foto',
  });
  const imagem = el('img', { src: enderecoDe(item.entrada.jpeg), alt: item.nota || `Foto de ${item.comodo}` });
  imagem.style.aspectRatio = String(item.entrada.largura / item.entrada.altura);
  const redesenhar = () => {
    moldura.replaceChildren(imagem);
    if (item.marca) moldura.append(criarCirculo(item.marca));
    else moldura.append(el('span', { class: 'dica' }, 'Toque no defeito'));
  };
  moldura.addEventListener('click', (e) => {
    const lugar = imagem.getBoundingClientRect();
    // Pelo teclado não existe ponto: o círculo começa no meio.
    const x = e.detail === 0 ? 0.5 : (e.clientX - lugar.left) / lugar.width;
    const y = e.detail === 0 ? 0.5 : (e.clientY - lugar.top) / lugar.height;
    const perto = item.marca && Math.hypot(item.marca.x - x, item.marca.y - y) < 0.09;
    if (perto) delete item.marca;
    else item.marca = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
    anotar();
    redesenhar();
  });
  redesenhar();
  return moldura;
}

/** Foto que passou por aplicativo de conversa perde a data. Quem lembra o dia pode dizer, e o PDF conta que foi informado. */
function perguntarData(item: Item, dataEscrita: HTMLElement) {
  const hoje = agora().slice(0, 10);
  const campo = el('input', { type: 'date', max: hoje });
  if (item.entrada.origem === 'pessoa') campo.value = item.entrada.quando.slice(0, 10);
  const incluida = agora();
  campo.addEventListener('change', () => {
    const vale = campo.value !== '' && campo.value <= hoje;
    item.entrada.origem = vale ? 'pessoa' : 'agora';
    item.entrada.quando = vale ? `${campo.value}T00:00` : incluida;
    dataEscrita.textContent = legenda(item.entrada);
    anotar();
  });
  return el('label', { class: 'sabe' }, 'Lembra o dia?', campo);
}

function cartao(item: Item) {
  const nota = el('textarea', {
    rows: '2',
    maxlength: '240',
    placeholder: 'O que já está assim? Ex.: mancha perto da tomada',
    'aria-label': `O que já está assim em ${item.comodo}`,
  });
  nota.value = item.nota;
  nota.addEventListener('input', () => {
    item.nota = nota.value;
    anotar();
  });
  const dataEscrita = el('span', {}, legenda(item.entrada));
  const cartaz = el(
    'article',
    { class: 'foto', 'data-id': item.id },
    fotoMarcavel(item),
    nota,
    el(
      'p',
      { class: 'data' },
      dataEscrita,
      el(
        'button',
        {
          type: 'button',
          class: 'ligacao',
          click: () => {
            const lugar = vistoria.itens.indexOf(item);
            vistoria.itens.splice(lugar, 1);
            anotar();
            desenhar();
          },
        },
        'Tirar',
      ),
    ),
    item.entrada.origem !== 'camera' && perguntarData(item, dataEscrita),
  );
  return cartaz;
}

function desenhar() {
  const { itens } = vistoria;
  const endereco = el('input', {
    type: 'text',
    id: 'endereco',
    maxlength: '120',
    autocomplete: 'street-address',
    placeholder: 'Rua, número e apartamento',
  });
  endereco.value = vistoria.endereco;
  endereco.addEventListener('input', () => {
    vistoria.endereco = endereco.value.trim();
    anotar();
  });

  const comodos = [...new Set([...COMODOS, ...comodosExtras, ...itens.map((i) => i.comodo)])];
  const grupos = [...new Set(itens.map((i) => i.comodo))];

  raiz.replaceChildren(
    el(
      'div',
      { class: 'cabeca' },
      el('h1', {}, 'Vistoria de entrada'),
      el('label', { class: 'endereco', for: 'endereco' }, 'Endereço do imóvel', endereco),
    ),
    el(
      'div',
      { class: 'comodos' },
      el('h2', {}, 'Toque no cômodo e fotografe'),
      el('div', { class: 'fitas' }, ...comodos.map(botaoDoComodo), outroComodo()),
      itens.length === 0 &&
        el(
          'p',
          { class: 'conselho' },
          'Comece pela sala. Primeiro a parede inteira, depois chegue perto de cada mancha, risco ou coisa quebrada. Pode usar fotos que já estão no celular. No fim, tudo vira um PDF que fica com você.',
        ),
    ),
    ...grupos.map((nome) =>
      el(
        'section',
        { class: 'grupo' },
        el('h2', {}, nome),
        el('div', { class: 'fotos' }, ...itens.filter((i) => i.comodo === nome).map(cartao)),
      ),
    ),
  );

  if (itens.length > 0) {
    const fazer = el('button', { type: 'button', class: 'botao' }, 'Fazer o PDF');
    fazer.addEventListener('click', () => {
      fazer.disabled = true;
      entregar(vistoria, 'entrada')
        .catch(() => avisar('Não consegui montar o PDF. Tire a última foto e tente de novo.'))
        .finally(() => (fazer.disabled = false));
    });
    raiz.append(
      el(
        'div',
        { class: 'barra' },
        el(
          'p',
          {},
          el('strong', {}, `${itens.length} ${itens.length === 1 ? 'foto' : 'fotos'}`),
          ' Rascunho guardado neste aparelho. ',
          el(
            'button',
            {
              type: 'button',
              class: 'ligacao',
              click: () => {
                const copia = vistoria;
                vistoria = { endereco: '', itens: [] };
                void esquecer('entrada').catch(() => undefined);
                desenhar();
                desfazer(copia);
              },
            },
            'Apagar tudo',
          ),
        ),
        fazer,
      ),
    );
  }
}

/** Apagar não pergunta antes, mas dá para voltar atrás. */
function desfazer(copia: Vistoria) {
  const onde = document.getElementById('avisos')!;
  const recado = el(
    'p',
    { class: 'recado' },
    'Rascunho apagado. ',
    el(
      'button',
      {
        type: 'button',
        class: 'ligacao',
        click: () => {
          vistoria = copia;
          anotar();
          desenhar();
          recado.remove();
        },
      },
      'Desfazer',
    ),
  );
  onde.replaceChildren(recado);
  setTimeout(() => recado.remove(), 9000);
}
