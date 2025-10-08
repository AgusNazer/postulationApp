const axios = require('axios');
const cheerio = require('cheerio');
const { jobQueries } = require('./database');

class ComputrabajoScraper {
  constructor() {
    this.baseUrl = 'https://www.computrabajo.com.ar';
  }

  // Verificar si una oferta cumple con los filtros
  applyFilters(job, filter) {
    const title = job.title.toLowerCase();
    const description = job.description.toLowerCase();
    const location = job.location.toLowerCase();
    const fullText = `${title} ${description} ${location}`;

    // Parsear keywords
    const requiredKeywords = filter.required_keywords 
      ? filter.required_keywords.split(',').map(k => k.trim().toLowerCase()) 
      : [];
    const excludedKeywords = filter.excluded_keywords 
      ? filter.excluded_keywords.split(',').map(k => k.trim().toLowerCase()) 
      : [];
    const allowedLocations = filter.locations 
      ? filter.locations.split(',').map(l => l.trim().toLowerCase()) 
      : [];

    // Verificar palabras excluidas (si tiene alguna, se descarta)
    if (excludedKeywords.length > 0) {
      for (const keyword of excludedKeywords) {
        if (fullText.includes(keyword)) {
          return { pass: false, score: 0, reason: `Contiene palabra excluida: ${keyword}` };
        }
      }
    }

    // Verificar ubicación (si se especificó)
    if (allowedLocations.length > 0) {
      const locationMatch = allowedLocations.some(loc => location.includes(loc));
      if (!locationMatch) {
        return { pass: false, score: 0, reason: 'Ubicación no coincide' };
      }
    }

    // Contar palabras clave requeridas encontradas
    let matchScore = 0;
    const matchedKeywords = [];
    
    for (const keyword of requiredKeywords) {
      if (fullText.includes(keyword)) {
        matchScore++;
        matchedKeywords.push(keyword);
      }
    }

    // Si hay palabras requeridas, debe tener al menos una
    if (requiredKeywords.length > 0 && matchScore === 0) {
      return { pass: false, score: 0, reason: 'No tiene ninguna palabra clave requerida' };
    }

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

    for (const job of jobs) {
      let bestScore = 0;
      let isFiltered = false;
      let bestMatch = null;

      // Aplicar todos los filtros activos
      for (const filter of filters) {
        const result = this.applyFilters(job, filter);
        
        if (!result.pass) {
          isFiltered = true;
        } else if (result.score > bestScore) {
          bestScore = result.score;
          bestMatch = result;
        }
      }

      try {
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
        // Ya existe
      }
    }

    return { savedCount, filteredCount };
  }

  async searchAndSave(filters) {
    console.log(`\n🔎 Iniciando búsqueda automática con ${filters.length} filtros activos...`);
    
    // Términos de búsqueda generales
    const searchTerms = ['desarrollador', 'programador', 'developer', 'backend', 'frontend'];
    const jobs = await this.searchJobs(searchTerms, 'argentina');
    
    if (jobs.length === 0) {
      console.log('⚠️ No se encontraron ofertas');
      return { savedCount: 0, filteredCount: 0 };
    }

    console.log(`📋 Se encontraron ${jobs.length} ofertas en total`);
    const result = await this.saveJobsWithFilters(jobs, filters);
    console.log(`🆕 ${result.savedCount} ofertas nuevas | 🚫 ${result.filteredCount} filtradas\n`);
    
    return result;
  }
}

module.exports = new ComputrabajoScraper();