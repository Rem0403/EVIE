// A US number as it's typed: 985-555-0142. Anything else (a +44 number, an extension, words) is left as it is.
export function formatPhone(text) {
  if (/[^\d\s().-]/.test(text)) return text;
  const digits = text.replace(/\D/g, '');
  const country = digits[0] === '1' ? '1' : '';
  const rest = digits.slice(country.length);
  if (!rest || rest.length > 10 || !/^[2-9]/.test(rest)) return text;
  return [country, rest.slice(0, 3), rest.slice(3, 6), rest.slice(6)].filter(Boolean).join('-');
}
