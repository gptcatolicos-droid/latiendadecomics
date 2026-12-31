import {isSupportedCountry,parsePhoneNumberFromString} from 'libphonenumber-js/max'

export function mobile(value:string|undefined,country:string) {
  const input=value?.trim()
  if(!input || input.length>40 || !/^\+?[\d ()-]+$/.test(input)) return
  const phone=parsePhoneNumberFromString(input,{
    defaultCountry:isSupportedCountry(country)?country:undefined,extract:false
  })
  if(!phone?.isValid() || !['MOBILE','FIXED_LINE_OR_MOBILE'].includes(phone.getType() || ''))return
  return phone.number
}

export function whatsappLink(value:string|undefined,country:string) {
  const number=mobile(value,country)
  return number ? 'https://wa.me/'+number.slice(1) : undefined
}
