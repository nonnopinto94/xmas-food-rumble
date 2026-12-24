// node test.mjs
import assert from 'node:assert/strict';
import { classifiche, inRitardo, leggiCategorie, schedaCsv } from './comune.mjs';

assert.deepEqual(leggiCategorie('# nota\nGusto\r\n\n Croccantezza \nGusto\n'), ['Gusto', 'Croccantezza']);

const v = (utente, pacchetto, categoria, voto) => ({ utente, pacchetto, categoria, voto });
const dati = {
  utenti: ['A', 'B', 'C'],
  pacchetti: [{ id: 1, proprietario: 'A' }, { id: 2, proprietario: 'B' }, { id: 3, proprietario: 'C' }],
  voti: [
    v('B', 1, 'Gusto', 8), v('C', 1, 'Gusto', 6), v('B', 1, 'Aria', 3), v('C', 1, 'Aria', 3),
    v('A', 2, 'Gusto', 7), v('C', 2, 'Gusto', 7), v('A', 2, 'Aria', 9), v('C', 2, 'Aria', 9),
    v('A', 3, 'Gusto', 1), v('A', 3, 'Tolta dal txt', 10),
  ],
};
const { perCategoria, generale } = classifiche(dati, ['Gusto', 'Aria']);
assert.deepEqual(perCategoria[0].classifica.map(r => [r.id, r.punti, r.posizione]), [[1, 7, 1], [2, 7, 1], [3, 1, 3]]);
assert.deepEqual(perCategoria[1].classifica.map(r => r.id), [2, 1]);
assert.deepEqual(generale.map(r => [r.id, r.punti]), [[2, 8], [1, 5], [3, 1]]);
assert.deepEqual(inRitardo(dati, ['Gusto', 'Aria']), ['A', 'B']);

const scheda = schedaCsv('A', {
  pacchetti: [{ id: 1, nome: 'Mie', proprietario: 'A' }, { id: 2, nome: '=1+1;"x"', proprietario: 'B' }, { id: 3, nome: 'Dixi', proprietario: 'C' }],
  voti: [v('A', 2, 'Gusto', 7), v('B', 3, 'Gusto', 2), v('A', 3, 'Aria', 10)],
}, ['Gusto', 'Aria']);
assert.equal(scheda, '\ufeffScheda di;A\r\n\r\nPatatine;Portate da;Gusto;Aria\r\n"\'=1+1;""x""";B;7;\r\nDixi;C;;10\r\n');
console.log('ok');
