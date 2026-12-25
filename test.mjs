// node test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifiche, inRitardo, leggiCategorie, schedaCsv } from './comune.mjs';

assert.deepEqual(leggiCategorie('# nota\nGusto\r\n\n Croccantezza \nGusto\n'), ['Gusto', 'Croccantezza']);

const v = (utente, pacchetto, categoria, voto) => ({ utente, pacchetto, categoria, voto });
const dati = {
  utenti: ['A', 'B', 'C'],
  pacchetti: [{ id: 1, tipo: 'classica', proprietario: 'A' }, { id: 2, tipo: 'originale', proprietario: 'B' }, { id: 3, tipo: 'classica', proprietario: 'C' }],
  voti: [
    v('B', 1, 'Gusto', 8), v('C', 1, 'Gusto', 6), v('B', 1, 'Aria', 3), v('C', 1, 'Aria', 3),
    v('A', 2, 'Gusto', 7), v('C', 2, 'Gusto', 7), v('A', 2, 'Aria', 9), v('C', 2, 'Aria', 9),
    v('A', 3, 'Gusto', 1), v('A', 3, 'Tolta dal txt', 10),
  ],
};
const { perCategoria, finali } = classifiche(dati, ['Gusto', 'Aria']);
assert.deepEqual(perCategoria[0].classifica.map(r => [r.id, r.punti, r.posizione]), [[1, 7, 1], [2, 7, 1], [3, 1, 3]]);
assert.deepEqual(perCategoria[1].classifica.map(r => r.id), [2, 1]);
assert.deepEqual(finali.map(f => [f.tipo, f.classifica.map(r => [r.id, r.punti, r.posizione])]),
  [['classica', [[1, 5, 1], [3, 1, 2]]], ['originale', [[2, 8, 1]]]]);
assert.deepEqual(inRitardo(dati, ['Gusto', 'Aria']), ['A', 'B']);

const scheda = schedaCsv('A', {
  pacchetti: [{ id: 1, nome: 'Mie', proprietario: 'A' }, { id: 2, nome: '=1+1;"x"', tipo: 'classica', proprietario: 'B' }, { id: 3, nome: 'Dixi', tipo: 'originale', proprietario: 'C' }],
  voti: [v('A', 2, 'Gusto', 7), v('B', 3, 'Gusto', 2), v('A', 3, 'Aria', 10)],
}, ['Gusto', 'Aria']);
assert.equal(scheda, '\ufeffScheda di;A\r\n\r\nPatatine;Tipo;Portate da;Gusto;Aria\r\n"\'=1+1;""x""";Classiche;B;7;\r\nDixi;Originali;C;;10\r\n');

// Tutti i file devono avere la stessa ?v=, altrimenti la cache del browser mescola versioni diverse e la pagina resta vuota.
const link = ['index.html', 'tv.html', 'admin.html', 'vota.mjs', 'tv.mjs', 'admin.mjs', 'comune.mjs'].flatMap(f =>
  [...readFileSync(new URL(f, import.meta.url), 'utf8').matchAll(/["'](?:\.\/)?\w+\.(?:mjs|css)(\?v=\d+)?["']/g)].map(m => m[1]));
assert.equal(link.length, 10);
assert.equal(new Set(link).size, 1);
assert.ok(link[0]);
console.log('ok');
