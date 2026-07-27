process.env.DB_PROVIDER = process.env.DB_PROVIDER || 'postgres';
process.env.NETLIFY_FUNCTION = 'true';

const serverless = require('serverless-http');
const app = require('../../app');

const handler = serverless(app);

exports.handler = async (event, context) => {
  const normalizedEvent = { ...event };
  const path = normalizedEvent.path || '';

  if (path.startsWith('/.netlify/functions/api/')) {
    normalizedEvent.path = `/api/${path.slice('/.netlify/functions/api/'.length)}`;
  } else if (path.startsWith('/.netlify/functions/api')) {
    normalizedEvent.path = '/api';
  }

  return handler(normalizedEvent, context);
};
