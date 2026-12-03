# workspace-platform-app

Aplicación web de Workspace Platform para organizar proyectos y recursos.

La portada permite consultar, crear, renombrar y eliminar espacios guardados en PostgreSQL a través de FastAPI. Usa HTML, CSS y JavaScript, sin dependencias de compilación, y conserva las páginas iniciales de Japan, Recetas y Personal Library.

Se ha copiado desde [`web/` de gcp-infra-foundation](https://github.com/danielmarquisg/gcp-infra-foundation/tree/53184b83695399d9a6ed8157766eeb38fdb78ba2/web) para que la aplicación pueda evolucionar por separado de la infraestructura. Los archivos originales se conservan allí durante la transición.

## Probar en local

Arranca la web, la API y PostgreSQL con Docker Compose como se explica en «Arrancar la aplicación». Si es la primera vez, aplica después el SQL de «Preparar los workspaces». La portada y las peticiones a la API comparten el puerto `8080`.

Abre [la portada](http://127.0.0.1:8080/). Al cargar, `workspaces.js` consulta `GET /api/workspaces` y muestra las tarjetas con los nombres de PostgreSQL. La página distingue entre carga, lista vacía y error de conexión.

Los ids `1`, `2` y `3` del SQL inicial conservan sus enlaces a Japan, Recetas y Personal Library. Los enlaces dependen del identificador, por lo que renombrar un espacio mantiene su página. Los demás espacios enlazan a una página de detalle compartida, `workspace.html?id=...`, que consulta su nombre en PostgreSQL mediante la API.

La web utiliza la ruta relativa `/api/workspaces`. El navegador envía las peticiones al mismo origen que sirve la portada y Nginx las dirige al servicio `api:8000`, retirando el prefijo `/api/`. Por ejemplo, `/api/workspaces` llega a FastAPI como `/workspaces`. Al compartir origen, la web ya no necesita CORS ni una dirección de API fija en JavaScript.

Para comprobar el recorrido completo:

1. Escribe un nombre en el formulario de la portada y pulsa «Crear espacio»: debe aparecer la tarjeta, el campo queda vacío y se muestra «Espacio creado».
2. Recarga la portada para comprobar que el espacio sigue guardado.
3. Pulsa «Renombrar» en su tarjeta: el campo debe mostrar el nombre guardado. Cambia el nombre y pulsa «Guardar»; debe actualizarse la tarjeta. Recarga para comprobar que se conserva.
4. Abre de nuevo el formulario, cambia el nombre y pulsa «Cancelar»: la tarjeta debe conservar el nombre guardado.
5. Pulsa «Eliminar» y cancela la confirmación: la tarjeta debe seguir visible y el espacio debe conservarse al recargar.
6. Vuelve a pulsar «Eliminar» y confirma el borrado: debe desaparecer la tarjeta y mostrarse «Espacio eliminado». Recarga para comprobar que no vuelve a aparecer.
7. Mantén la web arrancada, detén la API con `docker compose stop api` e intenta crear un espacio: debe aparecer el error de creación y conservarse el nombre escrito. Vuelve a arrancarla con `docker compose start api` para reintentar. Comprueba también el renombrado con otro espacio de prueba: si falla, el formulario debe conservar lo escrito y permitir otro intento. Para probar el borrado, confirma la eliminación de ese espacio con la API detenida: la tarjeta debe mantenerse y mostrar un error; al recuperar la API, debe permitir reintentar.

El formulario envía el nombre como JSON mediante `POST /api/workspaces`. Rechaza nombres vacíos o con solo espacios antes de enviarlos; la API mantiene su validación. Mientras se carga el listado o se guarda un espacio, el botón queda deshabilitado para evitar peticiones repetidas. Si la creación falla, el campo conserva el nombre para poder reintentar.

Cada tarjeta permite editar su nombre con `PATCH /api/workspaces/{workspace_id}`. El formulario utiliza la misma validación de nombres que la creación y bloquea los controles mientras guarda para evitar que se solape con la creación o el borrado. Al terminar, actualiza esa tarjeta con el nombre confirmado por la API, manteniendo su identificador y su enlace. Cancelar vuelve a la tarjeta sin enviar cambios; al abrir de nuevo el formulario se recupera el nombre guardado. Los controles están fuera del enlace para que editar no abra la página del espacio.

«Eliminar» abre una confirmación dentro de la página con el nombre guardado. «Cancelar» o la tecla `Esc` la cierran sin borrar. «Eliminar espacio» confirma la operación y envía `DELETE /api/workspaces/{workspace_id}`. El borrado elimina el registro de PostgreSQL y no se puede deshacer. La tarjeta se retira solo cuando la API responde con HTTP `204`; si falla, sigue visible y permite volver a intentarlo. Mientras se elimina, los controles quedan deshabilitados. Al borrar el último espacio, se muestra el aviso de lista vacía.

### Abrir un workspace

Crea un espacio y pulsa «Ver workspace» en su tarjeta. La página `workspace.html` lee el parámetro `id` de la URL y consulta `GET /api/workspaces/{workspace_id}`. Muestra el nombre guardado en la cabecera y en el título de la pestaña, y un aviso de que todavía no tiene contenido. «Volver» abre la portada.

La página distingue entre carga, identificador inválido, espacio inexistente y error de conexión. Una URL sin id, o con un valor como `abc`, muestra el aviso de identificador inválido sin consultar la API. Si se elimina el espacio y se vuelve a abrir su URL, muestra «Espacio no encontrado».

Para comprobar que el detalle utiliza los datos guardados, renombra el espacio en la portada y vuelve a abrirlo: debe mostrar el nombre actualizado. Si la API está detenida, muestra un error y permite volver a la portada o recargar tras recuperarla.

## Probar con Docker

Compose construye la imagen web con el `Dockerfile` y copia `nginx.conf` a la configuración de Nginx. Esta configuración sirve los archivos estáticos y envía `/api/` a FastAPI a través de la red de Compose. La imagen necesita esa red y el servicio `api` para arrancar; el recorrido de prueba utiliza el Compose completo.

Comprueba la portada, `/japan/`, `/recetas/` y `/personal-library/`, junto con sus enlaces y estilos. Si cambias los archivos de la web o `nginx.conf`, repite `docker compose up -d --build --wait` para incorporarlos a la imagen.

Si Nginx no puede conectar con la API, limita ese intento a tres segundos y devuelve un error `502` o `504`. La portada sigue disponible y muestra los mensajes de error que ya utiliza para las operaciones fallidas.

Para validar la configuración y consultar los mensajes de Nginx:

```bash
docker compose exec web nginx -t
docker compose logs web
```

Usa la barra final en las rutas de los espacios, o abre su `index.html`: con un puerto local como `8080`, la redirección actual de Nginx para las rutas sin barra apunta al puerto `80`. Los enlaces de la aplicación ya abren los archivos `index.html`.

La imagen incorpora la web y fija la base de Nginx por digest para mantener una compilación reproducible. La construcción, las pruebas y la publicación en GHCR mediante GitHub Actions se añadirán en PR posteriores.

## Arrancar la aplicación

Docker Compose arranca tres servicios: `web` con Nginx, `api` con FastAPI y `db` con PostgreSQL 16. El `Dockerfile` original construye la web y `Dockerfile.api` construye la API.

Desde la raíz del repositorio, crea la configuración local si todavía no tienes un `.env`:

```bash
cp .env.example .env
```

Edita `.env` y asigna una contraseña a `POSTGRES_PASSWORD`. Este archivo está excluido de Git para evitar publicar credenciales; `.env.example` sirve como plantilla y se guarda sin contraseña.

Si tienes Uvicorn o el servidor web de Python ejecutándose en una terminal, detenlos con `Ctrl+C` para liberar los puertos `8000` y `8080`. Después, construye las imágenes y arranca los tres servicios:

```bash
docker compose up -d --build --wait
docker compose ps
docker compose exec db psql -U workspace -d workspace -c "SELECT current_database();"
```

Compose espera a que PostgreSQL esté preparado antes de iniciar la API y a que la API esté preparada antes de iniciar la web. El health check de la API consulta `/health/db` y el de la web comprueba que Nginx sirve la portada. Así, `--wait` termina cuando los tres servicios están listos. Cuando Compose actualiza o reinicia la API, también reinicia la web para que Nginx vuelva a resolver la dirección del servicio. Estas comprobaciones no necesitan que la tabla `workspaces` exista todavía.

Dentro de la red de Compose, la API conecta con `db:5432`. Compose define esa `DATABASE_URL` y pasa la contraseña de `.env` al arrancar. La dirección `127.0.0.1` de `.env.example` se conserva para ejecutar Uvicorn fuera de Docker.

`Dockerfile.api.dockerignore` limita la construcción a `requirements.txt` y los archivos Python de `api/`; la contraseña y el entorno virtual no se incluyen en la imagen. La API se ejecuta con un usuario sin permisos de administrador. Si cambias su código o sus dependencias, repite `docker compose up -d --build --wait` para reconstruirla. Para consultar sus mensajes de arranque o errores, usa `docker compose logs api`.

La entrada de la aplicación es `127.0.0.1:8080`. Conservamos el acceso directo a la API en `127.0.0.1:8000` y a PostgreSQL en `127.0.0.1:5432` para las pruebas locales. La base y el usuario se llaman `workspace`; la contraseña se toma de `POSTGRES_PASSWORD` en `.env`. Esta configuración es solo para desarrollo local.

PostgreSQL establece la contraseña al inicializar un volumen vacío. Si la base de datos ya tiene datos, cambiar `.env` no cambia la contraseña del usuario existente.

Los datos se guardan en el volumen `postgres_data` y se conservan al detener y volver a crear el contenedor. Para detener y retirar los contenedores conservando los datos:

```bash
docker compose down
```

## Preparar los workspaces

Con PostgreSQL arrancado, aplica el archivo SQL desde la raíz del repositorio:

```bash
docker compose exec -T db psql -U workspace -d workspace -v ON_ERROR_STOP=1 < db/001_create_workspaces.sql
```

El archivo crea la tabla `workspaces`, con un identificador generado por PostgreSQL y un nombre, y carga Japan, Recetas y Personal Library. La creación y la carga se ejecutan en una sola transacción.

Ejecuta este paso una sola vez por base de datos. Si la tabla ya existe, el comando falla antes de cargar los datos. Al reiniciar el contenedor, la tabla y los espacios se conservan en el volumen.

## Probar la API

Con PostgreSQL arrancado, FastAPI puede comprobar la conexión ejecutando `SELECT 1`. Esta consulta verifica el acceso desde la API sin modificar datos.

La dirección de conexión se configura con `DATABASE_URL` y la contraseña se toma de `POSTGRES_PASSWORD`. Compose proporciona ambas variables al contenedor.

Los endpoints comparten la función `database_connection`, que lee la configuración y gestiona una conexión por operación. Al terminar, confirma los cambios si todo ha ido bien o los revierte si la operación falla, y cierra la conexión.

Los ejemplos siguientes pasan por Nginx en el puerto `8080`. FastAPI mantiene las rutas internas sin `/api`; `--root-path /api` en Uvicorn informa del prefijo público para que [la documentación de la API](http://127.0.0.1:8080/api/docs) genere sus direcciones correctamente.

Con la aplicación arrancada, comprueba la conexión:

```bash
curl -i http://127.0.0.1:8080/api/health/db
```

Si puede consultar PostgreSQL, responde con HTTP `200` y `{"status":"ok"}`. Si falta configuración o la conexión falla, responde con HTTP `503` y `{"detail":"Base de datos no disponible"}`, sin mostrar credenciales ni detalles internos.

`GET /api/health` comprueba que la API responde y funciona aunque PostgreSQL esté detenido.

Para consultar los espacios guardados en la tabla:

```bash
curl -i http://127.0.0.1:8080/api/workspaces
```

`GET /api/workspaces` devuelve los campos `id` y `name`, ordenados por identificador. Si la tabla está vacía, devuelve `[]`. Si falta configuración o falla la consulta, responde con HTTP `503` y `{"detail":"No se han podido consultar los espacios"}`.

### Consultar un workspace

Permite recuperar un espacio concreto sin descargar el listado completo. Elige un identificador de `GET /api/workspaces` y sustituye el `1` del ejemplo:

```bash
curl -i http://127.0.0.1:8080/api/workspaces/1
```

`GET /api/workspaces/{workspace_id}` devuelve HTTP `200` con un objeto que contiene `id` y `name`. La consulta se filtra por identificador y utiliza un parámetro SQL.

Si el espacio no existe, responde con HTTP `404` y `{"detail":"Espacio no encontrado"}`. Un identificador que no se pueda interpretar como entero, como `abc`, devuelve HTTP `422`.

Si falta configuración o falla la consulta en PostgreSQL, devuelve HTTP `503` con `{"detail":"No se ha podido consultar el espacio"}`.

### Crear un workspace

Con la tabla preparada y la API en marcha, envía el nombre del nuevo espacio:

```bash
curl -i -X POST http://127.0.0.1:8080/api/workspaces \
  -H 'Content-Type: application/json' \
  --data '{"name":"Fotografía"}'
```

`POST /api/workspaces` guarda el espacio y responde con HTTP `201`, el identificador generado por PostgreSQL y el nombre guardado. Cada petición válida crea un registro nuevo.

El nombre es obligatorio y debe ser texto. Se eliminan los espacios de los extremos antes de comprobar que tenga contenido. Si falta, está vacío o contiene solo espacios, la API responde con HTTP `422` sin crear el registro.

El nombre se envía como parámetro de la consulta SQL para mantener los datos separados de la instrucción. Si falta configuración o falla la operación en PostgreSQL, la API devuelve HTTP `503` con `{"detail":"No se ha podido crear el espacio"}`.

Para comprobar que se ha guardado, vuelve a consultar:

```bash
curl -i http://127.0.0.1:8080/api/workspaces
```

### Renombrar un workspace

Consulta `GET /api/workspaces` y elige el identificador del espacio que quieres renombrar. Sustituye el `4` de este ejemplo por ese identificador:

```bash
curl -i -X PATCH http://127.0.0.1:8080/api/workspaces/4 \
  -H 'Content-Type: application/json' \
  --data '{"name":"Fotografía de viajes"}'
```

`PATCH /api/workspaces/{workspace_id}` modifica el nombre y responde con HTTP `200`, el mismo identificador y el nombre guardado. La actualización se filtra por id y utiliza parámetros SQL.

El nombre sigue las mismas reglas que al crear un espacio: es obligatorio, se recortan los extremos y debe tener contenido. Un nombre inválido o un identificador que no se pueda interpretar como entero devuelve HTTP `422`.

Si el identificador no existe, responde con HTTP `404` y `{"detail":"Espacio no encontrado"}`. Si falta configuración o falla la operación en PostgreSQL, responde con HTTP `503` y `{"detail":"No se ha podido renombrar el espacio"}`.

Vuelve a consultar `GET /api/workspaces` para comprobar el cambio. La operación conserva el identificador y la cantidad de espacios.

### Eliminar un workspace

Crea un espacio de prueba para comprobar el borrado:

```bash
curl -i -X POST http://127.0.0.1:8080/api/workspaces \
  -H 'Content-Type: application/json' \
  --data '{"name":"Prueba de borrado"}'
```

Usa el identificador que devuelve la creación. Sustituye el `5` de este ejemplo por ese identificador:

```bash
curl -i -X DELETE http://127.0.0.1:8080/api/workspaces/5
```

`DELETE /api/workspaces/{workspace_id}` elimina el registro de PostgreSQL y responde con HTTP `204`, sin cuerpo, después de confirmar la transacción. La consulta se filtra por id y utiliza un parámetro SQL.

Vuelve a consultar `GET /api/workspaces` para comprobar que el espacio de prueba ya no aparece y que los demás se conservan. Si repites el borrado del mismo identificador, devuelve HTTP `404` con `{"detail":"Espacio no encontrado"}` porque el registro ya no existe.

Un identificador que no se pueda interpretar como entero devuelve HTTP `422`. Si falta configuración o falla la operación en PostgreSQL, responde con HTTP `503` y `{"detail":"No se ha podido eliminar el espacio"}`.

Para detener solo la API, usa `docker compose stop api`; para volver a arrancarla, `docker compose start api`.

### Ejecutar la API sin Docker

Para probar la API directamente con recarga automática mientras editas Python, puedes ejecutar Uvicorn en tu entorno virtual. Este modo sirve para las consultas directas al puerto `8000`; la web de Compose sigue conectando al contenedor `api`. Detén primero la API de Compose para liberar el puerto y mantén PostgreSQL arrancado:

```bash
docker compose stop api
docker compose up -d --wait db
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn api.main:app --env-file .env --host 127.0.0.1 --port 8000 --reload
```

En este caso, Uvicorn carga `.env`: `DATABASE_URL` debe apuntar a `postgresql://workspace@127.0.0.1:5432/workspace`, como en `.env.example`. Conserva la contraseña de tu base de datos. Para detener este proceso, pulsa `Ctrl+C`.

Para comprobar este proceso local, usa `curl -i http://127.0.0.1:8000/health/db`. Para volver al recorrido de la web, detén Uvicorn y ejecuta `docker compose up -d --build --wait`.
