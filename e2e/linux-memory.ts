import { readFileSync } from 'node:fs'

export function memory(pid: number) {
  const counters = readFileSync('/proc/' + pid + '/smaps_rollup', 'utf8')
  const value = (name: 'Pss' | 'Rss') => {
    const result = counters.match(new RegExp('^' + name + ':\\s+(\\d+) kB', 'm'))
    if (!result) throw new Error('Contador de memória indisponível, ' + name)
    return Number(result[1])
  }
  return { pss: value('Pss'), rss: value('Rss') }
}
