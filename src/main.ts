import '@fontsource-variable/hanken-grotesk/wght.css';
import '@fontsource-variable/shantell-sans/wght.css';
import { enderecoDoExemplo } from './exemplo';
import { criarComparador } from './ui/comparador';
import { el, semMovimento } from './ui/el';
import { abrirEntrada } from './ui/entrada';
import { abrirSaida, soltarNaSaida } from './ui/saida';

const telas = ['inicio', 'entrada', 'saida'] as const;
const tela = (id: (typeof telas)[number]) => document.getElementById(id)!;

function montarVitrine() {
  const porta = { x: 0.27, y: 0.86 };
  const comparador = criarComparador(
    { endereco: enderecoDoExemplo('porta', 'entrada'), data: '03/02/2025' },
    { endereco: enderecoDoExemplo('porta', 'saida'), data: '18/12/2026' },
    { proporcao: 1760 / 1328, marca: porta, nome: 'a porta do quarto' },
  );
  // A história em uma foto: a cobrança chega, a foto antiga mostra que o estrago já existia, e a fita responde.
  comparador.elemento.append(
    el(
      'div',
      { class: 'cobranca' },
      el('p', {}, 'Cobrança da imobiliária'),
      el('p', {}, 'Porta danificada'),
      el('strong', {}, 'R$ 258,00'),
      el('span', { class: 'fita colada' }, 'Já tava assim'),
    ),
  );
  const vitrine = document.getElementById('vitrine')!;
  vitrine.append(comparador.elemento);

  // Para logo depois do estrago: do lado da entrada ele aparece inteiro.
  const alvo = 42;
  if (semMovimento.matches) return comparador.ir(alvo);
  comparador.ir(0);
  const imagens = [...vitrine.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined));
  void Promise.all(imagens).then(() => {
    vitrine.classList.add('animar');
    comparador.passear([
      { ate: 0, em: 1500 },
      { ate: 100, em: 1500 },
      { ate: 100, em: 700 },
      { ate: alvo, em: 1100 },
    ]);
  });
}

function mostrar() {
  const pedido = location.hash.slice(1);
  const qual = pedido === 'exemplo' ? 'saida' : pedido === 'entrada' || pedido === 'saida' ? pedido : 'inicio';
  for (const id of telas) tela(id).hidden = id !== qual;
  document.body.dataset.tela = qual;
  scrollTo(0, 0);
  if (qual === 'entrada') void abrirEntrada(tela('entrada'));
  if (qual === 'saida') void abrirSaida(tela('saida'), pedido === 'exemplo');
}

addEventListener('hashchange', mostrar);
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  if (document.body.dataset.tela === 'saida') void soltarNaSaida(e.dataTransfer?.files[0]);
});

montarVitrine();
mostrar();

// Quem monta o PDF pesa mais que a página inteira. Vem depois da primeira tela, e daí em diante tudo funciona sem internet.
addEventListener('load', () => setTimeout(() => void import('./dados/pdf'), 200));
