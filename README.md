# 🎯 PostulateApp

Bot automatizado de búsqueda de ofertas de trabajo en Computrabajo Argentina con filtros inteligentes.

## 🚀 Características

- 🔍 **Búsqueda automática** diaria en Computrabajo
- 🎯 **Filtros inteligentes** con palabras clave requeridas/excluidas
- 📊 **Dashboard web** simple y funcional
- 📥 **Exportación a CSV**
- 🔔 Sistema de notificaciones (ofertas nuevas)
- 💾 Base de datos SQLite local

## 📦 Instalación

1. Clonar el repositorio:
```bash
git clone <tu-repo>
cd postulateApp

Instalar dependencias:

bashnpm install

Crear archivo .env:

PORT=3000

Ejecutar:

bashnpm start

Abrir en el navegador: http://localhost:3000

🛠️ Tecnologías

Backend: Node.js, Express
Scraping: Cheerio, Axios
Base de datos: SQLite (better-sqlite3)
Cron: node-cron
Frontend: HTML, CSS, JavaScript vanilla

📋 Uso

Configurar filtros: Define palabras clave, ubicaciones y exclusiones
Buscar manualmente: Ejecuta búsquedas cuando quieras
Búsqueda automática: Se ejecuta todos los días a las 9:00 AM
Exportar: Descarga todas tus ofertas en CSV

⚙️ Configuración de filtros
Ejemplo de filtro predeterminado:

Palabras clave: .net, node.js, postgresql, react
Excluidas: fullstack, java, trainee
Ubicaciones: argentina, remoto, latam

📝 Scripts disponibles

npm start - Iniciar servidor en producción
npm run dev - Iniciar con nodemon (auto-reload)

⏰ Cambiar horario de búsqueda automática

// Todos los días a las 9:00 AM
cron.schedule('0 9 * * *', runAutomaticSearch);

// Otros ejemplos:
// cron.schedule('0 */6 * * *', ...); // Cada 6 horas
// cron.schedule('*/30 * * * *', ...); // Cada 30 minutos

⚠️ Disclaimer
Este proyecto es solo para uso educativo y personal. Respeta los términos de servicio de Computrabajo.