# Xmas Food Rumble

Gara di patatine tra parenti: ognuno porta due pacchetti, si assaggia e si vota da 1 a 10 in ogni categoria.

- `index.html`: login, i propri pacchetti, i voti. Da aprire sul telefono.
- `tv.html`: classifica finale animata. Si va avanti con Invio o con un clic.
- `admin.html`: partecipanti, password, apertura e chiusura del voto, pacchetti, esportazione dei voti in CSV (una scheda per votante), azzeramento. Password separata.

Il vincitore di una categoria è il pacchetto con la media più alta. Ogni pacchetto è di tipo Classiche o Originali: c'è un vincitore finale per ciascun tipo, quello con la media più alta tra le medie di tutte le categorie.

## Installazione

1. Crea un progetto gratuito su [supabase.com](https://supabase.com).
2. In **SQL Editor** incolla tutto `supabase.sql` e premi **Run**.
3. In **Table Editor > config** modifica l'unica riga: `utenti` (vedi sotto), `password_tv` e `password_admin`. Quella admin sceglila lunga: può cancellare tutto.
4. In **Project Settings** copia l'URL del progetto e la chiave *publishable* in `config.mjs`. Mai la chiave *secret*.
5. Su GitHub: **Settings > Pages > Deploy from a branch > main, / (root)**.

## Utenti

Il JSON sta in Supabase, nella colonna `utenti` di `config`, così le password non sono pubbliche:

```json
{ "Nonna": "tombola", "Zio Piero": "torrone" }
```

Si modifica da `admin.html`, che rinomina anche pacchetti e voti già inseriti. Se cambi un nome direttamente in Supabase, invece, pacchetti e voti restano legati al nome vecchio.

## Categorie

Una per riga in `categorie.txt`. Da decidere prima di votare: se rinomini una categoria, i voti già dati a quella categoria non contano più.

## Ricominciare da zero

In fondo a `admin.html`. La cancellazione è definitiva.

## Test

`node test.mjs`

## Dopo una modifica al codice

Aumenta il numero `?v=` in tutti i file `.html` e `.mjs`. GitHub Pages tiene i file in cache per 10 minuti: senza un numero nuovo il browser può mescolare file vecchi e nuovi e mostrare una pagina vuota. Per `categorie.txt` non serve.

```
sed -i 's/?v=5/?v=6/' *.html vota.mjs tv.mjs admin.mjs comune.mjs
```
