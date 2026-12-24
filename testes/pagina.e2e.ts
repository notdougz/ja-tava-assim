import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const semRolarParaOLado = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

/** Aperta "Fazer o PDF" e devolve o arquivo que a pessoa baixaria. */
async function fazerPdf(page: Page, tela: 'entrada' | 'saida') {
  await page.locator(`#${tela}`).getByRole('button', { name: 'Fazer o PDF' }).click();
  const [arquivo] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar o PDF' }).click(),
  ]);
  const pdf = await readFile(await arquivo.path());
  await page.getByRole('button', { name: 'Fechar' }).click();
  return pdf;
}

test('da entrada até a saída, sem internet: as fotos não saem do aparelho', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(`${r.method()} ${r.url()}`));
  await context.setOffline(true);

  await page.getByRole('link', { name: 'Estou entrando' }).click();
  await page.getByLabel('Endereço do imóvel').fill('Rua das Mangueiras, 120');
  await page.getByLabel('Sala', { exact: true }).setInputFiles('testes/arquivos/entrada.jpg');
  const foto = page.locator('.foto');
  await expect(foto).toContainText('03/02/2025 às 14:32');
  await foto.getByRole('button', { name: 'Circular o defeito na foto' }).click({ position: { x: 120, y: 90 } });
  await expect(foto.locator('.circulo')).toBeVisible();
  await foto.getByRole('textbox').fill('Mancha na parede');
  const entrada = await fazerPdf(page, 'entrada');

  await page.evaluate(() => (location.hash = '#saida'));
  await page.setInputFiles('#pdf', { name: 'entrada.pdf', mimeType: 'application/pdf', buffer: entrada });
  await expect(page.locator('.par')).toContainText('Mancha na parede');
  await expect(page.locator('.par')).toContainText('Entrada, 03/02/2025');
  // Sem foto nova não existe comparação, então não existe PDF de saída.
  await expect(page.locator('#saida').getByRole('button', { name: 'Fazer o PDF' })).toBeDisabled();

  await page.evaluate(() => {
    // Sem câmera neste teste: o botão cai na escolha de arquivo.
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
  });
  const [escolha] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Fotografar igual' }).click(),
  ]);
  await escolha.setFiles('testes/arquivos/saida.jpg');
  await expect(page.locator('.par')).toContainText('Saída, 18/12/2026');
  await page.getByRole('radio', { name: 'Já tava assim' }).check();
  await expect(page.locator('.barra:visible')).toContainText('1 de 1 comparadas');
  const saida = await fazerPdf(page, 'saida');
  expect(saida.subarray(0, 5).toString()).toBe('%PDF-');

  expect(pedidos.filter((p) => !/ (blob|data):/.test(p))).toEqual([]);
});

test('fechou a página no meio da mudança: o rascunho continua lá', async ({ page }) => {
  await page.goto('/#entrada');
  await page.getByLabel('Quarto', { exact: true }).setInputFiles('testes/arquivos/entrada.jpg');
  await page.locator('.foto').getByRole('textbox').fill('Porta riscada');
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.locator('.foto').getByRole('textbox')).toHaveValue('Porta riscada');

  await page.getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.locator('.foto')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.locator('.foto')).toHaveCount(1);
});

test('foto sem data: a pessoa pode dizer o dia', async ({ page }) => {
  await page.goto('/#entrada');
  await page.getByLabel('Sala', { exact: true }).setInputFiles('public/exemplo/sala-entrada.jpg');
  await expect(page.locator('.foto')).toContainText('sem data, incluída em');
  await page.getByLabel('Lembra o dia?').fill('2025-02-03');
  await expect(page.locator('.foto')).toContainText('03/02/2025, data informada');
  await page.getByRole('button', { name: 'Fazer o PDF' }).click();
  await expect(page.getByRole('dialog')).toContainText('com 1 foto de 03/02/2025');
  await page.evaluate(() => (location.hash = ''));
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('o exemplo abre pronto e a linha anda com o dedo e com o teclado', async ({ page }) => {
  await page.goto('/#exemplo');
  await expect(page.locator('.par .comparador')).toHaveCount(4);
  expect(await semRolarParaOLado(page)).toBe(true);

  const comparador = page.locator('.par .comparador').first();
  const corte = () => comparador.evaluate((e) => parseFloat(e.style.getPropertyValue('--corte')));
  const lugar = (await comparador.boundingBox())!;
  await page.mouse.click(lugar.x + lugar.width * 0.8, lugar.y + 80);
  expect(await corte()).toBeCloseTo(80, 0);
  await comparador.getByRole('slider').press('Home');
  expect(await corte()).toBe(0);
});

test('PDF de outro lugar recebe uma saída clara', async ({ page }) => {
  await page.goto('/#saida');
  await page.setInputFiles('#pdf', { name: 'conta.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 oi') });
  await expect(page.locator('#avisos')).toContainText('PDF');
  await expect(page.getByText('Solte aqui o PDF da entrada')).toBeVisible();
  expect(await semRolarParaOLado(page)).toBe(true);
});
