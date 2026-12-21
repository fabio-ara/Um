/** Impede que uma chave de pergunta seja gravada como categoria de uma nota. */
export function isQuestionKey(value: unknown): boolean {
  return typeof value === 'string' && /^(?=[\w.]*_)[a-z]\w*(?:\.[a-z]\w*)+$/i.test(value.trim());
}
