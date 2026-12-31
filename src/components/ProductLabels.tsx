import {launchDate} from '@/lib/launch-date'
type Conditions = {
  delivery_type?: string
  preventa_enabled?: boolean
  preventa_launch_date?: string
  discount_percent?: number
}

export function delivery(p: Conditions) {
  const ranges: Record<string,string> = {immediate:'2–4', standard:'6–10','3-8':'3–8','8-15':'8–15','15-30':'15–30'}
  const date = launchDate(p.preventa_launch_date)
  return (ranges[p.delivery_type || 'standard'] || '6–10') + ' días hábiles' +
    (p.preventa_enabled ? ' desde el lanzamiento' + (date ? ' (' + date + ')' : '') : '')
}

export function ProductLabels({item, available = true}:{item: Conditions, available?: boolean}) {
  const immediate = available && item.delivery_type === 'immediate' && !item.preventa_enabled
  if (!immediate && !item.preventa_enabled && !item.discount_percent) return null
  return <div style={{display:'flex',flexWrap:'wrap',gap:9,alignItems:'center',margin:'10px 0 12px'}}>
    {immediate && <span className="shop-sticker shop-immediate">
      <svg aria-hidden="true" width="13" height="16" viewBox="0 0 16 20" fill="#ffda36">
        <path d="M7 1h8l-5 7h5L3 20l3-9H1z"/>
      </svg>
      Entrega inmediata
    </span>}
    {item.preventa_enabled && <span className="shop-sticker">Preventa</span>}
    {!!item.discount_percent && <span className="shop-sticker" style={{background:'#c90010'}}>−{item.discount_percent}%</span>}
  </div>
}
