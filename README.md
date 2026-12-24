# Já tava assim

Não pague por estrago que já estava lá. Fotografe o imóvel alugado no dia em que pegar a chave e, quando devolver, mostre o antes e o depois.

**[jatavaassim.techdoug.com](https://jatavaassim.techdoug.com)**, grátis e sem cadastro. As fotos não saem do seu aparelho.

![Duas fotos da mesma porta, com uma linha no meio: a da entrada, de 2025, e a da saída, de 2026. O descascado embaixo está circulado nas duas. Ao lado, a cobrança de R$ 258,00 por porta danificada, com uma fita azul colada em cima: "Já tava assim"](docs/tela.png)

## A dor

A pessoa devolve a chave e recebe a conta de um estrago que já estava lá quando ela entrou. Quase sempre existe foto, perdida entre milhares no celular, sem data à vista e sem par para comparar.

## Como funciona

1. **Na entrada**, você toca no cômodo, fotografa e circula o defeito. Sai um PDF com a data de cada foto, para mandar por e-mail à imobiliária no mesmo dia.
2. **Na saída**, você solta aquele mesmo PDF na página. As fotos estão dentro dele, por isso não precisa de login: elas voltam em qualquer aparelho. A câmera mostra a antiga transparente por cima, para repetir o ângulo.
3. Você arrasta a linha entre as duas fotos e cola uma fita: já tava assim, desgaste do uso ou vou consertar. Sai um segundo PDF, com tudo lado a lado.

Já mora no imóvel? Dá para montar a entrada hoje com as fotos antigas do celular. A data que a câmera gravou vai junto.

## O que ele não faz

**O PDF sozinho não prova a data.** Relógio de celular se acerta, arquivo se edita. O que dá força à vistoria é o e-mail enviado no dia, e por isso a página insiste nele.

Ele também não decide quem tem razão. A [Lei do Inquilinato](https://www.planalto.gov.br/ccivil_03/leis/l8245.htm), no artigo 23, inciso III, manda devolver o imóvel como foi recebido, menos o desgaste do uso normal. As fotos servem para essa conversa começar pelos fatos.

## Como a privacidade é garantida

- Não existe servidor. O site é um conjunto de arquivos prontos, e quem monta e lê o PDF é o navegador.
- A política de segurança da página (`connect-src 'self'`) faz o navegador recusar qualquer envio para outro endereço.
- A foto é regravada antes de entrar no PDF. O lugar e o modelo do aparelho, que a câmera esconde no arquivo, ficam de fora.
- [Um teste](testes/pagina.e2e.ts) desliga a internet, faz a vistoria da entrada até a saída e confere que nada foi pedido à rede.

## Rodar no seu computador

```bash
npm install
npm run dev
```

`npm test` testa os dados e o PDF. `npm run build` e depois `npm run e2e` abrem a página de verdade.

## Por dentro

- [`src/dados/pdf.ts`](src/dados/pdf.ts) escreve e lê o PDF, com a [pdf-lib](https://github.com/cantoo-scribe/pdf-lib). Cada foto entra uma vez só. Uma ficha escondida no arquivo diz onde está cada uma, e na saída elas voltam byte a byte iguais. O papel que você manda é também a cópia de segurança.
- [`src/dados/exif.ts`](src/dados/exif.ts) acha, dentro da foto, a data em que a câmera disparou.
- [`src/dados/guardar.ts`](src/dados/guardar.ts) guarda o rascunho no próprio navegador, para você poder fechar a página no meio da mudança.
- [`src/ui/camera.ts`](src/ui/camera.ts) é a câmera com a foto antiga por cima.
- [`src/ui/comparador.ts`](src/ui/comparador.ts) é a linha que separa o antes e o depois.

As fotos e o endereço do exemplo são inventados.

Achou um problema? [Abra uma issue](https://github.com/notdougz/ja-tava-assim/issues), sem mandar as suas fotos.

Licença MIT.
