type Conditions = {
  delivery_type?: string
  preventa_enabled?: boolean
  preventa_launch_date?: string
  discount_percent?: number
}

export function delivery(p: Conditions) {
  const ranges: Record<string,string> = {immediate:'2–4', standard:'6–10','3-8':'3–8','8-15':'8–15','15-30':'15–30'}
  const date = p.preventa_launch_date?.slice(0,10).split('-').reverse().join('/')
  return (ranges[p.delivery_type || 'standard'] || '6–10') + ' días hábiles' +
    (p.preventa_enabled ? ' desde el lanzamiento' + (date ? ' (' + date + ')' : '') : '')
}

export function ProductLabels({item}:{item: Conditions}) {
  if (!item.preventa_enabled && !item.discount_percent) return null
  return <div style={{display:'flex',flexWrap:'wrap',gap:6,margin:'6px 0 10px'}}>
    {item.preventa_enabled && <span className="shop-sticker">Preventa</span>}
    {!!item.discount_percent && <span className="shop-sticker" style={{background:'#c90010'}}>−{item.discount_percent}%</span>}
  </div>
}
