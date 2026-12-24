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
