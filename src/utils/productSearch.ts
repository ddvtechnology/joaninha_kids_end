import type { Product } from '../types';

/**
 * Normaliza texto removendo acentos, cedilha e espaços extras,
 * além de converter hifens entre letras (ex: "arco-íris") em espaço.
 */
export function normalizeSearchText(value: string | null | undefined): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/(?<=[a-z])-(?=[a-z])/g, ' ')
    .trim();
}

function stripLeadingZeros(value: string): string {
  return value.replace(/^0+/, '') || '0';
}

function expandProductNameAbbreviations(normalizedName: string): string {
  return normalizedName.replace(/(^|\s)conj\.?(?=\s|$)/g, '$1conjunto conj');
}

const LETTER_SIZES = new Set([
  'rn',
  'pp',
  'p',
  'm',
  'g',
  'gg',
  'xg',
  'xgg',
  'eg',
  'egg',
  'u',
  'un',
  'unico'
]);

function isSizeToken(token: string): boolean {
  return (
    LETTER_SIZES.has(token) ||
    /^\d{1,2}\+?$/.test(token) ||
    /^\d{1,2}-\d{1,2}$/.test(token)
  );
}

function splitWords(text: string): string[] {
  return text.split(/[\s,()/.-]+/).filter(Boolean);
}

/**
 * Verifica se um produto corresponde à pesquisa na tela de Vendas (/sales).
 * Não filtra por category nem gender para evitar falsos positivos ocultos,
 * mas suporta abreviações ("Conj." -> "Conjunto"), nome, tamanho, referência e marca.
 */
export function matchesSalesProductSearch(product: Product, rawQuery: string): boolean {
  const query = normalizeSearchText(rawQuery);
  if (!query) return true;

  const tokens = query.split(/\s+-\s+|\s+|,|\//).filter(Boolean);
  if (tokens.length === 0) return true;

  const rawName = normalizeSearchText(product.name);
  const name = expandProductNameAbbreviations(rawName);
  const nameWords = splitWords(name);
  const brand = normalizeSearchText(product.brand);
  const brandWords = splitWords(brand);
  const ref = normalizeSearchText(product.reference);
  const refNoZero = ref ? stripLeadingZeros(ref) : '';
  const size = normalizeSearchText(product.size);
  const sizeNoZero = size ? stripLeadingZeros(size) : '';

  if (tokens.length === 1) {
    const tok = tokens[0];
    const tokNoZero = stripLeadingZeros(tok);
    const sizeMatch = size === tok || (size !== '' && sizeNoZero === tokNoZero);

    if (tok.length === 1) {
      return (
        sizeMatch ||
        nameWords.some((w) => w.startsWith(tok)) ||
        ref.startsWith(tok)
      );
    }

    if (tok.length === 2) {
      return (
        sizeMatch ||
        nameWords.some((w) => w.startsWith(tok)) ||
        ref.includes(tok) ||
        (refNoZero !== '' && refNoZero.includes(tokNoZero))
      );
    }

    return (
      name.includes(tok) ||
      ref.includes(tok) ||
      (refNoZero !== '' && refNoZero.includes(tokNoZero)) ||
      sizeMatch ||
      brandWords.some((w) => w.startsWith(tok))
    );
  }

  return tokens.every((tok) => {
    const tokNoZero = stripLeadingZeros(tok);
    const sizeMatch = size === tok || (size !== '' && sizeNoZero === tokNoZero);

    if (isSizeToken(tok)) {
      if (/^\d{1,2}\+?$/.test(tok)) {
        return (
          sizeMatch ||
          nameWords.some((w) => w.startsWith(tok)) ||
          (tok.length >= 2 && ref.startsWith(tok))
        );
      }

      return (
        sizeMatch ||
        nameWords.some((w) => w.startsWith(tok)) ||
        (tok.length >= 2 && brandWords.some((w) => w.startsWith(tok)))
      );
    }

    return (
      name.includes(tok) ||
      ref.includes(tok) ||
      (refNoZero !== '' && refNoZero.includes(tokNoZero)) ||
      sizeMatch ||
      (tok.length >= 3 ? brand.includes(tok) : brandWords.some((w) => w.startsWith(tok)))
    );
  });
}

/**
 * Calcula pontuação de relevância para ordenar os resultados da pesquisa em /sales.
 */
function scoreSalesProductMatch(product: Product, rawQuery: string): number {
  const query = normalizeSearchText(rawQuery);
  if (!query) return 0;

  const tokens = query.split(/\s+-\s+|\s+|,|\//).filter(Boolean);
  const firstTok = tokens[0] || query;
  const lastTok = tokens[tokens.length - 1] || query;

  const rawName = normalizeSearchText(product.name);
  const name = expandProductNameAbbreviations(rawName);
  const nameWords = splitWords(name);
  const ref = normalizeSearchText(product.reference);
  const refNoZero = ref ? stripLeadingZeros(ref) : '';
  const size = normalizeSearchText(product.size);
  const sizeNoZero = size ? stripLeadingZeros(size) : '';

  let score = 0;

  // Referência exata
  if (ref && (ref === query || refNoZero === stripLeadingZeros(query))) {
    score += 100;
  }

  // Tamanho exato em busca de 1 termo
  if (
    tokens.length === 1 &&
    size &&
    (size === query || sizeNoZero === stripLeadingZeros(query)) &&
    isSizeToken(query)
  ) {
    score += 95;
  }

  // Todos os tokens casam em Nome, Tamanho ou Referência (sem depender de Marca)
  const allDirectMatch = tokens.every((tok) => {
    const tokNoZero = stripLeadingZeros(tok);
    const sizeMatch = size === tok || (size !== '' && sizeNoZero === tokNoZero);
    return (
      sizeMatch ||
      name.includes(tok) ||
      ref.includes(tok) ||
      (refNoZero !== '' && refNoZero.includes(tokNoZero))
    );
  });
  if (allDirectMatch) {
    score += 40;
  }

  // Bônus quando o último termo é um tamanho e o produto tem exatamente aquele tamanho
  if (tokens.length > 1 && isSizeToken(lastTok)) {
    const lastNoZero = stripLeadingZeros(lastTok);
    if (size === lastTok || (size !== '' && sizeNoZero === lastNoZero)) {
      score += 30;
    }
  }

  if (rawName.startsWith(query) || name.startsWith(query)) {
    score += 25;
  } else if (nameWords[0]?.startsWith(firstTok)) {
    score += 20;
  } else if (nameWords.some((w) => w.startsWith(firstTok))) {
    score += 10;
  }

  if (ref && (ref.startsWith(query) || refNoZero.startsWith(stripLeadingZeros(query)))) {
    score += 15;
  }

  return score;
}

/**
 * Filtra e ordena produtos para a tela de Vendas (/sales).
 */
export function filterAndSortProductsForSales(
  products: Product[],
  rawQuery: string
): Product[] {
  const query = normalizeSearchText(rawQuery);
  const filtered = query
    ? products.filter((p) => matchesSalesProductSearch(p, rawQuery))
    : products;

  if (!query) {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    const scoreA = scoreSalesProductMatch(a, rawQuery);
    const scoreB = scoreSalesProductMatch(b, rawQuery);
    if (scoreA !== scoreB) return scoreB - scoreA;

    const aInStock = (a.stock_quantity ?? 0) > 0 ? 1 : 0;
    const bInStock = (b.stock_quantity ?? 0) > 0 ? 1 : 0;
    if (aInStock !== bInStock) return bInStock - aInStock;

    return String(a.name ?? '').localeCompare(String(b.name ?? ''), 'pt-BR');
  });
}

/**
 * Busca usada nas tabelas de Catálogo (/products) e Controle de Estoque (/stock).
 */
export function matchesProductSearch(product: Product, rawQuery: string): boolean {
  if (matchesSalesProductSearch(product, rawQuery)) return true;

  const query = normalizeSearchText(rawQuery);
  if (!query) return true;

  const tokens = query.split(/\s+-\s+|\s+|,|\//).filter(Boolean);
  const brand = normalizeSearchText(product.brand);
  const brandWords = splitWords(brand);
  if (!brand) return false;

  if (tokens.length === 1) {
    const tok = tokens[0];
    return tok.length >= 2 && brandWords.some((w) => w.startsWith(tok));
  }

  const name = expandProductNameAbbreviations(normalizeSearchText(product.name));
  const nameWords = splitWords(name);
  const size = normalizeSearchText(product.size);
  const sizeNoZero = size ? stripLeadingZeros(size) : '';

  return tokens.every((tok) => {
    const tokNoZero = stripLeadingZeros(tok);
    const sizeMatch = size === tok || (size !== '' && sizeNoZero === tokNoZero);
    if (isSizeToken(tok)) {
      return sizeMatch || nameWords.includes(tok) || brandWords.includes(tok);
    }
    return (
      nameWords.some((w) => w.startsWith(tok)) ||
      brandWords.some((w) => w.startsWith(tok)) ||
      sizeMatch
    );
  });
}
