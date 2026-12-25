;(() => {
  'use strict'
  if (window.AMCPay) return
  const base = new URL(
    window.AMC_HOSTS?.pay || document.currentScript?.dataset.baseUrl || window.AMC_PAY_BASE_URL || 'https://pay.amc.web.id',
  )
  if (!['https://pay.amc.web.id', 'https://pay.almuthi.id'].includes(base.origin)) throw Error('Origin AMC Pay tidak sesuai')
  window.AMC_PAY_BASE_URL = base.origin
  const parent = document
  let active = false
  let loadingEl = null

  const api = async (path, options = {}) => {
    const r = await fetch(base.origin + '/api/v1/' + path, {
      ...options,
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })
    let result = {}
    try {
      result = await r.json()
    } catch {}
    if (!r.ok) throw Error(result.error || 'Tidak dapat membuka pembayaran')
    return result
  }

  const make = (tag, text, cls) => {
    const node = parent.createElement(tag)
    if (text) node.textContent = text
    if (cls) node.className = cls
    return node
  }

  const fmtRp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID')

  function showLoading(title = 'Menyiapkan Pembayaran…', sub = 'Membuat QRIS Dinamis AMC Pay (verifikasi otomatis)') {
    hideLoading()
    const wrap = make('div', '', 'amcpay-loading')
    wrap.setAttribute('role', 'status')
    wrap.setAttribute('aria-live', 'polite')
    const card = make('div', '', 'amcpay-loading-card')
    card.append(
      make('div', '', 'amcpay-spinner'),
      make('p', title, 'amcpay-loading-title'),
      make('p', sub, 'amcpay-loading-sub'),
    )
    wrap.append(card)
    parent.body.append(wrap)
    loadingEl = wrap
  }

  function hideLoading() {
    if (loadingEl) {
      loadingEl.remove()
      loadingEl = null
    }
  }

  function cleanReturnUrl(url) {
    try {
      const u = new URL(url || window.location.origin + window.location.pathname)
      if (u.protocol !== 'https:') return undefined
      return u.origin + u.pathname
    } catch {
      return undefined
    }
  }

  function choose(channels, route) {
    const qr = channels.filter((x) => x.code.startsWith('QRIS_'))
    const choices = channels.filter((x) => !x.code.startsWith('QRIS_'))
    if (qr.length) choices.unshift(...(route === 'BUYER' ? qr : [{ code: 'QRIS', name: 'QRIS Otomatis' }]))
    if (!choices.length) throw Error('Metode pembayaran tidak tersedia.')
    if (choices.length === 1) return Promise.resolve(choices[0].code)
    return new Promise((resolve) => {
      const d = make('dialog', '', 'amcpay-choose')
      d.append(make('h2', 'Pilih metode pembayaran'))
      for (const c of choices) {
        const btn = make('button', c.name)
        btn.type = 'button'
        btn.onclick = () => d.close(c.code)
        d.append(btn)
      }
      const cancel = make('button', 'Tutup')
      cancel.type = 'button'
      cancel.onclick = () => d.close('')
      d.append(cancel)
      d.onclose = () => {
        d.remove()
        resolve(d.returnValue)
      }
      parent.body.append(d)
      d.showModal()
    })
  }

  function open(reference, options = {}) {
    if (!/^AMCPAY-\d{8}-[A-Z2-9]{6}$/.test(reference)) throw Error('Referensi tidak sesuai')
    return new Promise((resolve) => {
      const modal = make('dialog', '', 'amcpay-modal')
      const bar = make('div', '', 'amcpay-bar')
      const barLeft = make('div', '', 'amcpay-bar-left')
      const barDot = make('span', '', 'amcpay-bar-dot')
      const barTitle = make(
        'span',
        options.tx_type === 'DEPOSIT' ? 'AMC Pay · Deposit Saldo Otomatis' : 'AMC Pay · Menunggu Pembayaran',
        'amcpay-bar-title',
      )
      const close = make('button', '× Tutup', 'amcpay-bar-close')
      const frame = make('iframe')

      close.type = 'button'
      close.ariaLabel = 'Tutup pembayaran'
      barLeft.append(barDot, barTitle)
      bar.append(barLeft, close)

      frame.src = base.origin + '/pay/' + reference
      try {
        const t = localStorage.getItem('amc_order_theme')
        if (['light', 'dark'].includes(t)) frame.src += '?theme=' + t
      } catch {}
      frame.title = 'Pembayaran AMC Pay'
      frame.allow = 'clipboard-write'
      frame.referrerPolicy = 'no-referrer'

      let final = null
      let paidHandled = false
      let checking = false

      const markPaid = async (t) => {
        final = t
        bar.classList.remove('is-warn')
        bar.classList.add('is-paid')
        barTitle.textContent =
          options.tx_type === 'DEPOSIT'
            ? '✓ Deposit Lunas · Saldo Otomatis Masuk'
            : '✓ Pembayaran Lunas Terverifikasi'
        close.textContent = options.tx_type === 'DEPOSIT' ? '✓ Selesai & Cek Saldo' : '✓ Selesai & Tutup'
        if (!paidHandled && !t.simulator) {
          paidHandled = true
          window.dispatchEvent(new CustomEvent('amc-pay:paid', { detail: t }))
          if (typeof window.confetti === 'function') {
            try {
              window.confetti({ particleCount: 70, spread: 60 })
            } catch {}
          }
          try {
            await options.onPaidLive?.(t)
          } catch (err) {
            console.warn('AMC Pay onPaidLive error:', err)
          }
        }
      }

      const verifyStatus = async () => {
        if (checking || final?.status === 'PAID') return final
        checking = true
        try {
          const t = await api('transactions/' + reference)
          if (t.status === 'PAID') {
            await markPaid(t)
          } else if (t.status !== 'PENDING') {
            final = t
            bar.classList.add('is-warn')
            barTitle.textContent =
              t.status === 'EXPIRED' ? 'Tagihan Kedaluwarsa' : 'Tagihan Dibatalkan'
          }
          return t
        } catch {
          return null
        } finally {
          checking = false
        }
      }

      const listener = async (ev) => {
        if (
          ev.origin !== base.origin ||
          ev.source !== frame.contentWindow ||
          ev.data?.type !== 'amc-pay' ||
          ev.data.reference !== reference
        )
          return
        await verifyStatus()
      }

      window.addEventListener('message', listener)
      const fallbackPoll = setInterval(() => {
        if (!modal.open || final) {
          clearInterval(fallbackPoll)
          return
        }
        verifyStatus()
      }, 10000)

      close.onclick = async () => {
        if (!final) {
          close.disabled = true
          await verifyStatus()
          close.disabled = false
        }
        if (modal.open) modal.close()
      }

      modal.onclose = () => {
        clearInterval(fallbackPoll)
        window.removeEventListener('message', listener)
        modal.remove()
        resolve(final || { status: 'CLOSED', reference, checkout_url: frame.src })
      }

      modal.append(bar, frame)
      parent.body.append(modal)
      modal.showModal()
    })
  }

  async function pay(options) {
    if (active) return { status: 'BUSY' }
    active = true
    try {
      let ref = options.reference
      const id = options.merchant_order_id
      const type = options.tx_type || 'ORDER'
      const user = window.AMCFirebaseAccount?.currentUser
      const key = 'amcpay:' + type + ':' + (user?.uid || '') + ':' + id
      if (!ref) {
        const token = options.idToken || (await user?.getIdToken())
        if (!token) throw Error('Masuk ke akun AMC untuk membayar.')
        showLoading(
          options.loadingTitle || (type === 'DEPOSIT' ? 'Menyiapkan Deposit AMC Pay…' : 'Menyiapkan QRIS AMC Pay…'),
          'Menghasilkan QRIS nominal unik otomatis…',
        )
        let prior
        let revision = ''
        try {
          prior = sessionStorage.getItem(key)
        } catch {}
        if (prior) {
          try {
            const old = await api('transactions/' + prior)
            if (['EXPIRED', 'CANCELLED'].includes(old.status)) revision = '-' + old.reference
            if (
              ['PENDING', 'PAID'].includes(old.status) &&
              old.base_amount === options.base_amount &&
              old.merchant_order_id === id
            )
              ref = prior
          } catch {}
        }
        if (!ref) {
          let method = options.channel_code
          if (!method) {
            const c = await api('channels')
            hideLoading()
            method = await choose(c.channels, c.qris_route)
            if (!method) return { status: 'CLOSED' }
            showLoading('Membuat Tagihan AMC Pay…', 'Menghasilkan QRIS nominal unik otomatis…')
          }
          const data = {
            merchant_order_id: id,
            tx_type: type,
            base_amount: options.base_amount,
            channel_code: method,
            return_url: cleanReturnUrl(options.return_url),
          }
          const response = await api('transactions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: 'Bearer ' + token,
              'Idempotency-Key':
                options.idempotency_key || ['amc', type, id, method].join('-') + revision,
            },
            body: JSON.stringify(data),
          })
          ref = response.reference
          try {
            sessionStorage.setItem(key, ref)
          } catch {}
        }
        hideLoading()
      }
      const result = await open(ref, options)
      if (result.status === 'PAID' && !result.simulator) {
        options.onPaid?.(result)
      } else {
        options.onClose?.(result)
      }
      return result
    } finally {
      hideLoading()
      active = false
    }
  }

  function prepareOrderId(uid, fingerprint, currentId, generateFn) {
    const fpKey = (oid) => 'amcpay:order-fp:' + oid
    const refKey = (oid) => 'amcpay:ORDER:' + (uid || '') + ':' + oid
    let orderId = currentId
    let savedFp = null
    try {
      savedFp = sessionStorage.getItem(fpKey(orderId))
    } catch {}
    if (savedFp && savedFp !== fingerprint && typeof generateFn === 'function') {
      orderId = generateFn()
      const input = parent.getElementById('inputOrderCode')
      if (input) input.value = orderId
      savedFp = null
    }
    let hasRef = false
    try {
      hasRef = Boolean(sessionStorage.getItem(refKey(orderId)))
    } catch {}
    return { orderId, alreadyTracked: Boolean(savedFp === fingerprint || hasRef) }
  }

  function markOrderTracked(orderId, fingerprint) {
    try {
      sessionStorage.setItem('amcpay:order-fp:' + orderId, fingerprint)
    } catch {}
  }

  function clearOrderTracked(orderId) {
    try {
      sessionStorage.removeItem('amcpay:order-fp:' + orderId)
    } catch {}
  }

  function depositKey(uid, amount) {
    return 'amcpay:pending-deposit:' + (uid || '') + ':' + Number(amount || 0)
  }

  function getPendingDeposit(uid, amount) {
    try {
      return sessionStorage.getItem(depositKey(uid, amount)) || ''
    } catch {
      return ''
    }
  }

  function savePendingDeposit(uid, amount, depositId) {
    try {
      sessionStorage.setItem(depositKey(uid, amount), depositId)
    } catch {}
  }

  function clearPendingDeposit(uid, amount) {
    try {
      sessionStorage.removeItem(depositKey(uid, amount))
    } catch {}
  }

  function updateDepositSubmitButton(amount) {
    const btn = parent.getElementById('btnSubmitDeposit')
    if (!btn) return
    const label = amount
      ? 'Bayar Deposit ' + fmtRp(amount) + ' via AMC Pay (QRIS)'
      : 'Bayar Deposit via AMC Pay (QRIS)'
    btn.textContent = label
  }

  function renderDepositBanner(amount) {
    const card = parent.getElementById('depositQrisCard')
    window._depositQrLoaded = true
    window._depositQrOpenedAt = Date.now() - 10000
    updateDepositSubmitButton(amount)
    if (!card) return
    card.classList.remove('hidden')
    card.textContent = ''
    const box = make('div', '', 'amcpay-deposit-banner')
    const icon = make('div', '⚡', 'amcpay-deposit-icon')
    const body = make('div', '', 'amcpay-deposit-body')
    body.append(
      make('span', 'AMC Pay · Otomatis', 'amcpay-deposit-badge'),
      make('h4', 'Deposit ' + fmtRp(amount) + ' · Biaya Admin Rp 0', 'amcpay-deposit-title'),
      make(
        'p',
        'Klik tombol di bawah untuk memunculkan QRIS Dinamis GoPay Merchant dengan kode unik otomatis. Setelah transfer berhasil, saldo AMC kamu langsung bertambah dalam hitungan detik!',
        'amcpay-deposit-desc',
      ),
    )
    box.append(icon, body)
    card.append(box)
  }

  const initDepositUi = () => {
    updateDepositSubmitButton(window._depositSelectedAmount || 0)
  }
  if (parent.readyState === 'loading') parent.addEventListener('DOMContentLoaded', initDepositUi)
  else initDepositUi()

  window.AMCPay = Object.freeze({
    pay,
    open: (reference, options) => pay({ ...(options || {}), reference }),
    status: (reference) => api('transactions/' + encodeURIComponent(reference)),
    showLoading,
    hideLoading,
    prepareOrderId,
    markOrderTracked,
    clearOrderTracked,
    getPendingDeposit,
    savePendingDeposit,
    clearPendingDeposit,
    renderDepositBanner,
  })
})()
