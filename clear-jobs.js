const { db } = require('./src/database');

console.log('🗑️ Limpiando ofertas...');
const result = db.prepare("DELETE FROM jobs").run();
console.log(`✅ Eliminadas ${result.changes} ofertas`);