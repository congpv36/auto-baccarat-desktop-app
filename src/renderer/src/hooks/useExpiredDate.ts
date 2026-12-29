import { useEffect, useState } from 'react'

const formatExpiredDate = (value?: string | null) => {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return '--/--/----'

  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
}

export const useExpiredDate = () => {
  const [expiredDate, setExpiredDate] = useState<string | null>(() => {
    const profile = JSON.parse(localStorage.getItem('profile') || '{}')
    return localStorage.getItem('expiredDate') || profile?.expiredDate || null
  })

  useEffect(() => {
    return window.electron.ipcRenderer.on('synExpiredDateByServer', (_event, data) => {
      if (data?.expiredDate) setExpiredDate(data.expiredDate)
    })
  }, [])

  return formatExpiredDate(expiredDate)
}
