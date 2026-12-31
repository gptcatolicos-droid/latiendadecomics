import {it,expect} from 'vitest'
import {matchGallery} from '@/lib/gallery-match'
const venom={slug:'venom',title:'Venom'}
const spider={slug:'amazing-spider-man',title:'Amazing Spider-Man'}
const list=[venom,spider]
it('links only published series with a matching name',()=>{
  expect(matchGallery('Busco Venom #12',list)).toEqual(venom)
  expect(matchGallery('Venomverse',list)).toBeUndefined()
  expect(matchGallery('Batman',list)).toBeUndefined()
  expect(matchGallery('Venom',[])).toBeUndefined()
})
it('handles Spider-Man variants and prioritizes the exact series',()=>{
  for(const input of ['Spider-Man','spiderman','Hombre Araña','¿Tienes algo de Spider Man?'])
    expect(matchGallery(input,list)).toEqual(spider)
  expect(matchGallery('Spider-Man',[...list,{slug:'spider-man',title:'Spider-Man'}])?.slug).toBe('spider-man')
})
