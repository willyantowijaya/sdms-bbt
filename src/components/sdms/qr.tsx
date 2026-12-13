import * as React from 'react'
import QRCode from 'qrcode'

/** Renders a QR code as inline SVG (works in print). */
export function QR({ value, size = 128, className }: { value: string; size?: number; className?: string }) {
  const [svg, setSvg] = React.useState<string | null>(null)
  React.useEffect(() => {
    let alive = true
    QRCode.toString(value, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0f1f3d', light: '#ffffff' } })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(null))
    return () => {
      alive = false
    }
  }, [value])
  return (
    <div
      role="img"
      aria-label={`Kode QR: ${value}`}
      className={className}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  )
}

export const trackingUrl = (code: string) =>
  `${typeof window !== 'undefined' ? window.location.origin : ''}/lacak?kode=${encodeURIComponent(code)}`
