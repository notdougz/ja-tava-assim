import type { Imagem } from './tipos';

const dois = (n: number) => String(n).padStart(2, '0');

/** Hora do aparelho, sem fuso: é a que a pessoa vê no relógio. */
export const agora = (d = new Date()) =>
  `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;

export const dia = (quando: string) => quando.slice(0, 10).split('-').reverse().join('/');

export const diaEHora = (quando: string) => `${dia(quando)} às ${quando.slice(11, 16)}`;

/** "03/02/2025" quando todas são do mesmo dia, ou "03/02/2025 a 05/02/2025". */
export function periodo(datas: string[]): string {
  const dias = [...new Set(datas.map((d) => d.slice(0, 10)))].sort();
  if (dias.length === 0) return '';
  return dias.length === 1 ? dia(dias[0]!) : `${dia(dias[0]!)} a ${dia(dias.at(-1)!)}`;
}

const semData = (i: Imagem) => i.origem === 'agora';
const fotos = (n: number) => `${n} ${n === 1 ? 'foto' : 'fotos'}`;

/** O que se escreve embaixo da foto. Sem data de verdade, a frase diz isso. */
export function legenda({ quando, origem }: Imagem): string {
  if (origem === 'camera') return diaEHora(quando);
  return origem === 'pessoa' ? `${dia(quando)}, data informada` : `sem data, incluída em ${diaEHora(quando)}`;
}

/** Para as etiquetas curtas em cima da foto. */
export const diaDa = (i: Imagem) => (semData(i) ? 'sem data' : dia(i.quando));

/** "3 fotos de 03/02/2025 e 1 foto sem data, incluída em 24/12/2026" */
export function fotosDe(imagens: Imagem[]): string {
  const [com, sem] = [imagens.filter((i) => !semData(i)), imagens.filter(semData)];
  return [
    com.length > 0 && `${fotos(com.length)} de ${periodo(com.map((i) => i.quando))}`,
    sem.length > 0 &&
      `${fotos(sem.length)} sem data, ${sem.length === 1 ? 'incluída' : 'incluídas'} em ${periodo(sem.map((i) => i.quando))}`,
  ]
    .filter(Boolean)
    .join(' e ');
}
