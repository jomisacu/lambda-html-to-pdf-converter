// index.js

// Importamos las librerías necesarias.
// @sparticuz/chromium es el paquete moderno para ejecutar Chrome en Lambda.
const puppeteer = require('puppeteer-core');
const chromium = require('@sparticuz/chromium');

/**
 * Handler principal de la función Lambda.
 * Esta función se ejecuta cada vez que se invoca la Lambda vía HTTP.
 *
 * @param {object} event El evento de API Gateway que contiene los datos de la solicitud.
 * @returns {Promise<object>} Una respuesta HTTP con el PDF o un mensaje de error.
 */
exports.handler = async (event) => {
    // 1. --- Validación del Payload ---
    if (!event.body) {
        return {
            statusCode: 400,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Error: El cuerpo de la solicitud está vacío.' }),
        };
    }

    let requestBody;
    try {
        requestBody = JSON.parse(event.body);
    } catch (error) {
        console.error('Error al parsear el JSON:', error);
        return {
            statusCode: 400,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Error: El formato del JSON no es válido.' }),
        };
    }

    if (!requestBody.html) {
        return {
            statusCode: 400,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Error: La clave "html" es requerida en el payload.' }),
        };
    }

    // 2. --- Generación del PDF con Chrome Headless ---
    let browser = null;
    let pdfBuffer;

    try {
        // Lanzamos una nueva instancia del navegador.
        // El paquete se encarga de encontrar el ejecutable correcto gracias a la Capa (Layer).
        browser = await puppeteer.launch({
            args: chromium.args,
            defaultViewport: chromium.defaultViewport,
            executablePath: await chromium.executablePath(), // La llamada ahora es una función
            headless: chromium.headless,
            ignoreHTTPSErrors: true,
        });

        const page = await browser.newPage();
        await page.setContent(requestBody.html, { waitUntil: 'networkidle0' });

        pdfBuffer = await page.pdf({
            format: 'A4',
            printBackground: true,
            margin: {
                top: '20px',
                right: '20px',
                bottom: '20px',
                left: '20px',
            },
        });

    } catch (error) {
        console.error('Error al generar el PDF:', error);
        return {
            statusCode: 500,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Ocurrió un error interno al generar el PDF.', error: error.message }),
        };
    } finally {
        // 3. --- Limpieza de Recursos ---
        if (browser !== null) {
            await browser.close();
        }
    }

    // 4. --- Construcción de la Respuesta Exitosa ---
    return {
        statusCode: 200,
        headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'attachment; filename="documento.pdf"',
        },
        body: pdfBuffer.toString('base64'),
        isBase64Encoded: true,
    };
};
