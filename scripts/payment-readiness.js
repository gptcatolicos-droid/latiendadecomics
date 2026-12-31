require('./openai-readiness.js');
// Read-only check. Never emit tokens, account identifiers or provider responses.
async function verify() {
  const token = process.env.MP_ACCESS_TOKEN
  if (!token) return 'missing'
  const r = await fetch('https://api.mercadopago.com/users/me', {
    headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(4500)
  })
  if (!r.ok) return 'http-'+r.status
  const info=await r.json()
  return [info.site_id==='MCO'?'colombia':'other',info.status?.site_status==='active'?'active':'check',info.status?.mercadopago?.allow===false?'restricted':'authenticated'].join('-')
}
verify().catch(()=>'unreachable').then(state=>console.log('MP-readiness '+state))
