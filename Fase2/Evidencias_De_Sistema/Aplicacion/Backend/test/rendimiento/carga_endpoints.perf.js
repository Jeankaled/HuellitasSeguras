const { performance } = require('perf_hooks');
const app = require('../../index');

const PUERTO_TEST = 3099;
const BASE_URL = `http://localhost:${PUERTO_TEST}`;
const TOTAL_PETICIONES = 110;
const CONCURRENCIA = 10;

async function ejecutarPruebaRendimiento() {
    const server = app.listen(PUERTO_TEST);
    console.log(`\n Iniciando Prueba de Rendimiento en ${BASE_URL}...`);

    try {
        const loginRes = await fetch(`${BASE_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'admin@patitas.cl', password: 'admin123' })
        });
        const { token } = await loginRes.json();

        const tiempos = [];
        let exitosas = 0;
        let fallidas5xx = 0;

        const inicioGlobal = performance.now();

        for (let lote = 0; lote < TOTAL_PETICIONES / CONCURRENCIA; lote++) {
            const promesas = Array.from({ length: CONCURRENCIA }, async () => {
                const t0 = performance.now();
                const res = await fetch(`${BASE_URL}/animales`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const duracion = performance.now() - t0;
                tiempos.push(duracion);

                if (res.status >= 200 && res.status < 300) exitosas++;
                if (res.status >= 500) fallidas5xx++;
            });
            await Promise.all(promesas);
        }

        const duracionTotalSeg = (performance.now() - inicioGlobal) / 1000;
        tiempos.sort((a, b) => a - b);

        const promedio = tiempos.reduce((a, b) => a + b, 0) / tiempos.length;
        const p95 = tiempos[Math.floor(tiempos.length * 0.95)];
        const maxima = tiempos[tiempos.length - 1];
        const rps = TOTAL_PETICIONES / duracionTotalSeg;

        console.log('====================================================');
        console.log(' RESULTADOS PRUEBA DE RENDIMIENTO (GET /animales)');
        console.log('====================================================');
        console.log(`• Peticiones totales     : ${TOTAL_PETICIONES} (Concurrencia: ${CONCURRENCIA})`);
        console.log(`• Respuestas exitosas    : ${exitosas}`);
        console.log(`• Errores de servidor 5xx: ${fallidas5xx}`);
        console.log(`• Latencia Promedio      : ${promedio.toFixed(2)} ms`);
        console.log(`• Latencia P95           : ${p95.toFixed(2)} ms (Umbral RNF: < 2000 ms)`);
        console.log(`• Latencia Máxima        : ${maxima.toFixed(2)} ms`);
        console.log(`• Throughput             : ${rps.toFixed(2)} req/seg`);
        console.log('====================================================');

        if (fallidas5xx > 0 || p95 > 2000) {
            console.error(' FALLO: Se superaron los umbrales de rendimiento definidos en RNF.');
            process.exitCode = 1;
        } else {
            console.log(' APROBADO: El sistema cumple con los criterios de rendimiento.');
        }
    } finally {
        server.close();
    }
}

ejecutarPruebaRendimiento();