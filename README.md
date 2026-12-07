# El Álbum Mágico — Galería Web Protegida para Selección de Fotos

Aplicación web estética, accesible y optimizada para móviles diseñada para que tus clientes seleccionen sus fotografías favoritas con un **cronómetro programable**, mientras tú administras galerías, subes fotos y consultas las selecciones desde un **panel de administrador con contraseña**.

## Características principales

- **Portal Cliente (`/`)**:
  - Acceso simple mediante **usuario de galería** (admite enlace directo `/?u=usuario`).
  - **Cronómetro sincronizado con el servidor**: se activa exactamente a la hora configurada al crear la galería (sala de espera con cuenta regresiva si aún no empieza, temporizador en vivo mientras está activa, y cierre automático al finalizar).
  - **Selección táctil optimizada para móvil**: barra inferior fija con contador en tiempo real, filtro *Todas / Seleccionadas*, cambio entre cuadrícula y vista amplia, y confirmación con nota opcional.
  - **Protección avanzada de imágenes**:
    - Sin zoom (bloqueo de pinch-to-zoom, doble toque, gestos y `Ctrl/Cmd + rueda / +/-`).
    - Sin click derecho, arrastrar ni descarga directa (renderizado en `<canvas>` con capa escudo anti-pulsación larga + pruebas de resolución limitada con marca de agua).
    - Escudo negro instantáneo (`#000000`) ante teclas de captura (`PrintScreen`, `Win+Shift+S`, `Cmd+Shift+3/4/5`), pérdida de foco (`blur` / cambio de pestaña), impresión (`Ctrl+P` / `@media print`) o inspección.
- **Panel de Administrador (`/admin`)**:
  - Acceso protegido con contraseña cifrada (`scrypt` + cookie `httpOnly` firmada).
  - Crear y editar galerías con usuario único, fecha/hora de inicio del cronómetro, duración o fecha de cierre, límite opcional de selección y marca de agua personalizada.
  - Subida múltiple de fotos (arrastrar y soltar) con generación automática de pruebas protegidas con marca de agua.
  - Vista exclusiva de **fotos seleccionadas por el cliente**, copia en un clic de nombres de archivo para Lightroom / Capture One y exportación a CSV.
  - Cambio de contraseña y nombre del estudio desde el panel.

## Cómo ejecutar

```bash
npm install
npm start
```

- **Portal Cliente**: `http://localhost:3000` (usuario demo inicial: `sofia-mateo`)
- **Panel Admin**: `http://localhost:3000/admin` (contraseña inicial por defecto: `admin1234`, modificable desde *Seguridad* o mediante la variable de entorno `ADMIN_PASSWORD`)

## Variables de entorno opcionales

- `PORT`: Puerto del servidor (por defecto `3000`).
- `ADMIN_PASSWORD`: Contraseña inicial del administrador al crear la base de datos por primera vez.
- `STUDIO_NAME`: Nombre inicial del estudio.
