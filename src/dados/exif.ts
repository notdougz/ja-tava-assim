/** Lê só a data em que a câmera tirou a foto. O resto (lugar, aparelho) nem é olhado, e some quando a foto é regravada. */
export function dataDaCamera(arquivo: ArrayBuffer): string | undefined {
  const dados = new DataView(arquivo);
  if (dados.byteLength < 4 || dados.getUint16(0) !== 0xffd8) return undefined;
  let i = 2;
  while (i + 4 < dados.byteLength && dados.getUint8(i) === 0xff) {
    const tipo = dados.getUint8(i + 1);
    const tamanho = dados.getUint16(i + 2);
    if (tipo === 0xe1 && i + 10 < dados.byteLength && dados.getUint32(i + 4) === 0x45786966) return lerTiff(dados, i + 10);
    if (tipo === 0xda || tamanho < 2) return undefined;
    i += 2 + tamanho;
  }
  return undefined;
}

function lerTiff(dados: DataView, base: number): string | undefined {
  try {
    const pequeno = dados.getUint16(base) === 0x4949;
    const curto = (p: number) => dados.getUint16(base + p, pequeno);
    const longo = (p: number) => dados.getUint32(base + p, pequeno);

    const procurar = (inicio: number, etiqueta: number): number | undefined => {
      const quantas = curto(inicio);
      for (let n = 0; n < quantas; n++) {
        const entrada = inicio + 2 + n * 12;
        if (curto(entrada) === etiqueta) return entrada;
      }
      return undefined;
    };

    const ponteiro = procurar(longo(4), 0x8769);
    if (ponteiro === undefined) return undefined;
    const original = procurar(longo(ponteiro + 8), 0x9003);
    if (original === undefined) return undefined;
    let texto = '';
    const onde = base + longo(original + 8);
    for (let n = 0; n < 19; n++) texto += String.fromCharCode(dados.getUint8(onde + n));
    const [, ano, mes, dia, hora, minuto] = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):\d{2}$/.exec(texto) ?? [];
    return ano && Number(ano) > 1990 ? `${ano}-${mes}-${dia}T${hora}:${minuto}` : undefined;
  } catch {
    // Etiqueta apontando para fora do arquivo: foto sem data.
    return undefined;
  }
}
