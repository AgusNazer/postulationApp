const { filterQueries } = require('./database');

function setupDefaultFilters() {
  const filters = filterQueries.getAll.all();
  
  // Si ya hay filtros, no crear los predeterminados
  if (filters.length > 0) {
    console.log(`✅ Ya existen ${filters.length} filtros configurados`);
    return;
  }

  // Filtro principal basado en los requerimientos
const defaultFilter = {
  name: 'Backend .NET/Node.js - Argentina/Remoto',
  required_keywords: 'net,node,nodejs,backend,desarrollador,developer, react, sql',
  excluded_keywords: 'senior',
  locations: 'argentina,remoto,remote,latam,capital federal,buenos aires'
  
};


  try {
    filterQueries.insert.run(
      defaultFilter.name,
      defaultFilter.required_keywords,
      defaultFilter.excluded_keywords,
      defaultFilter.locations,
      1 // activo
    );

    console.log('✅ Filtro predeterminado creado exitosamente');
    console.log(`   Palabras clave: ${defaultFilter.required_keywords}`);
    console.log(`   Excluidas: ${defaultFilter.excluded_keywords}`);
    console.log(`   Ubicaciones: ${defaultFilter.locations}`);
    console.log(defaultFilter);
  } catch (err) {
    console.error('Error creando filtro predeterminado:', err.message);
  }
}

module.exports = { setupDefaultFilters };