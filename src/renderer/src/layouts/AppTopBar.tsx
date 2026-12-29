import React, { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useExpiredDate } from '@renderer/hooks/useExpiredDate'
import { CalendarClock, User } from 'lucide-react'

import { ConfirmLogOut } from '@renderer/components/Modal/ConfirmLogOut'

const AppTopBar: React.FC = () => {
  const { t } = useTranslation('layout')
  const profile = JSON.parse(localStorage.getItem('profile') || '{}')
  const username = localStorage.getItem('username') ?? profile?.username
  const version = localStorage.getItem('version')
  const expiredDate = useExpiredDate()
  const [openConfirmLogOut, setOpenConfirmLogOut] = useState(false)
  const handleMinimize = () => window.electron.ipcRenderer.send('window-control', 'minimize')
  const handleMaximize = () => window.electron.ipcRenderer.send('window-control', 'maximize')

  const handleClose = () => {
    setOpenConfirmLogOut(true)
  }

  return (
    <Fragment>
      <div className="h-[32px] shrink-0 bg-main-color/10 border-b border-main-color/20 flex items-center gap-3 pl-3 pr-[120px] text-xs leading-none whitespace-nowrap overflow-hidden select-none">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-sm leading-none font-bold">
            {import.meta.env.VITE_BUILD_TARGET}
          </span>
          <span className="px-1.5 py-[3px] rounded-full bg-main-color text-white text-[11px] leading-none font-bold">
            {version}
          </span>
        </div>
        <span className="w-px h-3.5 shrink-0 bg-black/15" />
        <div className="flex items-center gap-1.5 min-w-0" title={username}>
          <User className="w-3.5 h-3.5 shrink-0 opacity-50" />
          <span className="truncate leading-normal font-medium">{username}</span>
        </div>
        <span className="w-px h-3.5 shrink-0 bg-black/15" />
        <div className="flex items-center gap-1.5 shrink-0">
          <CalendarClock className="w-3.5 h-3.5 shrink-0 opacity-50" />
          <span className="opacity-60">{t('exp')}</span>
          <span className="font-bold tabular-nums">{expiredDate}</span>
        </div>
      </div>
      <div
        className="absolute top-0 right-0 w-full h-[32px] flex items-center py-[2px] pr-[1px] justify-end  select-none"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div
          className="flex items-center gap-2"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <button
            className="w-8 h-8 flex items-center justify-center hover:bg-main-color/20 rounded"
            onClick={handleMinimize}
          >
            <span className="text-xs">–</span>
          </button>
          <button
            className="w-8 h-8 flex items-center justify-center hover:bg-main-color/20 rounded"
            onClick={handleMaximize}
          >
            ☐
          </button>
          <button
            className="w-8 h-8 flex items-center justify-center hover:bg-red-600  hover:text-white rounded"
            onClick={handleClose}
          >
            ✕
          </button>
        </div>
      </div>
      <ConfirmLogOut
        openConfirmLogOut={openConfirmLogOut}
        setOpenConfirmLogOut={setOpenConfirmLogOut}
      />
    </Fragment>
  )
}

export default AppTopBar
