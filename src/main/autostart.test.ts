import { describe, expect, it } from 'vitest'
import { autostartDesktopEntry, quoteDesktopExec } from './autostart'

/** Plan E51f: start with the system on Linux, by an autostart .desktop file. */
describe('iniciar com o sistema no Linux (E51f)', () => {
  it('o .desktop abre o ReaDo, minimizado quando pedido', () => {
    const entry = autostartDesktopEntry({ exec: '/home/ana/Apps/ReaDo.AppImage', hidden: true })
    expect(entry).toContain('[Desktop Entry]\nType=Application\nName=ReaDo\n')
    expect(entry).toContain('Exec="/home/ana/Apps/ReaDo.AppImage" --hidden\n')
    expect(entry).toContain('X-GNOME-Autostart-enabled=true\n')
    expect(autostartDesktopEntry({ exec: '/opt/ReaDo/rea-todoist', hidden: false })).toContain('Exec="/opt/ReaDo/rea-todoist"\n')
  })

  it('caminhos com espaço, aspas, crase, cifrão e barra são escapados pela especificação', () => {
    expect(quoteDesktopExec('/home/ana/Meus Apps/Re"a$Do`\\x')).toBe('"/home/ana/Meus Apps/Re\\\\"a\\\\$Do\\\\`\\\\\\\\x"')
  })
})
