COMPOSE_DEV  = docker compose -p idef-dev  --env-file .env.dev  -f docker-compose.yml -f docker-compose.dev.yml
COMPOSE_PROD = docker compose -p idef-prod --env-file .env.prod -f docker-compose.yml -f docker-compose.prod.yml

# En dev, le TypeScript est exécuté par tsx ; en prod, le code compilé est dans dist/.
SCRIPTS_dev  = npx tsx src/scripts
SCRIPTS_prod = node dist/scripts
EXT_dev      = ts
EXT_prod     = js

.PHONY: dev dev-stop dev-logs dev-psql prod prod-stop prod-logs import-silage qrcode

dev:
	$(COMPOSE_DEV) up --build

dev-stop:
	$(COMPOSE_DEV) down

dev-logs:
	$(COMPOSE_DEV) logs -f

dev-psql:
	$(COMPOSE_DEV) exec db psql -U idef idef

prod:
	$(COMPOSE_PROD) up --build -d

prod-stop:
	$(COMPOSE_PROD) down

prod-logs:
	$(COMPOSE_PROD) logs -f

# Usage : make import-silage ENV=prod FICHIER=chemin/vers/export.csv
ENV ?= dev
COMPOSE_ENV = docker compose -p idef-$(ENV) --env-file .env.$(ENV) -f docker-compose.yml -f docker-compose.$(ENV).yml

import-silage:
	$(COMPOSE_ENV) exec -T backend $(SCRIPTS_$(ENV))/importer-silage.$(EXT_$(ENV)) - < $(FICHIER)

# Usage : make qrcode ENV=prod  -> écrit qrcode.png dans le répertoire courant
qrcode:
	$(COMPOSE_ENV) exec -T backend $(SCRIPTS_$(ENV))/generer-qrcode.$(EXT_$(ENV)) > qrcode.png
