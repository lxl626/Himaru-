import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { HistoryEntry, MediaItem, RankBoard } from '../contract/types'
import { cardSub, continuing, progressPercent, progressText, rankSub, scoreText, statusText, wideImage } from '../contract/rules'
import { t } from '../contract/copy'
import { extra } from '../copy.extra'
import logo from './brand/logo-mark.svg?url'
import { dataAttr, Icon, MediaImage, MetaRow } from './components'
import { useRemote } from './state'
import { go } from './router'

/** 首页「今日主推」大卡片：自动轮播 + 进度条 + 横滑切换。 */
export function HmHero({ items }: { items: MediaItem[] }) {
  const [selectedId, setSelectedId] = useState<string>()
  const touch = useRef<{ x: number; y: number } | null>(null)
  const index = Math.max(0, items.findIndex(entry => entry.id === selectedId))
  const item = items[index]
  if (!item) return null
  const step = (delta: number) => {
    if (items.length < 2) return
    setSelectedId(items[(index + delta + items.length) % items.length].id)
  }
  return <section className="hm-hero" aria-roledescription="carousel"
    onTouchStart={event => {
      const point = event.touches[0]
      touch.current = point ? { x: point.clientX, y: point.clientY } : null
    }}
    onTouchEnd={event => {
      const start = touch.current
      const end = event.changedTouches[0]
      touch.current = null
      if (!start || !end) return
      const dx = end.clientX - start.x
      const dy = end.clientY - start.y
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1)
    }}>
    <a className="hm-hero__card" href={`#/detail/${item.id}`} aria-label={item.title}>
      {items.map((entry, i) => <div className="hm-hero__slide" key={entry.id} data-active={dataAttr(index === i)}>
        <MediaImage src={entry.backdrop ?? entry.poster} className="hm-hero__img" eager ambient={!entry.backdrop} />
      </div>)}
      <div className="hm-hero__shade" />
      <span className="hm-hero__kicker">{extra.todayPick}</span>
      <div className="hm-hero__body" key={item.id}>
        <h2 className="hm-hero__title">{item.title}</h2>
        <div className="hm-hero__meta"><MetaRow item={item} max={2} /></div>
      </div>
      <span className="hm-hero__play" aria-hidden="true"><Icon name="play" size="sm" /></span>
      {items.length > 1 && <span className="hm-hero__bar" aria-hidden="true">
        <i key={item.id} onAnimationEnd={event => { if (event.animationName === 'hm-hero-timer') step(1) }} />
      </span>}
    </a>
    {items.length > 1 && <div className="hm-hero__dots" role="group" aria-label={extra.todayPick}>
      {items.map((entry, i) => <button key={entry.id} type="button" className="hm-hero__dot" aria-label={entry.title}
        data-active={dataAttr(index === i)} onClick={() => setSelectedId(entry.id)} />)}
    </div>}
  </section>
}

/** 首页快捷入口：收藏、历史、频道、搜索，可选「帮我挑」随机推荐。 */
export function HmQuick({ onPick }: { onPick?: () => void }) {
  const tabs = [
    { href: '#/me/favorites', icon: 'bookmark' as const, label: extra.quickFav },
    { href: '#/me/history', icon: 'history' as const, label: extra.quickHistory },
    { href: '#/channel/tv', icon: 'film' as const, label: extra.quickChannel },
    { href: '#/search', icon: 'search' as const, label: extra.quickSearch },
  ]
  return <nav className="hm-quick" aria-label={extra.quickAccess}>
    {tabs.map(tab => <a className="hm-quick__item" key={tab.href} href={tab.href}>
      <span className="hm-quick__icon"><Icon name={tab.icon} size="sm" /></span>
      <span className="hm-quick__label">{tab.label}</span>
    </a>)}
    {onPick && <button type="button" className="hm-quick__item hm-quick__item--pick" onClick={onPick}>
      <span className="hm-quick__icon"><Icon name="star" size="sm" /></span>
      <span className="hm-quick__label">{extra.pickRandom}</span>
    </button>}
  </nav>
}

/** 新海报卡片：状态角标 + 评分 + 悬浮播放键。 */
export const HmCard = memo(function HmCard({ item, wide = false }: { item: MediaItem; wide?: boolean }) {
  const status = statusText(item)
  const score = scoreText(item)
  const sub = cardSub(item)
  return <div className={`hm-card${wide ? ' hm-card--wide' : ''}`} data-id={item.id}>
    <a className="hm-card__link" href={`#/detail/${item.id}`}>
      <div className="hm-card__media">
        <MediaImage src={wide ? wideImage(item) : item.poster} className="hm-card__img" fallback={<span className="hm-card__fallback">{item.title}</span>} />
        {status && <span className="hm-card__status">{status}</span>}
        {score && <span className="hm-card__score">{score}</span>}
      </div>
      <div className="hm-card__title" title={item.title}>{item.title}</div>
      {sub && <div className="hm-card__sub" title={sub}>{sub}</div>}
    </a>
    <a className="hm-card__play" href={`#/play/${item.id}`} aria-label={`${t.action.play} ${item.title}`}><Icon name="play" size="sm" /></a>
  </div>
})

/** 栏目：海报墙（三列网格）或横滑轨道；轨道支持「换一批」。 */
export function HmShelf({ title, more, wide = false, wall = false, items }: { title: string; more?: string; wide?: boolean; wall?: boolean; items: MediaItem[] }) {
  const [offset, setOffset] = useState(0)
  if (!items.length) return null
  if (wall) return <section className="hm-section hm-section--wall">
    <header className="hm-section__head">
      <h2 className="hm-section__title"><i />{title}</h2>
      {more && <a className="hm-section__more" href={`#${more}`}>{t.action.more}<Icon name="chevron-right" size="sm" /></a>}
    </header>
    <div className="hm-wall">
      {items.slice(0, 9).map(item => <HmCard key={item.id} item={item} />)}
      {more && <a className="hm-wall__more" href={`#${more}`}><Icon name="film" size="sm" /><span>{t.action.more}</span></a>}
    </div>
  </section>
  const span = Math.min(items.length, 10)
  const start = items.length > span ? offset % (items.length - span + 1) : 0
  const shown = [...items.slice(start), ...items.slice(0, start)].slice(0, span)
  return <section className="hm-section">
    <header className="hm-section__head">
      <h2 className="hm-section__title"><i />{title}</h2>
      <span className="hm-section__tools">
        {items.length > span && <button type="button" className="hm-section__refresh" aria-label={extra.reshuffle} onClick={() => setOffset(value => value + 1)}>
          <Icon name="refresh" size="sm" />
        </button>}
        {more && <a className="hm-section__more" href={`#${more}`}>{t.action.more}<Icon name="chevron-right" size="sm" /></a>}
      </span>
    </header>
    <div className="hm-track">
      {shown.map(item => <HmCard key={item.id} item={item} wide={wide} />)}
    </div>
  </section>
}

/** 继续观看：宽卡 + 进度条 + 续播提示。 */
export function HmContinue({ history }: { history: HistoryEntry[] }) {
  const entries = continuing(history).slice(0, 14)
  const ids = entries.map(entry => entry.id).join(',')
  const result = useRemote(() => entries.length ? window.panda.data.byIds(entries.map(entry => entry.id)) : Promise.resolve([] as MediaItem[]), [ids])
  if (!history.length) return null
  if (result.error || !result.data?.length) return null
  const byId = new Map(result.data.map(item => [item.id, item]))
  const visible = entries.filter(entry => byId.has(entry.id))
  if (!visible.length) return null
  return <section className="hm-section">
    <header className="hm-section__head">
      <h2 className="hm-section__title"><i />{t.home.continue}</h2>
      <a className="hm-section__more" href="#/me/history">{t.action.more}<Icon name="chevron-right" size="sm" /></a>
    </header>
    <div className="hm-track">
      {visible.map(entry => {
        const item = byId.get(entry.id)!
        const percent = progressPercent(entry)
        const text = progressText(item, entry)
        return <div className="hm-continue" key={entry.id} data-id={entry.id}>
          <a className="hm-continue__link" href={`#/detail/${entry.id}`}>
            <div className="hm-continue__media">
              <MediaImage src={wideImage(item)} className="hm-continue__img" fallback={<span className="hm-card__fallback">{item.title}</span>} />
              {entry.duration > 0 && <span className="hm-continue__progress"><i style={{ '--p': `${percent}%` } as CSSProperties} /></span>}
              <span className="hm-continue__play" aria-hidden="true"><Icon name="play" size="sm" /></span>
            </div>
            <div className="hm-continue__title" title={item.title}>{item.title}</div>
            {text && <div className="hm-continue__sub">{text}</div>}
          </a>
        </div>
      })}
    </div>
  </section>
}

/** 排行榜：榜单切换 + 大序号列表。 */
export function HmRank({ boards }: { boards: RankBoard[] }) {
  const [selected, setSelected] = useState(boards[0]?.title ?? '')
  const active = boards.find(board => board.title === selected) ?? boards[0]
  if (!active) return null
  return <section className="hm-section">
    <header className="hm-section__head">
      <h2 className="hm-section__title"><i />{active.title}</h2>
      {active.more && <a className="hm-section__more" href={`#${active.more}`}>{t.action.more}<Icon name="chevron-right" size="sm" /></a>}
    </header>
    {boards.length > 1 && <div className="hm-rank__tabs" role="tablist">
      {boards.map(board => <button key={board.title} type="button" role="tab" className="hm-rank__tab"
        aria-selected={board.title === active.title} data-active={dataAttr(board.title === active.title)}
        onClick={() => setSelected(board.title)}>{board.title}</button>)}
    </div>}
    <ol className="hm-rank__list" key={active.title}>
      {active.items.slice(0, 8).map((item, i) => <li key={item.id}>
        <a className="hm-rank__item" href={`#/detail/${item.id}`}>
          <span className="hm-rank__num" data-top={i < 3 ? i + 1 : undefined}>{i + 1}</span>
          <span className="hm-rank__poster"><MediaImage src={item.poster} fallback={null} /></span>
          <span className="hm-rank__text">
            <span className="hm-rank__name" title={item.title}>{item.title}</span>
            {rankSub(item) && <span className="hm-rank__sub" title={rankSub(item) ?? undefined}>{rankSub(item)}</span>}
          </span>
          {Boolean(item.score) && <span className="hm-rank__score">{item.score!.toFixed(1)}</span>}
        </a>
      </li>)}
    </ol>
  </section>
}

/** 搜索/列表通用行：左海报 + 中标题信息 + 右评分。 */
export function HmRow({ item, query = '' }: { item: MediaItem; query?: string }) {
  const score = scoreText(item)
  const index = query ? item.title.toLowerCase().indexOf(query.toLowerCase()) : -1
  const sub = cardSub(item)
  return <a className="hm-row" href={`#/detail/${item.id}`} data-id={item.id}>
    <span className="hm-row__poster"><MediaImage src={item.poster} fallback={<span className="hm-card__fallback">{item.title}</span>} /></span>
    <span className="hm-row__body">
      <span className="hm-row__title">
        {index < 0 ? item.title : <>{item.title.slice(0, index)}<mark>{item.title.slice(index, index + query.length)}</mark>{item.title.slice(index + query.length)}</>}
      </span>
      <MetaRow item={item} max={2} className="hm-row__meta" />
      {sub && <span className="hm-row__sub" title={sub}>{sub}</span>}
    </span>
    <span className="hm-row__side">
      {score ? <span className="hm-row__score">{score}</span> : <span className="hm-row__go"><Icon name="chevron-right" size="sm" /></span>}
    </span>
  </a>
}

/** 我的页数据概览：看过 / 收藏 / 在看。 */
export function HmStats({ history, favorites }: { history: HistoryEntry[]; favorites: number }) {
  const tiles = [
    { num: history.length, label: extra.statsWatched, href: '#/me/history' },
    { num: favorites, label: extra.statsFav, href: '#/me/favorites' },
    { num: continuing(history).length, label: extra.statsDoing, href: '#/me/history' },
  ]
  return <div className="hm-stats">
    {tiles.map(tile => <a className="hm-stats__tile" key={tile.label} href={tile.href}>
      <span className="hm-stats__num">{tile.num}</span>
      <span className="hm-stats__label">{tile.label}</span>
    </a>)}
  </div>
}

const CREDITS: Array<{ name: string; license: string; url: string }> = [
  { name: 'PandaTv', license: 'MIT', url: 'github.com/7788dev/PandaTv' },
  { name: 'React', license: 'MIT', url: 'github.com/facebook/react' },
  { name: 'hls.js', license: 'Apache-2.0', url: 'github.com/video-dev/hls.js' },
  { name: 'QuickJS', license: 'MIT', url: 'github.com/bellard/quickjs' },
  { name: 'Lucide Icons', license: 'ISC', url: 'github.com/lucide-icons/lucide' },
  { name: 'Base UI', license: 'MIT', url: 'github.com/base-ui/base-ui' },
  { name: 'Inter / Noto Sans SC', license: 'OFL', url: 'github.com/google/fonts' },
]

/** 关于页：原创品牌区 + 开源致谢。 */
export function HmAbout({ version }: { version?: string }) {
  return <section className="hm-about">
    <div className="hm-about__hero">
      <img className="hm-about__mark" src={logo} alt="" />
      <div className="hm-about__name">{t.app.name}</div>
      {version && <span className="hm-about__ver">v{version}</span>}
      <p className="hm-about__slogan">{extra.aboutSlogan}</p>
      <a className="hm-about__repo" href="https://github.com/lxl626/Himaru-" target="_blank" rel="noreferrer">
        <Icon name="link" size="sm" />
        <span>{extra.aboutRepo} · {extra.aboutRepoUrl}</span>
      </a>
    </div>
    <div className="hm-about__group">
      <h3 className="hm-about__group-title">{extra.aboutCredits}</h3>
      <p className="hm-about__group-note">{extra.aboutCreditsNote}</p>
      <ul className="hm-about__list">
        {CREDITS.map(credit => <li key={credit.name}>
          <div className="hm-about__item">
            <span className="hm-about__item-name">{credit.name}</span>
            <span className="hm-about__item-license">{credit.license}</span>
            <span className="hm-about__item-url">{credit.url}</span>
          </div>
        </li>)}
      </ul>
      <p className="hm-about__legal">{extra.aboutLegal}</p>
    </div>
  </section>
}

/** 时段问候语。 */
export function useGreeting() {
  const [hour, setHour] = useState(() => new Date().getHours())
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 60_000)
    return () => clearInterval(timer)
  }, [])
  if (hour < 5) return extra.greetNight
  if (hour < 11) return extra.greetMorning
  if (hour < 13) return extra.greetNoon
  if (hour < 18) return extra.greetAfternoon
  return extra.greetEvening
}