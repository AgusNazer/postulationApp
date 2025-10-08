const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const path = require('path');
const { jobQueries } = require('./database');

async function exportToCSV() {
  const timestamp = new Date().toISOString().split('T')[0];
  const filename = `ofertas_${timestamp}.csv`;
  const filepath = path.join(__dirname, '../exports', filename);

  // Crear carpeta exports si no existe
  const fs = require('fs');
  const exportDir = path.join(__dirname, '../exports');
  if (!fs.existsSync(exportDir)) {
    fs.mkdirSync(exportDir);
  }

  const csvWriter = createCsvWriter({
    path: filepath,
    header: [
      { id: 'id', title: 'ID' },
      { id: 'title', title: 'Título' },
      { id: 'company', title: 'Empresa' },
      { id: 'location', title: 'Ubicación' },
      { id: 'salary', title: 'Salario' },
      { id: 'url', title: 'URL' },
      { id: 'posted_date', title: 'Fecha Publicación' },
      { id: 'match_score', title: 'Puntuación' },
      { id: 'created_at', title: 'Fecha Guardado' }
    ]
  });

  const jobs = jobQueries.getAll.all();

  await csvWriter.writeRecords(jobs);

  console.log(`📄 CSV exportado: ${filename}`);
  return { filename, filepath, count: jobs.length };
}

module.exports = { exportToCSV };