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
 expect(copSummary(86999,4123).total).toBe(94499)
 expect(copSummary(86999,4123,{type:'percentage',value:15}).total).toBe(81449)
 expect(copSummary(86999,4123,{type:'fixed',value:1}).total).toBe(90376)
 expect(copSummary(86999,4123,{type:'free_shipping',value:0}).total).toBe(94499)
})

it('cobra una tarifa por pedido y solo exime sobre 180.000 netos',()=>{
 expect(copSummary(51000,3800).total).toBe(58500)
 expect(copSummary(180000,4100).total).toBe(187500)
 expect(copSummary(180001,4100).total).toBe(180001)
 expect(copSummary(200000,4100,{type:'percentage',value:10}).shipping).toBe(7500)
 expect(copSummary(200000,4100,{type:'percentage',value:9}).shipping).toBe(0)
})
