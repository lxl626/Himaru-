import { useCallback, useEffect, useState } from 'react'
import { fmt, t } from '../contract/copy'
import { extra } from '../copy.extra'
import { Icon } from './components'
import { errorText, useNotify } from './state'

interface UpdateInfo {
  version: string
  body?: string
  assetName?: string
  size?: number
  canDownload?: boolean
}

/** 发现新版本时的更新弹窗：更新内容 + 软件内下载（实时进度）+ 安装。 */
export function UpdateDialog({ info, onClose }: { info: UpdateInfo; onClose(): void }) {
  const notify = useNotify()
  const [downloading, setDownloading] = useState(false)
  const [percent, setPercent] = useState(0)
  const [downloaded, setDownloaded] = useState(false)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    if (!downloading) return
    return window.panda.app.onUpdateProgress(({ transferred, total }) => {
      if (total > 0) setPercent(Math.min(100, Math.round(transferred / total * 100)))
    })
  }, [downloading])

  const download = useCallback(async () => {
    setDownloading(true)
    setPercent(0)
    try {
      const ready = await window.panda.app.downloadUpdate()
      if (ready) {
        setDownloaded(true)
        setPercent(100)
      }
    } catch (error) {
      notify(errorText(error))
    } finally {
      setDownloading(false)
    }
  }, [notify])

  const install = useCallback(async () => {
    setInstalling(true)
    try {
      await window.panda.app.installUpdate()
    } catch (error) {
      notify(errorText(error))
    } finally {
      setInstalling(false)
    }
  }, [notify])

  const openReleases = useCallback(() => {
    void window.panda.app.openReleases().catch(error => notify(errorText(error)))
  }, [notify])

  const sizeText = info.size && info.size > 0 ? fmt(extra.updateSize, { size: (info.size / 1024 / 1024).toFixed(1) }) : ''

  return <div className="hm-update__scrim" role="presentation" onClick={downloading ? undefined : onClose}>
    <div className="hm-update" role="dialog" aria-modal="true" aria-label={fmt(extra.updateAvailable, { v: info.version })}
      onClick={event => event.stopPropagation()}>
      <div className="hm-update__head">
        <span className="hm-update__icon"><Icon name="download" /></span>
        <div className="hm-update__titles">
          <div className="hm-update__title">{fmt(extra.updateAvailable, { v: info.version })}</div>
          {sizeText && <div className="hm-update__size">{sizeText} · {info.assetName}</div>}
        </div>
        {!downloading && <button type="button" className="icon-btn" aria-label={t.action.close} onClick={onClose}><Icon name="close" size="sm" /></button>}
      </div>
      {info.body && <div className="hm-update__body"><p>{info.body}</p></div>}
      {downloading && <div className="hm-update__progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span className="hm-update__progress-fill" style={{ width: `${percent}%` }} />
        <span className="hm-update__progress-text">{fmt(extra.updateDownloadingProgress, { percent })}</span>
      </div>}
      <div className="hm-update__actions">
        {downloaded
          ? <button type="button" className="btn btn--primary" disabled={installing} onClick={() => void install()}>{installing ? extra.updateInstalling : extra.updateInstallBtn}</button>
          : info.canDownload !== false
            ? <button type="button" className="btn btn--primary" disabled={downloading} onClick={() => void download()}>{downloading ? extra.updateDownloading : extra.updateDownload}</button>
            : null}
        <button type="button" className="btn" onClick={openReleases}>{extra.openReleases}</button>
        {!downloading && <button type="button" className="btn btn--ghost" onClick={onClose}>{extra.updateLater}</button>}
      </div>
    </div>
  </div>
}