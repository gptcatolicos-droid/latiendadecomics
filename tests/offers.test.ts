import {it,expect} from 'vitest'
import {prepareOffer} from '../src/lib/merchandising'

it('conserva precio base y calcula descuento en ambas monedas',()=>{
  const p={price_cop:100001,price_usd:24.99,discount_percent:20,delivery_type:'3-8',preventa_enabled:true,preventa_percent:25}
  expect(prepareOffer(p)).toBeUndefined()
  expect(p).toMatchObject({price_old_cop:100001,price_cop:80001,price_old_usd:24.99,price_usd:19.99})
})
it('valida plazos, descuento y depósito',()=>{
  for(const delivery_type of ['3-8','8-15','15-30']) expect(prepareOffer({delivery_type})).toBeUndefined()
  for(const discount_percent of [-1,1.5,100]) expect(prepareOffer({discount_percent})).toBeTruthy()
  expect(prepareOffer({delivery_type:'ayer'})).toBeTruthy()
  expect(prepareOffer({preventa_enabled:true,preventa_percent:105})).toBeTruthy()
})

import {copSummary} from '../src/modules/orders/pricing'
it('respeta pesos fijos al sumar envío y aplicar cupones',()=>{
 expect(copSummary(86999,5,4123).total).toBe(107614)
 expect(copSummary(86999,5,4123,{type:'percentage',value:15}).total).toBe(94564)
 expect(copSummary(86999,5,4123,{type:'fixed',value:1}).total).toBe(103491)
 expect(copSummary(86999,5,4123,{type:'free_shipping',value:0}).total).toBe(86999)
})
