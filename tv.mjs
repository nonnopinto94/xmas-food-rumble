import { rpc, categorie, classifiche, inRitardo, el, TIPI } from './comune.mjs?v=5';

const palco = document.getElementById('palco');
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const attesa = ms => new Promise(r => setTimeout(r, ms));
const voto = n => n.toLocaleString('it-IT', { maximumFractionDigits: 2 });
let password;
let elenco;

const mostra = (...figli) => {
  palco.replaceChildren(...figli);
  palco.querySelector('button')?.focus();
};
const avanti = (testo, azione) => {
  const b = el('button', { className: 'primario', textContent: testo });
  b.addEventListener('click', azione, { once: true });
  return b;
};

function coriandoli(quanti) {
  if (calmo) return;
  const c = document.getElementById('coriandoli');
  const g = c.getContext('2d');
  c.width = innerWidth;
  c.height = innerHeight;
  const colori = ['#ffc72e', '#d62839', '#fff5dc', '#5fbf8f'];
  const pezzi = Array.from({ length: quanti }, (_, i) => ({
    x: Math.random() * c.width, y: -Math.random() * c.height, v: 3 + Math.random() * 5,
    r: c.width / 160 * (1 + Math.random()), a: Math.random() * 6, colore: colori[i % 4],
  }));
  const giro = coriandoli.giro = Symbol();
  (function disegna() {
    if (coriandoli.giro !== giro) return;
    g.clearRect(0, 0, c.width, c.height);
    let vivi = false;
    for (const p of pezzi) {
      p.y += p.v; p.a += .08; p.x += Math.sin(p.a);
      if (p.y > c.height + 40) continue;
      vivi = true;
      g.fillStyle = p.colore;
      // Ellissi schiacciate: sembrano patatine che cadono.
      g.beginPath();
      g.ellipse(p.x, p.y, p.r, p.r * Math.abs(Math.cos(p.a)), p.a / 3, 0, 7);
      g.fill();
    }
    if (vivi) requestAnimationFrame(disegna);
  })();
}

async function suspense(titolo, nomi, giri) {
  const nome = el('div', { className: 'nome titolo gira' });
  mostra(el('h2', { textContent: titolo }), el('div', { className: 'rullo' }, nome));
  if (calmo) return;
  for (let i = 0; i < giri; i++) {
    nome.textContent = nomi[i % nomi.length];
    await attesa(60 + 300 * (i / giri) ** 3);
  }
}

async function categoria(finale, i) {
  const { categoria: nome, classifica } = finale.perCategoria[i];
  await suspense(nome, classifica.map(p => p.nome), 26);
  const primi = classifica.filter(p => p.posizione === 1);
  const ultima = i === finale.perCategoria.length - 1;
  mostra(
    el('h2', { textContent: nome }),
    el('div', { className: `rullo vince ${primi.length > 1 ? 'pari' : ''}` }, ...primi.map(p => el('div', {},
      el('div', { className: 'nome titolo', textContent: p.nome }),
      el('p', { textContent: `portate da ${p.proprietario}, media ${voto(p.punti)}` })))),
    avanti(ultima ? 'E ora i vincitori finali' : 'Prossima categoria', () => ultima ? vincitore(finale, 0) : categoria(finale, i + 1)));
  coriandoli(90);
}

async function vincitore(finale, i) {
  const { tipo, classifica: tutti } = finale.finali[i];
  const prossimo = finale.finali[i + 1];
  await suspense(`Vincitore ${TIPI[tipo]}`, tutti.map(p => p.nome), 40);
  const podio = tutti.filter(p => p.posizione <= 3);
  const primi = podio.filter(p => p.posizione === 1);
  const altri = podio.filter(p => p.posizione > 1);
  const ordine = [...altri.filter((_, i) => i % 2 === 0), ...primi, ...altri.filter((_, i) => i % 2)];
  mostra(
    el('h2', { textContent: TIPI[tipo] }),
    el('h1', { className: 'verdetto', textContent: primi.length > 1 ? 'Pari merito!' : `Vince ${primi[0].proprietario}!` }),
    el('div', { className: 'podio' }, ...ordine.map(p =>
      el('div', { className: `posto p${p.posizione}` },
        el('div', { className: 'titolo', textContent: p.nome }),
        el('p', { textContent: p.proprietario }),
        el('div', { className: 'gradino' },
          el('div', { className: 'titolo', textContent: `${p.posizione}°` }), el('p', { textContent: voto(p.punti) }))))),
    ...prossimo ? [avanti(`Ora le ${TIPI[prossimo.tipo]}`, () => vincitore(finale, i + 1))] : []);
  const podioMostrato = palco.lastChild;
  if (!calmo) await attesa(2400);
  if (palco.lastChild === podioMostrato) coriandoli(300);
}

async function prepara() {
  const dati = await rpc('risultati', { p_password: password });
  const finale = classifiche(dati, elenco);
  finale.perCategoria = finale.perCategoria.filter(c => c.classifica.length);
  finale.finali = finale.finali.filter(f => f.classifica.length);
  const mancano = inRitardo(dati, elenco);
  const titolo = el('h1', { textContent: 'Xmas Food Rumble' });
  if (!finale.perCategoria.length) {
    return mostra(titolo, el('p', { textContent: 'Non ci sono ancora voti.' }), avanti('Aggiorna', riprova));
  }
  mostra(titolo,
    el('p', { textContent: mancano.length ? `Devono ancora finire di votare: ${mancano.join(', ')}` : 'Hanno votato tutti!' }),
    avanti('Mostra i vincitori', () => categoria(finale, 0)),
    ...mancano.length ? [avanti('Aggiorna', riprova)] : []);
}
const riprova = () => prepara().catch(e =>
  mostra(el('p', { className: 'errore', textContent: e.message }), avanti('Riprova', riprova)));

document.getElementById('login').addEventListener('submit', async ev => {
  ev.preventDefault();
  password = ev.target.elements.password.value;
  try {
    elenco = await categorie();
    await prepara();
  } catch (e) { document.getElementById('errore').textContent = e.message; }
});
