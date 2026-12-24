type Filho = Node | string | undefined | false;

/** Cria um elemento com atributos e filhos. Texto entra sempre como texto, nunca como HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  nome: K,
  atributos: Record<string, string | boolean | undefined | ((e: never) => void)> = {},
  ...filhos: Filho[]
): HTMLElementTagNameMap[K] {
  const elemento = document.createElement(nome);
  for (const [chave, valor] of Object.entries(atributos)) {
    if (typeof valor === 'function') elemento.addEventListener(chave, valor as EventListener);
    else if (valor === true) elemento.setAttribute(chave, '');
    else if (typeof valor === 'string') elemento.setAttribute(chave, valor);
  }
  elemento.append(...filhos.filter((f): f is Node | string => Boolean(f)));
  return elemento;
}

const enderecos = new WeakMap<Blob, string>();

/** Endereço local da foto, criado uma vez só. */
export function enderecoDe(blob: Blob): string {
  let endereco = enderecos.get(blob);
  if (!endereco) {
    endereco = URL.createObjectURL(blob);
    enderecos.set(blob, endereco);
  }
  return endereco;
}

export function avisar(texto: string) {
  const onde = document.getElementById('avisos')!;
  const recado = el('p', { class: 'recado' }, texto);
  onde.replaceChildren(recado);
  setTimeout(() => recado.remove(), 6000);
}

export const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
