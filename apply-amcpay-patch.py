#!/usr/bin/env python3
"""Patch transaksional & idempotent untuk order.amc.web.id (hanya blok QRIS & Deposit)."""
from pathlib import Path
import argparse, os, re, shutil, tempfile

MARK = "<!-- AMC-PAY:v2 -->"
OLD_MARK = "<!-- AMC-PAY:v1 -->"
HEAD = MARK + """
<link rel="stylesheet" href="./amc-pay-modal.css?v=20261213">
<script src="./amc-pay-sdk.js?v=20261213" data-base-url="https://pay.amc.web.id"></script>
<!-- /AMC-PAY:v2 -->
"""

MODAL_HOOK = """    // AMC-PAY:MODAL
    if (window.AMCPay) {
        confirmPayment();
        return;
    }
"""

DEPOSIT_UI_HOOK = """    // AMC-PAY:DEPUI
    if (window.AMCPay && typeof window.AMCPay.renderDepositBanner === 'function') {
        window.AMCPay.renderDepositBanner(amount);
        return;
    }
"""

ORDER_CHECKOUT_BLOCK = """        // AMC-PAY:ORDER
        if (!window.AMCPay) throw new Error('AMC Pay belum termuat. Muat ulang halaman.');
        const amcUser = window.AMCFirebaseAccount?.currentUser;
        if (!amcUser) {
            if (typeof openAmcAuthGate === 'function') openAmcAuthGate('register');
            throw new Error('Masuk atau daftar akun AMC terlebih dahulu untuk membayar via QRIS.');
        }
        const amcServiceName = document.getElementById('inputPaket')?.value || '';
        const amcPackageName = document.getElementById('inputDurasi')?.value || '';
        const amcNominal = parseCurrencyNumber(document.getElementById('inputHarga')?.value || '0');
        const amcFp = [amcUser.uid, amcServiceName, amcPackageName, amcNominal].join('|');
        const amcPrep = window.AMCPay.prepareOrderId(
            amcUser.uid,
            amcFp,
            orderId,
            typeof generateOrderId === 'function' ? generateOrderId : null
        );
        orderId = amcPrep.orderId;
        if (!amcPrep.alreadyTracked) {
            await saveOrderTracking(orderId, { paymentMethod: 'qris', isFlashSale: isFlashCheckout });
            window.AMCPay.markOrderTracked(orderId, amcFp);
        }
        let amcDeliveredAccount = null;
        const amcRunPostPaid = async () => {
            await submitOrderFormOptional(orderId);
            if (activeVoucher) {
                try { recordVoucherUsage(activeVoucher.code); } catch (e) {}
            }
            if (window._lastCheckoutCoinDiscAmt > 0 && typeof consumeAmcCoinsForOrder === 'function') {
                try {
                    consumeAmcCoinsForOrder(window._lastCheckoutCoinDiscAmt);
                    window._lastCheckoutCoinDiscAmt = 0;
                } catch (e) {}
            }
            if (isFlashCheckout && currentService) {
                try {
                    if (typeof incrementFlashSaleSold === 'function') {
                        incrementFlashSaleSold(currentService.id, selectedOpt.baseOptionId || selectedOpt.id);
                    } else if (typeof recordFlashSaleSold === 'function' && selectedOpt.flashItemId) {
                        recordFlashSaleSold(selectedOpt.flashItemId);
                    }
                } catch (fsErr) {
                    console.warn('Update stok Flash Sale dilewati:', fsErr);
                }
            }
            try {
                if (typeof tryAutoDeliverFromInventory === 'function' && currentService) {
                    const delRes = await tryAutoDeliverFromInventory(orderId, currentService.id, amcPackageName).catch(() => null);
                    if (delRes && delRes.delivered && delRes.accountData) amcDeliveredAccount = delRes.accountData;
                }
                if (typeof clearCartDraft === 'function') clearCartDraft(false);
                if (typeof saveMultiCartItems === 'function') saveMultiCartItems([]);
                if (typeof updateMobileBuyBar === 'function') updateMobileBuyBar();
                const noteEl = document.getElementById('inputOrderNote');
                const buyerNoteVal = (noteEl?.value || '').trim();
                pushOwnerNotificationGuest({
                    orderId,
                    buyerName: document.getElementById('inputName')?.value || '',
                    customerPhone: normalizePhone(document.getElementById('inputWa')?.value || ''),
                    customerEmail: document.getElementById('inputEmail')?.value || '',
                    service: amcServiceName,
                    pkg: amcPackageName,
                    total: amcNominal,
                    buyerNote: buyerNoteVal,
                    paymentMethod: 'QRIS AMC Pay (Otomatis Lunas)'
                }).catch((err) => console.warn('Notif owner gagal:', err));
                if (noteEl) {
                    noteEl.value = '';
                    if (typeof updateOrderBuyerNoteSummary === 'function') updateOrderBuyerNoteSummary();
                }
                const codeInput = document.getElementById('inputOrderCode');
                if (codeInput) codeInput.value = '';
                window.AMCPay.clearOrderTracked(orderId);
                window.AMCFirebaseAccount?.refreshUserOrders?.().catch(() => null);
                if (typeof triggerOrderSuccessNotification === 'function') {
                    triggerOrderSuccessNotification({
                        orderId,
                        nama: document.getElementById('inputName')?.value || '',
                        layanan: amcServiceName,
                        paket: amcPackageName,
                        harga: formatRp(amcNominal),
                        paymentMethod: 'amc_pay',
                        status: amcDeliveredAccount ? 'selesai' : 'pembayaran_diterima',
                        autoVerified: true
                    });
                }
            } catch (postErr) {
                console.warn('Post-order hook dilewati:', postErr);
            }
        };
        const amcResult = await window.AMCPay.pay({
            merchant_order_id: orderId,
            tx_type: 'ORDER',
            base_amount: amcNominal,
            channel_code: 'QRIS',
            onPaidLive: amcRunPostPaid
        });
        if (amcResult.status !== 'PAID' || amcResult.simulator) return;
        if (amcDeliveredAccount && typeof showInvoice === 'function') {
            showInvoice({
                orderId,
                nama: document.getElementById('inputName')?.value || '',
                layanan: amcServiceName,
                paket: amcPackageName,
                harga: formatRp(amcNominal),
                jenis_order: document.getElementById('inputOrderType')?.value || '',
                game_username: document.getElementById('inputGameUsername')?.value || '',
                paymentMethod: 'amc_pay',
                status: 'selesai',
                autoVerified: true,
                accountData: amcDeliveredAccount
            });
        }
        return;
"""

DEPOSIT_CHECKOUT_FULL = """    // AMC-PAY:DEPOSIT
    if (window.AMCPay) {
        const btn = document.getElementById('btnSubmitDeposit');
        const prevHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full"></span> Membuka AMC Pay...';
        }
        try {
            const depUid = window.AMCFirebaseAccount.currentUser.uid;
            let depositId = window.AMCPay.getPendingDeposit(depUid, amount);
            if (depositId) {
                try {
                    const prevRef = sessionStorage.getItem('amcpay:DEPOSIT:' + depUid + ':' + depositId);
                    if (prevRef) {
                        const prevTx = await window.AMCPay.status(prevRef);
                        if (prevTx.status !== 'PENDING') {
                            window.AMCPay.clearPendingDeposit(depUid, amount);
                            depositId = '';
                        }
                    }
                } catch (_) {
                    depositId = '';
                }
            }
            if (!depositId) {
                depositId = await window.AMCFirebaseAccount.createDeposit(amount);
                window.AMCPay.savePendingDeposit(depUid, amount, depositId);
            }
            const amcDeposit = await window.AMCPay.pay({
                merchant_order_id: depositId,
                tx_type: 'DEPOSIT',
                base_amount: Number(amount),
                channel_code: 'QRIS',
                onPaidLive: async () => {
                    window.AMCPay.clearPendingDeposit(depUid, amount);
                    await window.AMCFirebaseAccount.refreshMyDeposits?.().catch(() => null);
                    await window.AMCFirebaseAccount.loadMutasiSaldo?.().catch(() => null);
                }
            });
            if (amcDeposit.status === 'PAID' && !amcDeposit.simulator) {
                window.AMCPay.clearPendingDeposit(depUid, amount);
                await window.AMCFirebaseAccount.refreshMyDeposits?.().catch(() => null);
                showCustomAlert('Deposit Berhasil!', 'Pembayaran ' + depositId + ' telah terverifikasi otomatis dan saldo AMC kamu langsung bertambah.');
            }
        } catch (err) {
            showCustomAlert('Deposit Gagal', err.message || 'Tidak bisa membuka pembayaran deposit AMC Pay.');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = prevHtml;
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }
        return;
    }
"""

DEPOSIT_MINIMAL = """
            // AMC-PAY:DEPOSIT
            if (!window.AMCPay) throw new Error('AMC Pay tidak termuat.');
            const amcDeposit = await window.AMCPay.pay({merchant_order_id:depositId,tx_type:'DEPOSIT',base_amount:Number(amount),channel_code:'QRIS'});
            if (amcDeposit.status === 'PAID' && !amcDeposit.simulator) {
                await window.AMCFirebaseAccount.refreshMyDeposits?.();
                showCustomAlert('Pembayaran diterima', 'Deposit ' + depositId + ' sedang disinkronkan.');
            }
            return;"""


def patch(text: str) -> str:
    if OLD_MARK in text:
        raise ValueError("Patch versi lama (v1) terdeteksi. Pulihkan backup index.html.bak-pre-amcpay terlebih dahulu.")
    tags = (MARK, "// AMC-PAY:ORDER", "// AMC-PAY:DEPOSIT")
    if all(text.count(x) == 1 for x in tags):
        return text
    if any(x in text for x in tags):
        raise ValueError("Patch parsial terdeteksi")

    def locate(pattern):
        found = list(re.finditer(pattern, text, re.M))
        if len(found) != 1:
            raise ValueError("Anchor tidak tunggal: " + pattern[:60])
        return found[0]

    def locate_optional(pattern):
        found = list(re.finditer(pattern, text, re.M))
        if len(found) > 1:
            raise ValueError("Anchor opsional ganda: " + pattern[:60])
        return found[0] if found else None

    head = locate(r'(?i:</head\s*>)')

    # 1. confirmPayment() — replace QRIS body cleanly with AMC Pay flow
    start = locate(r'async\s+function\s+confirmPayment\s*\(\s*\)\s*\{')
    end = re.search(r'^\}', text[start.end():], re.M)
    if not end:
        raise ValueError("Batas confirmPayment tidak ditemukan")
    stop = start.end() + end.start()
    original = text[start.start():stop]
    old_track = re.compile(
        r"""await\s+saveOrderTracking\(\s*orderId,\s*\{\s*paymentMethod:\s*['"]qris['"]\s*,\s*isFlashSale:\s*isFlashCheckout\s*\}\s*\);"""
    )
    anchor_submit = 'await submitOrderFormOptional(orderId);'
    if original.count(anchor_submit) != 1 or len(old_track.findall(original)) != 1:
        raise ValueError("Flow QRIS berubah, hentikan patch")

    # Allow reassigning orderId when fingerprint changes
    revised = re.sub(r'\bconst\s+orderId\s*=\s*ensureOrderId\(\);', 'let orderId = ensureOrderId();', original, count=1)
    if 'const selectedOpt =' in revised:
        # Full order.amc.web.id confirmPayment(): replace body from anchor_submit to outer catch
        catch_idx = revised.rfind('\n    } catch(')
        if catch_idx == -1:
            raise ValueError("Blok catch confirmPayment tidak ditemukan")
        submit_idx = revised.find(anchor_submit)
        line_start = revised.rfind('\n', 0, submit_idx) + 1
        revised = revised[:line_start] + ORDER_CHECKOUT_BLOCK + revised[catch_idx + 1:]
    else:
        # Minimal test fixture compatibility
        revised = old_track.sub("", revised).replace(
            anchor_submit,
            """        // AMC-PAY:ORDER
        if (!window.AMCPay || !window.AMCFirebaseAccount?.currentUser)
            throw new Error('Masuk ke akun AMC dan pastikan AMC Pay aktif.');
        const amcNominal = parseCurrencyNumber(document.getElementById('inputHarga')?.value || '0');
        const amcOldRef = sessionStorage.getItem('amcpay:ORDER:' + window.AMCFirebaseAccount.currentUser.uid + ':' + orderId);
        if (!amcOldRef) await saveOrderTracking(orderId, {paymentMethod:'qris',isFlashSale:isFlashCheckout});
        const amcResult = await window.AMCPay.pay({merchant_order_id:orderId,tx_type:'ORDER',base_amount:amcNominal,channel_code:'QRIS'});
        if (amcResult.status !== 'PAID' || amcResult.simulator) return;
        """ + anchor_submit,
            1,
        )

    edits = [(head.start(), head.start(), HEAD), (start.start(), stop, revised)]

    # 2. Deposit checkout: full requestDeposit() if present, else minimal anchor
    req_dep_gate = locate_optional(
        r"""    if\(window\._depositQrLoaded === false\)\{"""
    )
    if req_dep_gate:
        edits.append((req_dep_gate.start(), req_dep_gate.start(), DEPOSIT_CHECKOUT_FULL))
    else:
        dep = locate(r'const\s+depositId\s*=\s*await\s+window\.AMCFirebaseAccount\.createDeposit\(\s*amount\s*\);')
        edits.append((dep.end(), dep.end(), DEPOSIT_MINIMAL))

    # 3. Direct AMC Pay launch in showModal(opt) — skip old static qris.png modal
    show_modal = locate_optional(r'^function\s+showModal\s*\(\s*opt\s*\)\s*\{')
    if show_modal:
        edits.append((show_modal.end(), show_modal.end(), "\n" + MODAL_HOOK))

    # 4. Upgrade Deposit QRIS card UI — hide old static deposit QRIS
    dep_ui = locate_optional(r'^function\s+renderDepositQris\s*\(\s*amount\s*\)\s*\{')
    if dep_ui:
        edits.append((dep_ui.end(), dep_ui.end(), "\n" + DEPOSIT_UI_HOOK))

    # 5. Keep multi-cart items intact if user cancels AMC Pay QRIS modal
    multi_cart_qris = locate_optional(
        r"""        setPaymentMethod\('qris'\);\r?\n        showModal\(\{ id: 'multi_cart', name: combinedPackages, price: finalTotal \}\);\r?\n        saveMultiCartItems\(\[\]\);\r?\n        updateMobileBuyBar\(\);"""
    )
    if multi_cart_qris:
        edits.append((
            multi_cart_qris.start(),
            multi_cart_qris.end(),
            "        setPaymentMethod('qris');\n"
            "        showModal({ id: 'multi_cart', name: combinedPackages, price: finalTotal });\n"
            "        if (!window.AMCPay) { saveMultiCartItems([]); updateMobileBuyBar(); }",
        ))

    # 6. Show accurate AMC Pay status/method label inside showInvoice()
    inv_method = locate_optional(
        r"""    const paymentMethod = isFreeVoucher\r?\n        \? 'Voucher 100% \(Gratis · Rp 0\)'\r?\n        : \(\(rawMethod === 'saldo'\) \? 'Saldo AMC \(Otomatis Lunas\)' : 'QRIS \(Menunggu Verifikasi\)'\);"""
    )
    if inv_method:
        edits.append((
            inv_method.start(),
            inv_method.end(),
            "    const isAmcPayAuto = rawMethod === 'amc_pay' || Boolean(orderData.autoVerified) || Boolean(orderData.amcPayRef);\n"
            "    const paymentMethod = isFreeVoucher\n"
            "        ? 'Voucher 100% (Gratis · Rp 0)'\n"
            "        : (rawMethod === 'saldo' ? 'Saldo AMC (Otomatis Lunas)' : (isAmcPayAuto ? 'QRIS AMC Pay (Otomatis Lunas)' : 'QRIS (Menunggu Verifikasi)'));",
        ))

    # Validate non-overlapping edits
    ordered = sorted(edits, key=lambda x: x[0], reverse=True)
    for k in range(len(ordered) - 1):
        if ordered[k][0] < ordered[k + 1][1]:
            raise ValueError("Edit tumpang tindih terdeteksi")
    for i, j, s in ordered:
        text = text[:i] + s + text[j:]
    return text


def main():
    a = argparse.ArgumentParser()
    a.add_argument('folder', type=Path, nargs='?', default=Path.cwd())
    a.add_argument('--check', action='store_true')
    dest = a.parse_args()
    root = dest.folder.resolve()
    f = root / 'index.html'
    if f.is_symlink():
        raise ValueError('Gunakan berkas asli')
    original = f.read_bytes()
    raw = original.decode('utf8')
    updated = patch(raw)
    if updated != raw and b'\r\n' in original:
        updated = updated.replace('\r\n', '\n').replace('\n', '\r\n')
    if dest.check:
        print('Anchor cocok' if updated != raw else 'Patch terpasang')
        return
    backup = f.with_name("index.html.bak-pre-amcpay")
    if updated != raw:
        if backup.exists() and backup.read_bytes() != original:
            raise ValueError('Backup berbeda, simpan secara terpisah terlebih dahulu')
        if not backup.exists():
            shutil.copy2(f, backup)
    for name in ('amc-pay-sdk.js', 'amc-pay-modal.css'):
        src = Path(__file__).resolve().with_name(name)
        dst = root / name
        if src != dst:
            shutil.copy2(src, dst)
        elif not dst.exists():
            raise FileNotFoundError(f'File pendukung tidak ditemukan: {dst}')
    if updated != raw:
        with tempfile.NamedTemporaryFile(dir=root, delete=False) as tmp:
            tmp.write(updated.encode("utf8"))
        shutil.copymode(f, tmp.name)
        os.replace(tmp.name, f)
    print("Patch AMC Pay siap")


if __name__ == '__main__':
    main()
