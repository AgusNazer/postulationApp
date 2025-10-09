const axios = require('axios');
const cheerio = require('cheerio');
const { jobQueries } = require('./database');

class ComputrabajoScraper {
  constructor() {
    this.baseUrl = 'https://www.computrabajo.com.ar';
  }

  // Verificar si una oferta cumple con los filtros
applyFilters(job, filter) {
  // Normalizar texto: lowercase + remover puntos y caracteres especiales
  const normalize = (text) => {
    return text
      .toLowerCase()
      .replace(/\./g, '') // quitar puntos
      .replace(/\s+/g, ' ') // normalizar espacios
      .trim();
  };

  const title = normalize(job.title);
  const description = normalize(job.description || '');
  const location = normalize(job.location);
  const fullText = `${title} ${description} ${location}`;

  console.log('📄 Job normalizado:', { title, location, fullText: fullText.substring(0, 100) });

  // Parsear keywords normalizadas
  const requiredKeywords = filter.required_keywords 
    ? filter.required_keywords.split(',').map(k => normalize(k))
    : [];
  const excludedKeywords = filter.excluded_keywords 
    ? filter.excluded_keywords.split(',').map(k => normalize(k))
    : [];
  const allowedLocations = filter.locations 
    ? filter.locations.split(',').map(l => normalize(l))
    : [];

  console.log('🔑 Keywords normalizadas:', { requiredKeywords, excludedKeywords, allowedLocations });

  // Verificar palabras excluidas
  if (excludedKeywords.length > 0) {
    for (const keyword of excludedKeywords) {
      if (keyword && fullText.includes(keyword)) {
        console.log(`❌ Excluida por: ${keyword}`);
        return { pass: false, score: 0, reason: `Contiene palabra excluida: ${keyword}` };
      }
    }
  }

  // Verificar ubicación
if (allowedLocations.length > 0) {
  const locationMatch = allowedLocations.some(loc => {
    if (!loc) return false;
    // Buscar en el campo location O en el fullText
    return location.includes(loc) || fullText.includes(loc);
  });
  
  if (!locationMatch) {
    console.log(`❌ Ubicación no coincide. Buscaba: [${allowedLocations.join(', ')}] en: "${location}"`);
    return { pass: false, score: 0, reason: 'Ubicación no coincide' };
  }
  console.log(`✅ Ubicación OK`);
}

  // Contar palabras clave encontradas
  let matchScore = 0;
  const matchedKeywords = [];
  
  for (const keyword of requiredKeywords) {
    if (keyword && fullText.includes(keyword)) {
      matchScore++;
      matchedKeywords.push(keyword);
      console.log(`✅ Match encontrado: ${keyword}`);
    }
  }

  // Si NO hay palabras requeridas, pasar automáticamente
  if (requiredKeywords.length === 0) {
    console.log('⚠️ Sin keywords requeridas, pasa automáticamente');
    return { pass: true, score: 0, matched: [] };
  }

  // Si hay palabras requeridas, debe tener al menos una
  if (matchScore === 0) {
    console.log(`❌ No matchea ninguna keyword`);
    return { pass: false, score: 0, reason: 'No tiene ninguna palabra clave requerida' };
  }

  console.log(`✅ PASS con score ${matchScore}`);
  return { 
    pass: true, 
    score: matchScore,
    matched: matchedKeywords 
  };
}

  async searchJobs(searchTerms = ['desarrollador', 'programador'], location = '') {
    const allJobs = [];
    
    for (const term of searchTerms) {
      try {
        const searchUrl = `${this.baseUrl}/trabajo-de-${encodeURIComponent(term)}${location ? `-en-${encodeURIComponent(location)}` : ''}`;
        
        console.log(`🔍 Buscando: ${term} en ${searchUrl}`);

        const response = await axios.get(searchUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          timeout: 15000
        });

        const $ = cheerio.load(response.data);

        $('article[data-id]').each((i, element) => {
          try {
            const $el = $(element);
            
            const jobId = $el.attr('data-id') || `job_${Date.now()}_${i}`;
            const title = $el.find('a.js-o-link').first().text().trim();
            const company = $el.find('.fc_base').text().trim();
            const jobLocation = $el.find('.fs13').text().trim();
            const salary = $el.find('.tag').text().trim() || 'No especificado';
            const relativeUrl = $el.find('a.js-o-link').first().attr('href');
            const url = relativeUrl ? `${this.baseUrl}${relativeUrl}` : '';
            const postedDate = $el.find('.fs12').text().trim();

            if (title && url) {
              allJobs.push({
                job_id: jobId,
                title,
                company: company || 'No especificada',
                location: jobLocation || 'Argentina',
                salary,
                description: '',
                url,
                posted_date: postedDate || 'Reciente'
              });
            }
          } catch (err) {
            console.error('Error procesando oferta:', err.message);
          }
        });

        // Pequeña pausa entre requests
        await new Promise(resolve => setTimeout(resolve, 1000));

      } catch (error) {
        console.error(`❌ Error buscando "${term}":`, error.message);
      }
    }

    // Eliminar duplicados por job_id
    const uniqueJobs = Array.from(
      new Map(allJobs.map(job => [job.job_id, job])).values()
    );

    return uniqueJobs;
  }

  async saveJobsWithFilters(jobs, filters) {
    let savedCount = 0;
    let filteredCount = 0;
    let duplicateCount = 0;
    let passedAtLeastOne = false;

    for (const job of jobs) {
      let bestScore = 0;
      // let isFiltered = false;
      let bestMatch = null;
      let passedAtLeastOne = false;

      // Aplicar todos los filtros activos
      for (const filter of filters) {
      const result = this.applyFilters(job, filter);
      console.log(`Filtro:${filter.name}  pass=${result.pass} | score=${result.score}`);
      
      if (result.pass) {
        passedAtLeastOne = true;
        if (result.score > bestScore) {
          bestScore = result.score;
          bestMatch = result;
        }
      }
    }

    // ✅ Solo marcar como filtrada si no pasó ningún filtro
    const isFiltered = !passedAtLeastOne;

    try {

      console.log(`💾 Intentando guardar: ${job.title} (filtered: ${isFiltered}, score: ${bestScore})`);
      const result = jobQueries.insert.run(
        job.job_id,
        job.title,
        job.company,
        job.location,
        job.salary,
        job.description,
        job.url,
        job.posted_date,
        isFiltered ? 1 : 0,
        bestScore
      );
       console.log(`📊 Insert result:`, result);

      if (result.changes > 0) {
        if (isFiltered) {
          filteredCount++;
          console.log(`❌ Filtrada: ${job.title}`);
        } else {
          savedCount++;
          console.log(`✅ Guardada [${bestScore} matches]: ${job.title}`);
          if (bestMatch && bestMatch.matched) {
            console.log(`   Coincide con: ${bestMatch.matched.join(', ')}`);
          }
        }
      }
    } catch (err) {
      console.log(`⚠️ Error al insertar "${job.title}": ${err.message}`);
      duplicateCount++;
    }
  }

  return { savedCount, filteredCount, duplicateCount };
}

  async searchAndSave(filters) {
    console.log(`\n🔎 Iniciando búsqueda automática con ${filters.length} filtros activos...`);
    
    // Términos de búsqueda generales
    const searchTerms = ['desarrollador', 'programador', 'developer', 'backend', 'frontend'];
    const jobs = await this.searchJobs(searchTerms, 'argentina');
    
    if (jobs.length === 0) {
      console.log('⚠️ No se encontraron ofertas');
      return { savedCount: 0, filteredCount: 0, duplicateCount: 0};
    }

    console.log(`📋 Se encontraron ${jobs.length} ofertas en total`);
    const result = await this.saveJobsWithFilters(jobs, filters);
    console.log(`🆕 ${result.savedCount} ofertas nuevas | 🚫 ${result.filteredCount} filtradas\n`);
    
    return result;
  }
}

module.exports = new ComputrabajoScraper();