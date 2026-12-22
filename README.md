# Delta Plus Médical : plateforme SAV, monitoring et boutique

Projet de fin d'année réalisé chez **Delta Plus Médical Scientifique** (Tunis).
Plateforme en micro-services pour :

- la **gestion du matériel médical** (stock, alertes de stock bas et de péremption) ;
- le **workflow SAV** (tickets de panne, affectation, interventions, clôture) ;
- le **monitoring réseau** des équipements des établissements (métriques simulées, alertes, tickets automatiques) ;
- une **boutique en ligne** (catalogue public, panier, paiement par carte simulé, suivi des commandes).

## Architecture

| Service | Technologie | Port |
|---|---|---|
| Frontend | Vue 3, Vite, Tailwind CSS v4, Chart.js, servi par Nginx | 1807 (Docker), 5173 (mode dev) |
| API | FastAPI (Python 3.13), JWT HS256, bcrypt, rôles | 8000 |
| Base relationnelle | PostgreSQL 16 (utilisateurs et rôles) | 5432 |
| Base documentaire | MongoDB 7 avec Beanie (matériel, tickets, monitoring, commandes) | 27017 |

Le frontend appelle l'API en REST. L'API stocke les utilisateurs dans PostgreSQL et les données métier dans MongoDB. Un simulateur de métriques (cycle de 30 s) tourne dans l'API et crée automatiquement un ticket SAV, sans doublon, lorsqu'un équipement réseau tombe en panne.

## Rôles et permissions

| Rôle | Droits |
|---|---|
| **client** | crée des tickets et suit les siens, achète en ligne, suit et annule ses commandes |
| **technicien** | traite les tickets qui lui sont affectés (démarrer, intervenir, résoudre, clôturer), consulte le matériel et le monitoring |
| **admin** | supervise tout : crée les comptes et les établissements, affecte les tickets, ajoute du matériel, traite les commandes (expédier, livrer), simule des pannes. N'achète pas. |

Les clients peuvent s'inscrire eux-mêmes (`/signup`, page « Inscription ») : le compte créé est toujours de rôle client. Les autres rôles sont créés par l'admin (`/register`).

Cycle de vie d'un ticket : `ouvert → affecte → en_cours → resolu → clos`.

Cycle de vie d'une commande : `payee → expediee → livree`, ou `annulee` (possible uniquement si la commande est « payée » : remboursement simulé et stock restitué).

## Lancement avec Docker

Prérequis : Docker Desktop.

1. Copier `.env.example` en `.env` et renseigner les valeurs :

   ```
   POSTGRES_USER=...
   POSTGRES_PASSWORD=...
   POSTGRES_DB=...
   MONGO_USER=...
   MONGO_PASSWORD=...
   MONGO_URL=mongodb://USER:PASSWORD@localhost:27017
   PG_URL=postgresql+asyncpg://USER:PASSWORD@localhost:5432/DB
   SECRET_KEY=...
   ```

   Dans Docker, `docker-compose.yml` remplace les URLs des bases par les noms de services (`mongo`, `postgres`).

2. Construire et lancer :

   ```
   docker compose up -d --build
   ```

3. Ouvrir :
   - application : <http://localhost:1807>
   - documentation de l'API (Swagger) : <http://localhost:8000/docs>
   - santé de l'API : <http://localhost:8000/health>

Arrêt : `docker compose stop` (les données restent dans les volumes). Réinitialisation complète : `docker compose down -v`.

## Comptes de démonstration

Comptes de test, à remplacer avant tout usage réel :

| Rôle | Email | Mot de passe |
|---|---|---|
| admin | admin@delta.tn | Admin123 |
| technicien | tech@delta.tn | Tech123 |
| client | client@delta.tn | Client123 |

Un nouveau client peut aussi créer son compte depuis la page d'inscription (mot de passe de 8 à 72 caractères).

## Boutique et paiement simulé

Le catalogue est visible sans connexion. L'achat est réservé aux clients connectés. **Le paiement est simulé : aucun paiement réel n'est effectué.**

| Carte de test | Résultat |
|---|---|
| `4242 4242 4242 4242` | acceptée, commande créée |
| `4000 0000 0000 0002` | refusée par la banque (402) |
| `4000 0000 0000 9995` | fonds insuffisants |

Date au format MM/AA dans le futur, CVC de 3 chiffres. Si le stock est insuffisant, l'API répond 409 et aucune commande n'est créée.

## Import du catalogue de 250 articles

Le catalogue PDF de Delta Plus (250 références) peut être importé dans MongoDB :

1. Placer le PDF dans `backend/` sous le nom `catalogue.pdf`.
2. Depuis `backend`, avec l'environnement virtuel activé et `pdfplumber` installé :

   ```
   python import_catalogue.py
   ```

L'import est relançable : un article déjà présent (même référence) est ignoré. Les quantités de départ sont des données de test, générées à partir du stock minimum.

## Développement local (sans Docker pour l'API et le frontend)

Bases de données :

```
docker compose up -d postgres mongo
```

API :

```
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Frontend :

```
cd frontend
npm install
npm run dev
```

Application sur <http://localhost:5173>.

## Structure du dépôt

```
delta-plus/
├── backend/
│   ├── main.py              # application FastAPI, matériel, CORS
│   ├── config.py            # configuration (.env)
│   ├── database.py          # connexions PostgreSQL et MongoDB
│   ├── security.py          # JWT, hachage bcrypt
│   ├── auth.py              # connexion, inscription, rôles
│   ├── tickets.py           # workflow SAV
│   ├── monitoring.py        # monitoring et simulateur
│   ├── orders.py            # catalogue, boutique, commandes, paiement simulé
│   ├── models_sql.py        # utilisateurs (PostgreSQL)
│   ├── models_mongo.py      # matériel (MongoDB)
│   ├── models_tickets.py    # tickets et établissements
│   ├── models_monitoring.py # équipements réseau et métriques
│   ├── models_orders.py     # commandes
│   ├── import_catalogue.py  # import du catalogue PDF
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── views/           # Login, Signup, Home, Equipments, Tickets,
│   │   │                    # Monitoring, Shop, Cart, Orders
│   │   ├── components/      # NavBar, PageHeader
│   │   ├── auth.js, api.js, cart.js, router.js
│   │   └── App.vue, style.css
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml
└── .env.example
```

## Principaux endpoints

| Méthode | Route | Rôles |
|---|---|---|
| POST | `/login` | tous |
| POST | `/signup` | public (crée un client) |
| POST | `/register` | admin |
| GET, POST | `/equipments` | lecture : tous ; ajout : admin, technicien |
| GET | `/equipments/alerts` | tous |
| POST, GET | `/tickets` | création : client, admin |
| PATCH | `/tickets/{id}/assign` | admin |
| PATCH | `/tickets/{id}/status` | technicien affecté, admin |
| POST | `/tickets/{id}/interventions`, `/close` | technicien affecté, admin |
| GET | `/establishments/{id}/history` | admin, technicien |
| GET, POST | `/devices`, `/devices/{id}/metrics` | admin, technicien |
| GET | `/monitoring/summary`, `/monitoring/alerts` | admin, technicien |
| POST | `/devices/{id}/simulate-failure` | admin |
| GET | `/catalog` | public |
| GET | `/shop/products` | client |
| `/orders` (création, liste, expédition, livraison, annulation) | voir Swagger | client, admin |

La liste complète et à jour des routes est dans Swagger : <http://localhost:8000/docs>.

## Scénario de démonstration

1. **Visiteur** : consulte le catalogue public, puis crée un compte client.
2. **Client** : crée un ticket de panne sur un équipement.
3. **Admin** : affecte le ticket au technicien.
4. **Technicien** : démarre le ticket, ajoute une intervention, le marque résolu, puis le clôture.
5. **Client** : achète un article avec la carte `4242 4242 4242 4242`, puis suit sa commande.
6. **Admin** : expédie puis livre la commande, consulte l'historique par établissement.
7. **Admin**, page Monitoring : simule une panne ; un ticket est créé automatiquement.