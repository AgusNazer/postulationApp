require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');
const { jobQueries, filterQueries } = require('./database');
const scraper = require('./scraper');
const { exportToCSV } = require('./csvExporter');
const { setupDefaultFilters } = require('./defaultFilters');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));
app.use('/exports', express.static(path.join(__dirname, '../exports')));

// Configurar filtros predeterminados al iniciar
setupDefaultFilters();

// ==================== RUTAS DE FILTROS ====================

app.get('/api/filters', (req, res) => {
  try {
    const filters = filterQueries.getAll.all();
    res.json(filters);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/filters', (req, res) => {
  try {
    const { name, required_keywords, excluded_keywords, locations } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'El nombre es requerido' });
    }
    
    const result = filterQueries.insert.run(
      name,
      required_keywords || '',
      excluded_keywords || '',
      locations || '',
      1
    );
    
    res.json({ 
      success: true, 
      id: result.lastInsertRowid,
      message: 'Filtro creado exitosamente' 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/filters/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, required_keywords, excluded_keywords, locations } = req.body;
    
    filterQueries.update.run(
      name,
      required_keywords || '',
      excluded_keywords || '',
      locations || '',
      id
    );
    
    res.json({ success: true, message: 'Filtro actualizado' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/filters/:id/toggle', (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;
    
    filterQueries.toggle.run(is_active ? 1 : 0, id);
    res.json({ success: true, message: 'Filtro actualizado' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/filters/:id', (req, res) => {
  try {
    const { id } = req.params;
    filterQueries.delete.run(id);
    res.json({ success: true, message: 'Filtro eliminado' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== RUTAS DE OFERTAS ====================

app.get('/api/jobs', (req, res) => {
  try {
    const jobs = jobQueries.getAll.all();
    const stats = jobQueries.getStats.get();
    res.json({ jobs, stats });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/jobs/new', (req, res) => {
  try {
    const jobs = jobQueries.getNew.all();
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/jobs/filtered', (req, res) => {
  try {
    const jobs = jobQueries.getFiltered.all();
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/stats', (req, res) => {
  try {
    const stats = jobQueries.getStats.get();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/jobs/:id/read', (req, res) => {
  try {
    const { id } = req.params;
    jobQueries.markAsRead.run(id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/jobs/read-all', (req, res) => {
  try {
    jobQueries.markAllAsRead.run();
    res.json({ success: true, message: 'Todas las ofertas marcadas como leídas' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/jobs/:id', (req, res) => {
  try {
    const { id } = req.params;
    jobQueries.deleteJob.run(id);
    res.json({ success: true, message: 'Oferta eliminada' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== BÚSQUEDA ====================

app.post('/api/search', async (req, res) => {
  try {
    const activeFilters = filterQueries.getActive.all();
    
    if (activeFilters.length === 0) {
      return res.status(400).json({ 
        error: 'No hay filtros activos. Crea o activa al menos un filtro.' 
      });
    }
    
    const result = await scraper.searchAndSave(activeFilters);
     // Mostrar información más completa
    console.log(`\n📊 RESUMEN:`);
    console.log(`   🔍 Total encontradas: ${result.totalFound || 0}`);
    console.log(`   🆕 Nuevas guardadas: ${result.savedCount}`);
    console.log(`   🚫 Filtradas: ${result.filteredCount}`);
    console.log(`   ♻️ Duplicadas (ya existían): ${result.duplicateCount || 0}`);
    
    res.json({ 
      success: true, 
      savedCount: result.savedCount,
      filteredCount: result.filteredCount,
      message: `${result.savedCount} ofertas nuevas guardadas, ${result.filteredCount} filtradas` 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== EXPORTAR CSV ====================

app.get('/api/export/csv', async (req, res) => {
  try {
    const result = await exportToCSV();
    res.json({ 
      success: true, 
      filename: result.filename,
      count: result.count,
      downloadUrl: `/exports/${result.filename}`
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// Agregar esta ruta temporal en server.js para testing
app.delete('/api/jobs/clear-all', (req, res) => {
  try {
    const db = require('./database').db;
    db.prepare('DELETE FROM jobs').run();
    res.json({ success: true, message: 'Todas las ofertas eliminadas' });
    console.log('ofertas borradas');
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== BÚSQUEDA AUTOMÁTICA ====================

async function runAutomaticSearch() {
  console.log('\n⏰ Ejecutando búsqueda automática...');
  
  try {
    const activeFilters = filterQueries.getActive.all();
    
    if (activeFilters.length === 0) {
      console.log('⚠️ No hay filtros activos');
      return;
    }
    
    const result = await scraper.searchAndSave(activeFilters);
    
    console.log(`✅ Búsqueda completada: ${result.savedCount} nuevas, ${result.filteredCount} filtradas`);
    
    // Exportar automáticamente si hay ofertas nuevas
    if (result.savedCount > 0) {
      await exportToCSV();
    }
  } catch (error) {
    console.error('❌ Error en búsqueda automática:', error);
  }
}

// Ejecutar búsqueda todos los días a las 9:00 AM
cron.schedule('0 9 * * *', runAutomaticSearch);

// También puedes descomentar para testing (cada 30 minutos):
// cron.schedule('*/30 * * * *', runAutomaticSearch);

// ==================== SERVIR FRONTEND ====================
// IMPORTANTE: Este debe ir AL FINAL, después de TODAS las rutas API
app.get((req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// ==================== INICIAR SERVIDOR ====================
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`⏰ Búsqueda automática programada todos los días a las 9:00 AM`);
  console.log(`📊 Dashboard disponible en http://localhost:${PORT}`);
});