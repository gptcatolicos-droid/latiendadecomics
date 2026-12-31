import {expect,it} from 'vitest'
import {launchDate,invalidLaunchDate} from '@/lib/launch-date'
import {delivery} from '@/components/ProductLabels'

const preorder={preventa_enabled:true,delivery_type:'15-30'}
it('shows the full release date without shifting it in Colombia',()=>{
  expect(delivery({...preorder,preventa_launch_date:'2027-03-03'})).toBe(
    '15–30 días hábiles desde el lanzamiento (3 de marzo de 2027)')
  expect(launchDate('2028-02-29')).toBe('29 de febrero de 2028')
})
it('rejects malformed years and impossible dates without publishing them',()=>{
  for(const value of ['12027-03-03','2027-02-29','2027-04-31','2027-00-01','03/03/2027','2027-03-0']){
    expect(invalidLaunchDate(value)).toBe(true)
    expect(delivery({...preorder,preventa_launch_date:value})).toBe(delivery(preorder))
  }
  for(const value of [undefined,null,''])expect(invalidLaunchDate(value)).toBe(false)
})
