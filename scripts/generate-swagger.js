const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'LoanForge API',
      version: '1.0.0',
      description:
        'A fintech/legal-tech platform that formalizes personal loans between individuals with legally structured agreements, repayment tracking, and audit trails.',
      contact: {
        name: 'LoanForge Support',
        email: 'support@loanforge.com',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: '/api/v1',
        description: 'API v1',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/modules/**/*.routes.js'],
};

const swaggerSpec = swaggerJsdoc(options);

const fs = require('node:fs');
const path = require('node:path');

const outputPath = path.join(
  __dirname,
  '../src/config/openapi.json'
);

fs.writeFileSync(
  outputPath,
  JSON.stringify(swaggerSpec, null, 2) + '\n'
);

console.log('OpenAPI documentation generated successfully.');
