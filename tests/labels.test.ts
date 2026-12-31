import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { ProductLabels, delivery } from '@/components/ProductLabels'

function labels(item: Parameters<typeof ProductLabels>[0]['item'], available = true) {
  vi.stubGlobal('React', React)
  try {
    return renderToStaticMarkup(React.createElement(ProductLabels, {item, available}))
  } finally {
    vi.unstubAllGlobals()
  }
}

it('destaca la entrega inmediata sola o con descuento y conserva el plazo', () => {
  const item = {delivery_type:'immediate'}
  expect(labels(item)).toContain('Entrega inmediata')
  const both = labels({...item, discount_percent:15})
  expect(both).toContain('Entrega inmediata')
  expect(both).toContain('−15%')
  expect(delivery(item)).toBe('2–4 días hábiles')
})

it('excluye preventas, agotados y envíos normales', () => {
  const item = {delivery_type:'immediate'}
  expect(labels(item, false)).toBe('')
  expect(labels({delivery_type:'standard'})).toBe('')
  const preorder = labels({...item, preventa_enabled:true})
  expect(preorder).toContain('Preventa')
  expect(preorder).not.toContain('Entrega inmediata')
})
