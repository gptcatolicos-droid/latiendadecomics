// Read-only inventory. No generation, keys, account identifiers or custom model names in logs.
async function models() {
  if (!process.env.OPENAI_API_KEY) return 'missing';
  const response = await fetch('https://api.openai.com/v1/models', {
    headers: {Authorization: 'Bearer ' + process.env.OPENAI_API_KEY},
    redirect: 'error', signal: AbortSignal.timeout(4500)
  });
  if (!response.ok) return 'http-' + response.status;
  const { data } = await response.json();
  const ids = data.map(m => m.id).filter(id =>
    /^gpt-\d+(?:\.\d+)?o?(?:-mini|-nano|-pro)?$/.test(id)
  ).sort();
  return 'listed ' + ids.join(' ');
}
models().catch(()=>'unreachable').then(status=>console.log('Jarvis-models '+status));
