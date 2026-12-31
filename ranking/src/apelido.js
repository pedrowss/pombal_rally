// Regras do apelido. Ele aparece para todo mundo, então só passa letra latina, número e pouca pontuação.
export const APELIDO_MAX = 12;

// proibidas em qualquer parte do apelido
const PARTES = ['PORRA', 'CARALHO', 'KRALHO', 'BUCETA', 'BOCETA', 'MERDA', 'FODA', 'FODE', 'FUDE', 'ARROMBAD', 'CUZAO', 'CUZINHO', 'PIROCA', 'XOTA', 'XERECA', 'PUNHET',
  'BOQUETE', 'SIRIRICA', 'VAGABUND', 'NAZIST', 'HITLER', 'ESTUPR', 'PEDOFIL', 'TRAVECO', 'PORNO', 'PUTARIA', 'FUCK', 'NIGGER', 'NIGGA', 'BITCH', 'CRIOUL'];
// proibidas só como palavra inteira, porque aparecem dentro de outras (PUTA em DEPUTADO, PICA em PICAPE, VIADO em ENVIADO)
const INTEIRAS = ['CU', 'PUTA', 'PUTO', 'PUTAS', 'PICA', 'ROLA', 'VIADO', 'VIADINHO', 'BICHA', 'BICHINHA', 'SAPATAO', 'MACACO', 'MACACA', 'NAZI', 'PENIS', 'VAGINA', 'SEXO', 'CORNO', 'CUNT', 'COCK', 'SHIT', 'FDP', 'PQP', 'VSF', 'VTNC', 'TNC'];
const NUMEROS = { 0: 'O', 1: 'I', 3: 'E', 4: 'A', 5: 'S', 7: 'T' };

const semAcento = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');
const letras = (s) => s.replace(/[^A-Z]/g, '');
const comLetras = (s) => letras(s.replace(/[013457]/g, (n) => NUMEROS[n]));

function feio(nome) {
  const base = semAcento(nome), formas = new Set();
  for (const p of [base, ...base.split(/[^A-Z0-9]+/)]) for (const f of [letras(p), comLetras(p), comLetras(p.replace(/^\d+|\d+$/g, ''))]) {
    formas.add(f); formas.add(f.replace(/(.)\1{2,}/g, '$1$1')); formas.add(f.replace(/(.)\1+/g, '$1')); // PORRRRA, PUUUTA
  }
  for (const f of formas) if (INTEIRAS.includes(f) || PARTES.some((p) => f.includes(p))) return true;
  return false;
}

// devolve { apelido, chave } ou { erro }
export function lerApelido(bruto) {
  if (typeof bruto !== 'string' || bruto.length > 60) return { erro: 'apelido_invalido' };
  const apelido = bruto.normalize('NFKC').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!/^[\p{Script=Latin}0-9 ._\-!?]+$/u.test(apelido) || [...apelido].length > APELIDO_MAX) return { erro: 'apelido_invalido' };
  const chave = semAcento(apelido).replace(/[^\p{Script=Latin}0-9]/gu, '');
  if (chave.length < 2) return { erro: 'apelido_invalido' };
  if (feio(apelido)) return { erro: 'apelido_proibido' };
  return { apelido, chave };
}
