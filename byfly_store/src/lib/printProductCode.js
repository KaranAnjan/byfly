import JsBarcode from 'jsbarcode'
import toast from 'react-hot-toast'

const ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPE_MAP[character])

export const LABEL_SETTINGS_KEY = 'byfly:barcode-label-settings-v4'

export const DEFAULT_LABEL_SETTINGS = {
  copies: 1,
  labelWidth: 50,
  labelHeight: 25,
  barcodeHeight: 45,
  showName: true,
  showCode: true,
  showCost: false,
  showMrp: false,
  showSellingPrice: false,
}

export const loadLabelSettings = () => {
  if (typeof window === 'undefined') return { ...DEFAULT_LABEL_SETTINGS }
  try {
    const stored = JSON.parse(window.localStorage.getItem(LABEL_SETTINGS_KEY) || '{}')
    return { ...DEFAULT_LABEL_SETTINGS, ...stored }
  } catch {
    return { ...DEFAULT_LABEL_SETTINGS }
  }
}

export const saveLabelSettings = (settings) => {
  try {
    window.localStorage.setItem(LABEL_SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    /* ignore storage failures */
  }
}

export const formatMoney = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? `₹${number.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ''
}

export const formatSellingPrice = (value) => {
  if (String(value ?? '').trim() === '') return ''
  const number = Number(value)
  return Number.isFinite(number) ? `₹${Math.round(number).toLocaleString('en-IN')}` : ''
}

const COST_LETTER_BY_DIGIT = ['z', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']

export const encodeCost = (value) => {
  const number = Number(value)
  if (!Number.isFinite(number)) return ''
  return String(number).replace(/\d/g, (digit) => COST_LETTER_BY_DIGIT[Number(digit)])
}

export const buildBarcodeSvg = (code, settings = DEFAULT_LABEL_SETTINGS) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  JsBarcode(svg, code, {
    format: 'CODE128',
    width: 1.8,
    height: Math.max(20, Number(settings.barcodeHeight) || DEFAULT_LABEL_SETTINGS.barcodeHeight),
    displayValue: false,
    margin: 0,
  })
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
  return svg.outerHTML
}

export const labelCss = (settings) => {
  const width = Math.max(20, Number(settings.labelWidth) || DEFAULT_LABEL_SETTINGS.labelWidth)
  const height = Math.max(10, Number(settings.labelHeight) || DEFAULT_LABEL_SETTINGS.labelHeight)
  const barcodeHeight = Math.max(20, Number(settings.barcodeHeight) || DEFAULT_LABEL_SETTINGS.barcodeHeight)
  return `
    .bfl-labels{display:flex;flex-wrap:wrap;gap:2mm;align-items:flex-start}
    .bfl-label{width:${width}mm;height:${height}mm;padding:0.5mm 1mm;border:1px dashed #cbd5e1;border-radius:4px;text-align:center;page-break-inside:avoid;break-inside:avoid;overflow:hidden;background:#fff;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box}
    .bfl-name{font-size:8px;font-weight:600;line-height:1;margin-bottom:0.1mm;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .bfl-code{font-family:monospace;font-size:9px;font-weight:700;letter-spacing:0.5px;line-height:1;word-break:break-all;margin-bottom:0.1mm}
    .bfl-barcode{display:flex;justify-content:center;align-items:center;flex:1 1 auto;min-height:0;overflow:hidden;margin:0.1mm 0}
    .bfl-barcode svg{max-width:100%;max-height:${Math.max(10, Math.round(barcodeHeight * 0.38))}mm;height:auto;width:auto;display:block}
    .bfl-prices{margin-top:0.1mm;display:flex;align-items:baseline;justify-content:space-between;gap:1mm;line-height:1.05}
    .bfl-prices-single{justify-content:center}
    .bfl-cost{font-family:monospace;font-size:8px;font-weight:700;letter-spacing:1px;text-transform:lowercase;color:#64748b}
    .bfl-selling{font-size:9px;font-weight:700;color:#111827}
    @media print{
      .bfl-labels{gap:0}
      .bfl-label{border:0;border-radius:0;margin:0;page-break-after:always;break-after:page}
      .bfl-label:last-child{page-break-after:auto;break-after:auto}
    }
  `
}

export const buildLabelBody = ({ code, name, cost, mrp, sellingPrice, settings, barcodeSvg }) => {
  const costText = settings.showCost ? encodeCost(cost) : ''
  const mrpText = settings.showMrp ? formatMoney(mrp) : ''
  const sellingText = settings.showSellingPrice ? escapeHtml(String(sellingPrice ?? '').trim()) : ''
  const priceItems = []
  if (costText) priceItems.push(`<span class="bfl-cost">${costText}</span>`)
  if (mrpText) priceItems.push(`<span class="bfl-selling">MRP ${escapeHtml(mrpText)}</span>`)
  if (sellingText) priceItems.push(`<span class="bfl-selling">${sellingText}</span>`)
  const prices = priceItems.length ? `<div class="bfl-prices${priceItems.length === 1 ? ' bfl-prices-single' : ''}">${priceItems.join('')}</div>` : ''
  return `<div class="bfl-label">${settings.showName ? `<div class="bfl-name">${escapeHtml(name || 'Product')}</div>` : ''}${settings.showCode ? `<div class="bfl-code">${escapeHtml(code)}</div>` : ''}<div class="bfl-barcode">${barcodeSvg}</div>${prices}</div>`
}

export const printProductCode = (code, productName = 'Product', cost = null, mrp = null, sellingPrice = null, settings = loadLabelSettings()) => {
  const trimmedCode = String(code ?? '').trim()
  if (!trimmedCode) {
    toast.error('Enter a product code before printing.')
    return
  }

  const copies = Math.min(500, Math.max(1, Math.trunc(Number(settings.copies) || 1)))

  let barcodeSvg
  try {
    barcodeSvg = buildBarcodeSvg(trimmedCode, settings)
  } catch {
    toast.error('This product code cannot be converted into a barcode.')
    return
  }

  const printWindow = window.open('', '_blank', 'width=720,height=900')
  if (!printWindow) {
    toast.error('Please allow pop-ups to print the product code.')
    return
  }

  const labelHtml = buildLabelBody({ code: trimmedCode, name: productName, cost, mrp, sellingPrice, settings, barcodeSvg })
  const width = Math.max(20, Number(settings.labelWidth) || DEFAULT_LABEL_SETTINGS.labelWidth)
  const height = Math.max(10, Number(settings.labelHeight) || DEFAULT_LABEL_SETTINGS.labelHeight)
  printWindow.document.write(`<!doctype html><html><head><title>Print barcode ${escapeHtml(trimmedCode)}</title><style>
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;font-family:Arial,sans-serif;color:#111827;background:#fff}
    body{padding:0}
    ${labelCss(settings)}
    @page{size:${width}mm ${height}mm;margin:0}
    @media print{html,body{width:${width}mm;height:${height}mm}}
  </style></head><body><div class="bfl-labels">${labelHtml.repeat(copies)}</div><script>window.onload=function(){window.print();window.onafterprint=function(){window.close()}}</script></body></html>`)
  printWindow.document.close()
}
