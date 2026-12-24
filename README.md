# Xmas Food Rumble

Gara di patatine tra parenti: ognuno porta due pacchetti, si assaggia e si vota da 1 a 10 in ogni categoria.

- `index.html`: login, i propri pacchetti, i voti. Da aprire sul telefono.
- `tv.html`: classifica finale animata. Si va avanti con Invio o con un clic.

Il vincitore di una categoria è il pacchetto con la media più alta. Il vincitore generale ha la media più alta tra le medie di tutte le categorie.

## Installazione

1. Crea un progetto gratuito su [supabase.com](https://supabase.com).
2. In **SQL Editor** incolla tutto `supabase.sql` e premi **Run**.
3. In **Table Editor > config** modifica l'unica riga: `utenti` (vedi sotto) e `password_tv`.
4. In **Project Settings** copia l'URL del progetto e la chiave *publishable* in `config.mjs`. Mai la chiave *secret*.
5. Su GitHub: **Settings > Pages > Deploy from a branch > main, / (root)**.

## Utenti

Il JSON sta in Supabase, nella colonna `utenti` di `config`, così le password non sono pubbliche:

```json
{ "Nonna": "tombola", "Zio Piero": "torrone" }
```

Si può modificare in ogni momento. Non cambiare un nome dopo che quella persona ha inserito pacchetti o voti: restano legati al nome vecchio.

## Categorie

Una per riga in `categorie.txt`. Da decidere prima di votare: se rinomini una categoria, i voti già dati a quella categoria non contano più.

## Ricominciare da zero

In SQL Editor, cancella tutti i pacchetti e tutti i voti:

```sql
truncate public.pacchetti cascade;
```

## Test

`node test.mjs`
