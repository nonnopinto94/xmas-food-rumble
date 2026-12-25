import { rpc, categorie, inRitardo, schedaCsv, el, TIPI } from './comune.mjs?v=5';

const $ = id => document.getElementById(id);
let p_admin = sessionStorage.getItem('admin');

const errore = e => { $('errore').textContent = e ? e.message : ''; };

// Esegue una modifica e ricarica tutto dal server.
async function fai(nome, parametri, conferma) {
  if (conferma && !confirm(conferma)) return;
  try {
    await rpc(nome, { p_admin, ...parametri });
    await disegna();
    errore();
  } catch (e) { errore(e); }
}

// Senza nome scarica le schede di tutti.
async function esporta(nome) {
  try {
    const [dati, elenco] = await Promise.all([rpc('admin_voti', { p_admin }), categorie()]);
    for (const utente of nome ? [nome] : dati.utenti) {
      const href = URL.createObjectURL(new Blob([schedaCsv(utente, dati, elenco)], { type: 'text/csv' }));
      el('a', { href, download: `scheda-${utente}.csv` }).click();
      // Pausa: i browser scartano i download troppo ravvicinati.
      await new Promise(r => setTimeout(r, 400));
      URL.revokeObjectURL(href);
    }
    errore();
  } catch (e) { errore(e); }
}

const bottone = (textContent, onclick, className = 'secondario') => el('button', { type: 'button', textContent, onclick, className });
const sezione = (titolo, ...figli) => el('section', {}, el('h2', { textContent: titolo }), ...figli);

function rigaUtente(nome, password) {
  const n = el('input', { type: 'text', value: nome ?? '', required: true });
  const p = el('input', { type: 'text', value: password ?? '', required: true, autocapitalize: 'off' });
  const azioni = el('div', { className: 'azioni' }, el('button', { className: 'primario', textContent: nome ? 'Salva' : 'Aggiungi' }));
  if (nome) azioni.append(bottone('Elimina', () => fai('admin_utente', { p_vecchio: nome, p_nuovo: null, p_password: null },
    `Eliminare ${nome}, con i suoi pacchetti e i suoi voti?`), 'pericolo'));
  return el('form', {
    className: 'riquadro',
    onsubmit: ev => {
      ev.preventDefault();
      fai('admin_utente', { p_vecchio: nome ?? null, p_nuovo: n.value, p_password: p.value });
    },
  }, el('div', { className: 'coppia' }, el('label', {}, 'Nome', n), el('label', {}, 'Password', p)), azioni);
}

async function disegna() {
  const [s, elenco] = await Promise.all([rpc('admin_stato', { p_admin }), categorie()]);
  const nomi = Object.keys(s.utenti);
  const mancano = inRitardo({ ...s, utenti: nomi }, elenco);
  const tv = el('input', { type: 'text', value: s.password_tv, required: true, autocapitalize: 'off' });

  $('pannello').replaceChildren(
    el('header', { className: 'testata' }, el('h1', { textContent: 'Admin' }),
      bottone('Esci', () => { sessionStorage.removeItem('admin'); location.reload(); }, '')),
    sezione(`Votazioni ${s.aperte ? 'aperte' : 'chiuse'}`,
      el('p', { textContent: !s.pacchetti.length ? 'Nessun pacchetto inserito.'
        : mancano.length ? `Devono ancora finire: ${mancano.join(', ')}` : 'Hanno votato tutti!' }),
      el('div', { className: 'azioni' },
        bottone(s.aperte ? 'Chiudi votazioni' : 'Riapri votazioni', () => fai('admin_impostazioni', { p_password_tv: null, p_aperte: !s.aperte }), 'primario'),
        bottone('Aggiorna', () => disegna().then(() => errore(), errore)))),
    sezione('Partecipanti', ...nomi.map(n => rigaUtente(n, s.utenti[n])), el('h3', { textContent: 'Nuovo partecipante' }), rigaUtente()),
    sezione('Pacchetti', ...s.pacchetti.map(p => el('div', { className: 'riquadro testata' },
      el('div', {}, el('strong', { textContent: p.nome }), el('div', { textContent: `${TIPI[p.tipo]}, ${p.proprietario}` })),
      bottone('Elimina', () => fai('admin_elimina_pacchetto', { p_pacchetto: p.id }, `Eliminare "${p.nome}" e i voti ricevuti?`), 'pericolo')))),
    sezione('Schede dei voti (CSV)',
      el('p', { textContent: 'Una scheda per votante. Se il browser chiede di scaricare più file, consenti.' }),
      el('div', { className: 'azioni' }, bottone('Scarica tutte', () => esporta(), 'primario'), ...nomi.map(n => bottone(n, () => esporta(n))))),
    sezione('Pagina TV', el('form', {
      className: 'riquadro',
      onsubmit: ev => { ev.preventDefault(); fai('admin_impostazioni', { p_password_tv: tv.value, p_aperte: null }); },
    }, el('label', {}, 'Password della TV', tv),
      el('div', { className: 'azioni' }, el('button', { className: 'primario', textContent: 'Salva' }), el('a', { href: 'tv.html', textContent: 'Apri la pagina TV' })))),
    sezione('Categorie', el('p', { textContent: elenco.join(', ') }),
      el('a', { href: 'https://github.com/nonnopinto94/xmas-food-rumble/edit/main/categorie.txt', textContent: 'Modifica categorie.txt su GitHub' })),
    sezione('Ricomincia da zero', el('div', { className: 'azioni' },
      bottone('Cancella tutti i voti', () => fai('admin_azzera', { p_anche_pacchetti: false },
        `Cancellare definitivamente tutti i ${s.voti.length} voti?`), 'pericolo'),
      bottone('Cancella voti e pacchetti', () => fai('admin_azzera', { p_anche_pacchetti: true },
        `Cancellare definitivamente ${s.voti.length} voti e ${s.pacchetti.length} pacchetti?`), 'pericolo'))));
}

async function entra() {
  await disegna();
  sessionStorage.setItem('admin', p_admin);
  $('login').hidden = true;
  $('pannello').hidden = false;
}

$('login').addEventListener('submit', async ev => {
  ev.preventDefault();
  p_admin = ev.target.elements.password.value;
  try { errore(); await entra(); } catch (e) { errore(e); }
});

if (p_admin) entra().catch(e => { errore(e); $('login').hidden = false; });
else $('login').hidden = false;
