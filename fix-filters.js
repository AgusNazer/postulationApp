const { db } = require('./src/database');

console.log('🔧 Limpiando filtros...');

// Eliminar filtros vacíos
const result1 = db.prepare("DELETE FROM filters WHERE required_keywords = ''").run();
console.log(`✅ Eliminados ${result1.changes} filtros vacíos`);

// Actualizar filtro "backend fullstack"
const result2 = db.prepare(`
  UPDATE filters 
  SET required_keywords = 'net,dotnet,node,nodejs,javascript,typescript,react,backend,desarrollador,developer,fullstack,full stack',
      locations = 'argentina,remoto,remote,caba,buenos aires,presencial,latam'
  WHERE name = 'backend fullstack'
`).run();
console.log(`✅ Actualizado filtro "backend fullstack" (${result2.changes} cambios)`);

// Mostrar filtros actuales
const filters = db.prepare("SELECT * FROM filters").all();
console.log('\n📋 Filtros actuales:');
filters.forEach(f => {
  console.log(`\n  - ${f.name}`);
  console.log(`    Keywords: ${f.required_keywords}`);
  console.log(`    Excluidas: ${f.excluded_keywords}`);
  console.log(`    Ubicaciones: ${f.locations}`);
  console.log(`    Activo: ${f.is_active ? '✓' : '✗'}`);
});

console.log('\n✅ ¡Listo!');