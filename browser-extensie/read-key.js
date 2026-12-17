export function readNSKey(text) {
  const section = text
    .replace(/^\uFEFF/, '')
    .split(/^\s*\[NS\]\s*$/im)[1]
    ?.split(/^\s*\[/m)[0]
  return (
    section?.match(/^\s*API key\s*[:=]\s*([^\s]+)\s*$/im)?.[1] ||
    text.match(/^\s*NS_API_KEY\s*[:=]\s*([^\s]+)\s*$/im)?.[1] ||
    ''
  )
}
