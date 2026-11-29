import horizontal from '../../brand/logo-horizontal.svg'
import symbol from '../../brand/logo-simbolo.svg'
import vertical from '../../brand/logo-vertical.svg'
import { BRAND_NAME } from '../../brand/brand'

export function Logo({ variant = 'horizontal', className = '' }: { variant?: 'horizontal' | 'vertical' | 'symbol'; className?: string }) {
  return (
    <img
      src={variant === 'horizontal' ? horizontal : variant === 'vertical' ? vertical : symbol}
      alt={BRAND_NAME}
      className={`select-none ${className}`}
      draggable={false}
    />
  )
}
