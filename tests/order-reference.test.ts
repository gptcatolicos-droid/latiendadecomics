import {it,expect} from 'vitest'
import {orderSeries} from '@/modules/orders/number'
import {whatsappLink} from '@/modules/orders/mobile'
it('uses the commercial series and Bogotá calendar',()=>{
  expect(orderSeries(new Date('2026-12-31T22:00Z'))).toBe(2027)
  expect(orderSeries(new Date('2028-01-01T04:59Z'))).toBe(2027)
  expect(orderSeries(new Date('2028-01-01T05:00Z'))).toBe(2028)
})
it('only links valid mobile numbers in admin',()=>{
  expect(whatsappLink('300 123 4567','CO')).toBe('https://wa.me/573001234567')
  expect(whatsappLink('palacio','CO')).toBeUndefined()
  expect(whatsappLink(undefined,'CO')).toBeUndefined()
})
