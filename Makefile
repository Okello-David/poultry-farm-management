.PHONY: dev prod build down logs clean help

COMPOSE_FILE := docker-compose.yml
COMPOSE_PROD_FILE := docker-compose.prod.yml

help:
	@echo "Available commands:"
	@echo "  make dev      - Start development environment"
	@echo "  make prod     - Start production environment"
	@echo "  make build    - Build all Docker images"
	@echo "  make down     - Stop all containers"
	@echo "  make logs     - Tail logs from all services"
	@echo "  make clean    - Remove containers, volumes, and images"

dev:
	docker compose -f $(COMPOSE_FILE) up -d

prod:
	docker compose -f $(COMPOSE_PROD_FILE) up -d --build

build:
	docker compose -f $(COMPOSE_FILE) build

down:
	docker compose -f $(COMPOSE_FILE) down || true
	docker compose -f $(COMPOSE_PROD_FILE) down || true

logs:
	docker compose -f $(COMPOSE_FILE) logs -f

clean: down
	docker compose -f $(COMPOSE_FILE) down -v --rmi all || true
	docker compose -f $(COMPOSE_PROD_FILE) down -v --rmi all || true
