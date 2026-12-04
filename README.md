#  Huellitas Seguras - Plataforma SaaS Multi-Tenant

## **Enlace de Producción:** [https://huellitasseguras-334.pages.dev](https://huellitasseguras-334.pages.dev)

## 1. Descripción del proyecto

"Huellita Segura" es una plataforma SaaS (Software como Servicio) con arquitectura Multi-Tenant orientada a fundaciones, refugios de animales y municipalidades en Chile. La solución resuelve la gestión administrativa informal y la falta de trazabilidad en las adopciones, actuando como el puente tecnológico que hace viable la Ley 21.020 (Ley Cholito) y la Ley 19.799. Centraliza el historial clínico de las mascotas y formaliza el proceso de adopción mediante la generación automática de contratos digitales con validación de identidad (KYC ligero) y Firma Electrónica Simple (FES), entregando a las organizaciones respaldo legal ante posibles casos de maltrato o abandono.
---
## 2. Tecnologías utilizadas
- **Lenguajes:** JavaScript, SQL.   

- **Frameworks / Librerías:** React, Vite, TailwindCSS (Frontend) / Node.js, Express, Bcrypt, JWT, Multer (Backend). 

- **Base de datos**: PostgreSQL 15.   

- **Cloud / Infraestructura:** Docker, Docker Compose (para orquestación local) y AWS (para despliegue en producción)

---
##  3. Prerrequisitos del Sistema

Para poder levantar este proyecto en tu computadora local, es **estrictamente necesario** que tengas instalados los siguientes programas:

1. **[Node.js](https://nodejs.org/es/):** El motor principal para ejecutar el Backend y el Frontend. (Asegúrate de instalar la versión LTS).
2. **[Docker Desktop](https://www.docker.com/products/docker-desktop/):** Necesario para levantar la base de datos PostgreSQL de forma automatizada sin ensuciar tu sistema operativo. **Debes abrir este programa y esperar a que esté en verde ("Running") antes de seguir.**
3. **[Git](https://git-scm.com/):** Para clonar el repositorio.
4. **Visual Studio Code:** Recomendado como editor de código.

---

# 4. Guía de Instalación y Ejecución Paso a Paso

## Opción A: Ejecución Completa con Docker (Recomendada — Full-Stack)

El proyecto incluye archivos Dockerfile independientes en Aplicacion/Backend y Aplicacion/Frontend, orquestados junto a PostgreSQL 15 desde Fase2/Evidencias_De_Sistema/docker-compose.yml.

## Paso 1: Clonar el repositorio

```bash

git clone https://github.com/Jeankaled/HuellitasSeguras.git
cd HuellitasSeguras

```

## Paso 2: Configurar variables de entorno desde .env.example

Copia las plantillas de ejemplo (sin credenciales reales expuestas en el repositorio) y completa tus valores locales si lo deseas:

```bash

cp Fase2/Evidencias_De_Sistema/Aplicacion/Backend/.env.example Fase2/Evidencias_De_Sistema/Aplicacion/Backend/.env
cp Fase2/Evidencias_De_Sistema/Aplicacion/Frontend/.env.example Fase2/Evidencias_De_Sistema/Aplicacion/Frontend/.env

```

## Paso 3: Construir imágenes (Dockerfile) y levantar los 3 contenedores
```bash

cd Fase2/Evidencias_De_Sistema
docker compose up --build -d

```

(Docker construirá las imágenes de Backend y Frontend desde sus respectivos Dockerfile, levantará PostgreSQL 15 y ejecutará automáticamente init.sql para crear el esquema Multi-Tenant).

## Paso 4: Poblar la base de datos con datos iniciales (seeder.js)

```bash

docker exec -it backend_huellitas node seeder.js

```

# Paso 5: Acceder a la aplicación

* Frontend (Interfaz Web): http://localhost:5173

* Backend (API REST): http://localhost:3000

* Base de Datos (PostgreSQL 15): localhost:5432

# Opción B: Ejecución Manual en Modo Desarrollo (Solo BD en Docker)

Si prefieres levantar Node.js y Vite directamente en tu máquina local:

### 1. Base de datos: Entra a Fase2/Evidencias_De_Sistema/Base_Datos y ejecuta docker compose up -d.

### 2. Backend: Entra a Fase2/Evidencias_De_Sistema/Aplicacion/Backend, copia .env.example a .env, ejecuta npm install, luego node seeder.js y finalmente npm run dev.

### 3. Frontend: Entra a Fase2/Evidencias_De_Sistema/Aplicacion/Frontend, copia .env.example a .env, ejecuta npm install y luego npm run dev.

## 5. Credenciales de Prueba (Testing)

Si ejecutaste el comando node seeder.js en el Paso 3, tu base de datos ya está poblada. Ve al navegador (al enlace del Frontend) e inicia sesión con cualquiera de estos dos perfiles Multi-Tenant:
##
Refugio 1 (Patitas):

Usuario: admin@patitas.cl

Clave: admin123
##
Refugio 2 (Fundacion Esperanza):

Usuario: admin@esperanza.cl

Clave: admin123

---

## 6. Integrantes del equipo y roles
| Integrante | Rol |
|---|---|
| Ávila, Jean  | Backend Developer / Product Owner |
| Quezada, Bárbara |	Frontend Developer / Scrum Master | 

---
## 7. Metodología de trabajo

Utilizamos Metodología Ágil basada en el marco de trabajo Scrum, adaptado para un equipo de dos personas. Organizamos el desarrollo en iteraciones cortas (Sprints de 2 a 3 semanas) para asegurar entregas funcionales incrementales. Para la gestión del Product Backlog, tareas (En proceso, En rRevision, Entregado) y seguimiento del proyecto utilizamos el tablero Kanban de Trello. El control de versiones se gestiona con Git Flow en GitHub, utilizando ramas por característica (feature/) y protegiendo las ramas main y develop mediante Pull Requests.

---
## 8. Arquitectura de la solución

El sistema opera bajo un modelo SaaS Multi-Tenant (multi-inquilino) que asegura la separación, integridad y privacidad de la información visual y de bases de datos entre las distintas organizaciones:

* Frontend (SPA en React + Vite + TailwindCSS): Interfaz responsiva (Mobile-First) desplegada en Cloudflare Pages, con inyección dinámica de logotipo y colores corporativos por organización.

* Backend (API REST en Node.js + Express): Centraliza la lógica de negocio, validación de RUT, control de acceso mediante tokens JWT, carga de archivos con Multer y generación de contratos con PDFKit. Desplegado en AWS EC2 bajo PM2 con despliegue continuo (GitHub Actions).

* Base de Datos (PostgreSQL 15): Contenerizada con Docker, aislando los registros de cada organización mediante llaves foráneas (refugio_id).

---
## 9. Sección de innovación (documento de cierre)

- **¿Qué problema resuelve?** La informalidad administrativa y la falta de trazabilidad en las adopciones de animales en Chile. Las fundaciones operan con papel o Excel, lo que genera una desconexión legal con el Registro Nacional de Mascotas y pérdida del rastro de adoptantes, dificultando que las normativas de tenencia responsable se cumplan.
- **¿Qué hace diferente a la solución?** No es un simple software de gestión veterinaria, sino una plataforma con enfoque probatorio y legal que incorpora el marco regulatorio nacional. Su arquitectura Multi-Tenant permite que organizaciones sin recursos alojen sus datos de forma segregada y segura, aplicando Firma Electrónica Simple (FES) apoyada en sellos de tiempo y códigos de un solo uso (OTP).
- **¿Qué valor agrega?** Empodera a las organizaciones al estandarizar los requisitos de adopción (validación algorítmica de RUT, doble factor de contacto) y automatiza un "Botón Rojo": un módulo que genera expedientes legales completos e inmutables listos para que los refugios ejerzan su facultad de querellarse formalmente ante casos de abandono o maltrato animal.

---
