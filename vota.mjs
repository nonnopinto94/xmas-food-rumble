import { rpc, categorie, el, TIPI } from './comune.mjs?v=5';

const $ = id => document.getElementById(id);
let chi = JSON.parse(localStorage.getItem('chi') || 'null');
let elenco = [];
let pacchetti = '';
const voti = new Map();
const chiave = (pacchetto, categoria) => `${pacchetto}|${categoria}`;

const errore = e => { $('errore').textContent = e ? e.message : ''; };

function esci() {
  localStorage.removeItem('chi');
  location.reload();
}

function scheda(p, aperta) {
  const conta = el('span', { className: 'conta' });
  const aggiorna = () => {
    const fatti = elenco.filter(c => voti.has(chiave(p.id, c))).length;
    conta.textContent = `${fatti}/${elenco.length}`;
    conta.classList.toggle('fatto', fatti === elenco.length);
  };
  const righe = elenco.map(c => {
    const bottoni = Array.from({ length: 10 }, (_, i) => el('button', { type: 'button', textContent: i + 1 }));
    const segna = () => bottoni.forEach((b, i) => b.setAttribute('aria-pressed', voti.get(chiave(p.id, c)) === i + 1));
    const riga = el('fieldset', {}, el('legend', { textContent: c }), el('div', { className: 'scala' }, ...bottoni));
    bottoni.forEach((b, i) => b.addEventListener('click', async () => {
      riga.disabled = true;
      try {
        await rpc('vota', { ...chi, p_pacchetto: p.id, p_categoria: c, p_voto: i + 1 });
        voti.set(chiave(p.id, c), i + 1);
        errore();
      } catch (e) { errore(e); }
      riga.disabled = false;
      b.focus();
      segna();
      aggiorna();
    }));
    segna();
    return riga;
  });
  aggiorna();
  const d = el('details', { open: aperta },
    el('summary', {}, el('div', {}, el('h3', { textContent: p.nome }), el('small', { textContent: `${TIPI[p.tipo]}, portate da ${p.proprietario}` })), conta),
    ...righe);
  d.dataset.id = p.id;
  return d;
}

async function aggiorna() {
  const s = await rpc('stato', chi);
  const altri = s.pacchetti.filter(p => p.proprietario !== s.utente);
  $('chiuse').hidden = s.aperte;
  // Ridisegna solo se cambiano i pacchetti o il numero di voti (azzerati dall'admin), per non disturbare chi sta votando.
  if (JSON.stringify(altri) !== pacchetti || s.voti.length !== voti.size) {
    pacchetti = JSON.stringify(altri);
    voti.clear();
    for (const v of s.voti) voti.set(chiave(v.pacchetto, v.categoria), v.voto);
    const aperte = new Set([...document.querySelectorAll('details[open]')].map(d => +d.dataset.id));
    $('altre').replaceChildren(...altri.map(p => scheda(p, aperte.has(p.id))));
    $('vuoto').hidden = altri.length > 0;
  }
  return s;
}

async function entra() {
  elenco = await categorie();
  const s = await aggiorna();
  localStorage.setItem('chi', JSON.stringify(chi));
  $('ciao').textContent = `Ciao ${s.utente}!`;
  for (const p of s.pacchetti) if (p.proprietario === s.utente) {
    $('mie').elements[`p${p.numero}`].value = p.nome;
    $('mie').elements[`t${p.numero}`].value = p.tipo;
  }
  $('login').hidden = true;
  $('gara').hidden = false;
  setInterval(() => { if (!document.hidden) aggiorna().then(() => errore(), errore); }, 10000);
}

$('login').addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = ev.target.elements;
  chi = { p_utente: f.utente.value, p_password: f.password.value };
  try { errore(); await entra(); } catch (e) { errore(e); }
});

$('mie').addEventListener('submit', async ev => {
  ev.preventDefault();
  const bottone = ev.submitter ?? ev.target.querySelector('button');
  bottone.disabled = true;
  try {
    for (const n of [1, 2]) {
      await rpc('salva_pacchetto', { ...chi, p_numero: n, p_nome: ev.target.elements[`p${n}`].value, p_tipo: ev.target.elements[`t${n}`].value });
    }
    errore();
    bottone.textContent = 'Salvato!';
    setTimeout(() => { bottone.textContent = 'Salva'; }, 2000);
  } catch (e) { errore(e); }
  bottone.disabled = false;
});

$('esci').addEventListener('click', esci);

if (chi) entra().catch(e => { errore(e); $('login').hidden = false; });
else $('login').hidden = false;
