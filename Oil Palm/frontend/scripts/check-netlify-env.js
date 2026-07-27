const isNetlifyBuild = process.env.NETLIFY === 'true';
const apiBaseUrl = process.env.VITE_API_BASE_URL || '';

if (isNetlifyBuild && !apiBaseUrl.trim()) {
  console.info('VITE_API_BASE_URL is not set. The frontend will use same-origin Netlify Functions at /api.');
}

if (/\/api\/?$/.test(apiBaseUrl)) {
  console.warn('VITE_API_BASE_URL ends with /api. The app will normalize it to the backend root URL.');
}
