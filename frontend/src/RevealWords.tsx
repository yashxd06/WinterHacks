import { useEffect, useRef, type ReactNode } from 'react'

export default function RevealWords({ children, className, as: Tag = 'span' }: {
  children: string
  className?: string
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3'
}) {
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    const element = root.current
    if (!element || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const words = Array.from(element.querySelectorAll<HTMLElement>('.reveal-word'))
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return
      observer.disconnect()
      words.forEach((word, index) => word.animate([
        { opacity: 0, transform: 'translateY(.42em)', filter: 'blur(7px)' },
        { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' },
      ], { duration: 650, delay: index * 65, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }))
    }, { threshold: .15 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const words: ReactNode[] = children.split(/(\s+)/).map((part, index) =>
    /^\s+$/.test(part) ? part : <span className="reveal-word" key={index}>{part}</span>)
  return <Tag ref={root as never} className={className}>{words}</Tag>
}
