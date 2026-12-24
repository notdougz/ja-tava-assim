import { agora, fotosDe } from '../dados/datas';
import type { Vistoria } from '../dados/tipos';
import { avisar, el } from './el';

function baixar(arquivo: File) {
  const endereco = URL.createObjectURL(arquivo);
  const link = el('a', { href: endereco, download: arquivo.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
}

const tamanho = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB`;

/** Monta o PDF e mostra o que fazer com ele. A parte que protege a pessoa é mandar no mesmo dia. */
export async function entregar(vistoria: Vistoria, tipo: 'entrada' | 'saida') {
  const { gerarPdf } = await import('../dados/pdf');
  const pdf = await gerarPdf(vistoria);
  const arquivo = new File([pdf as BlobPart], `vistoria-de-${tipo}-${agora().slice(0, 10)}.pdf`, { type: 'application/pdf' });
  const daEntrada = tipo === 'entrada';
  const onde = vistoria.endereco ? ` do imóvel ${vistoria.endereco}` : ' do imóvel';
  const faltam = vistoria.itens.filter((i) => !i.saida).map((i) => i.comodo);
  const comparados = vistoria.itens.length - faltam.length;
  const semResposta = vistoria.itens.filter((i) => i.saida && !i.veredito).map((i) => i.comodo);
  const pendencias = [
    !vistoria.endereco && 'Está sem o endereço.',
    !daEntrada && faltam.length > 0 && `Ficou sem foto nova: ${faltam.join(', ')}.`,
    !daEntrada && semResposta.length > 0 && `Ficou sem dizer o que aconteceu: ${semResposta.join(', ')}.`,
  ].filter(Boolean);
  const oQueTem = daEntrada
    ? `${vistoria.itens.length} ${vistoria.itens.length === 1 ? 'foto' : 'fotos'}, ${tamanho(arquivo.size)}.`
    : `${comparados} ${comparados === 1 ? 'comparação' : 'comparações'}, ${tamanho(arquivo.size)}.`;
  const recado = daEntrada
    ? `Olá. Segue em anexo a minha vistoria de entrada${onde}, com ${fotosDe(vistoria.itens.map((i) => i.entrada))}. Peço que confirmem o recebimento e juntem ao contrato.`
    : `Olá. Segue em anexo a minha vistoria de saída${onde}, com as fotos da entrada e da saída lado a lado. Peço que confirmem o recebimento.`;

  const janela = el('dialog', { class: 'entrega', 'aria-labelledby': 'entrega-titulo' });
  const fechar = () => janela.close();
  const podeMandar = navigator.canShare?.({ files: [arquivo] }) ?? false;

  const copiar = el('button', { type: 'button', class: 'ligacao', click: () => void copiarRecado() }, 'Copiar o texto do e-mail');
  const copiarRecado = async () => {
    try {
      await navigator.clipboard.writeText(recado);
      copiar.textContent = 'Texto copiado';
    } catch {
      avisar('O navegador não deixou copiar. Selecione o texto e copie na mão.');
    }
  };

  janela.append(
    el('h2', { id: 'entrega-titulo' }, 'Seu PDF está pronto'),
    el('p', {}, oQueTem),
    ...(pendencias.length > 0 ? [el('p', { class: 'pendencias' }, pendencias.join(' '))] : []),
    el(
      'div',
      { class: 'portas' },
      podeMandar &&
        el(
          'button',
          {
            type: 'button',
            class: 'botao',
            click: () => {
              // Se a pessoa desistir na tela de envio, o navegador reclama. Não é erro.
              navigator.share({ files: [arquivo], title: 'Vistoria', text: recado }).catch(() => undefined);
            },
          },
          'Mandar agora',
        ),
      el('button', { type: 'button', class: podeMandar ? 'botao claro' : 'botao', click: () => baixar(arquivo) }, 'Baixar o PDF'),
    ),
    el(
      'ol',
      { class: 'depois-do-pdf' },
      el(
        'li',
        {},
        el('strong', {}, 'Mande hoje, por e-mail.'),
        daEntrada
          ? ' O contrato costuma dar poucos dias para reclamar da vistoria, e a data do e-mail é a sua prova.'
          : ' Mande antes de entregar a chave, para ninguém dizer que não viu.',
      ),
      daEntrada &&
        el('li', {}, el('strong', {}, 'Guarde o arquivo.'), ' Na saída, é ele que você solta aqui para as fotos voltarem.'),
    ),
    el('blockquote', {}, recado),
    el('div', { class: 'pe' }, copiar, el('button', { type: 'button', class: 'ligacao', click: fechar }, 'Fechar')),
  );
  addEventListener('hashchange', fechar);
  janela.addEventListener('close', () => {
    removeEventListener('hashchange', fechar);
    janela.remove();
  });
  janela.addEventListener('click', (e) => {
    if (e.target === janela) fechar();
  });
  document.body.append(janela);
  janela.showModal();
}
