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

// Temporary read-only cutover check. Log only aggregate counts, never buyer data.
if (process.env.RENDER && process.env.MP_ACCESS_TOKEN && Date.now()<Date.parse('2026-12-31T18:00:00Z')) {
  const signal=AbortSignal.timeout(10000)
  async function check(path) {
    const res=await fetch('https://api.mercadopago.com/'+path,{
      headers:{Authorization:'Bearer '+process.env.MP_ACCESS_TOKEN},redirect:'error',signal
    })
    if(!res.ok) return {error:res.status}
    return res.json()
  }
  async function count(path,kind) {
    const data=await check(path)
    const rows=data.results
    if(!Array.isArray(rows))return {error:data.error||'unknown'}
    const music=rows.filter(x=>/^mpg?_/.test(x.external_reference)||/mixing.?music/i.test(x.description||x.reason||''))
    const result={total:data.paging?.total,checked:rows.length,music:music.length}
    if(kind==='subscriptions'){
      for(const status of ['authorized','pending','paused','cancelled']){
        result[status]=rows.filter(x=>x.status===status).length
      }
    }
    return result
  }
  const checks={subscriptions:'preapproval/search?limit=100',
    authorized:'preapproval/search?status=authorized&limit=50',
    paused:'preapproval/search?status=paused&limit=50',
    pendingAgreement:'preapproval/search?status=pending&limit=50',
    pending:'v1/payments/search?status=pending&limit=50',
    processing:'v1/payments/search?status=in_process&limit=50',
    held:'v1/payments/search?status=authorized&limit=50',
    recent:'v1/payments/search?sort=date_created&criteria=desc&limit=100'}
  for (const [key,path] of Object.entries(checks)) {
    count(path,key).catch(()=>({error:'unavailable'})).then(summary=>console.log('MP-review '+key,JSON.stringify(summary)))
  }
}
