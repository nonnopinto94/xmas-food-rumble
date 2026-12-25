import { SUPABASE_URL, SUPABASE_KEY } from './config.mjs?v=5';

export async function rpc(nome, parametri) {
  if (!SUPABASE_URL) throw new Error('Manca la configurazione in config.mjs');
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nome}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(parametri),
    });
  } catch {
    throw new Error('Connessione assente, riprova');
  }
  const testo = await r.text();
  if (r.ok) return testo ? JSON.parse(testo) : null;
  let messaggio;
  try { messaggio = JSON.parse(testo).message; } catch { /* risposta non JSON */ }
  throw new Error(messaggio || `Errore del server (${r.status})`);
}

export const TIPI = { classica: 'Classiche', originale: 'Originali' };

export const leggiCategorie = testo =>
  [...new Set(testo.split(/\r?\n/).map(r => r.trim()).filter(r => r && !r.startsWith('#')))];

export async function categorie() {
  const r = await fetch('categorie.txt', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Non riesco a leggere categorie.txt');
  return leggiCategorie(await r.text());
}

export function el(tag, proprieta = {}, ...figli) {
  const e = Object.assign(document.createElement(tag), proprieta);
  e.append(...figli);
  return e;
}

const media = n => n.reduce((a, b) => a + b, 0) / n.length;

// Ordina per punteggio; a pari merito la posizione è la stessa (1, 1, 3).
function ordina(righe) {
  righe = righe.filter(r => r.punti > 0).sort((a, b) => b.punti - a.punti);
  righe.forEach((r, i) => {
    const prima = righe[i - 1];
    r.posizione = prima && prima.punti - r.punti < 1e-9 ? prima.posizione : i + 1;
  });
  return righe;
}

export function classifiche({ pacchetti, voti }, categorie) {
  const punti = (p, c) => {
    const suoi = voti.filter(v => v.pacchetto === p.id && v.categoria === c).map(v => v.voto);
    return suoi.length ? media(suoi) : 0;
  };
  return {
    perCategoria: categorie.map(c => ({
      categoria: c,
      classifica: ordina(pacchetti.map(p => ({ ...p, punti: punti(p, c) }))),
    })),
    finali: Object.keys(TIPI).map(tipo => ({
      tipo,
      classifica: ordina(pacchetti.filter(p => p.tipo === tipo).map(p => {
        const votate = categorie.map(c => punti(p, c)).filter(Boolean);
        return { ...p, punti: votate.length ? media(votate) : 0 };
      })),
    })),
  };
}

export function inRitardo({ utenti, pacchetti, voti }, categorie) {
  return utenti.filter(u => pacchetti.some(p => p.proprietario !== u && categorie.some(c =>
    !voti.some(v => v.utente === u && v.pacchetto === p.id && v.categoria === c))));
}

// L'apostrofo iniziale impedisce a Excel di eseguire come formula un nome scritto da un partecipante.
const cella = v => {
  const t = String(v).replace(/^[=+\-@\t\r]/, "'$&");
  return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
};

// Scheda di un votante: una riga per pacchetto, una colonna per categoria, vuoto dove non ha votato.
// Punto e virgola e BOM servono a Excel in italiano.
export function schedaCsv(utente, { pacchetti, voti }, categorie) {
  const righe = [
    ['Scheda di', utente],
    [],
    ['Patatine', 'Tipo', 'Portate da', ...categorie],
    ...pacchetti.filter(p => p.proprietario !== utente).map(p => [p.nome, TIPI[p.tipo], p.proprietario, ...categorie.map(c =>
      voti.find(v => v.utente === utente && v.pacchetto === p.id && v.categoria === c)?.voto ?? '')]),
  ];
  return '\ufeff' + righe.map(r => r.map(cella).join(';')).join('\r\n') + '\r\n';
}
