// --- 💳 5. BÉRLET FELTÖLTÉS LOGIKA (ESETI - RETESSZEL) ---
const btnTopupScan = document.getElementById('btn-topup-scan');
if (btnTopupScan) {
    btnTopupScan.addEventListener('click', async () => {
        if (!('NDEFReader' in window)) { showStatus('topup-status', '⚠️ Az NFC nem támogatott!', 'error'); return; }
        try {
            showStatus('topup-status', '⏳ Érintsd meg a feltölteni kívánt kártyát...', 'info');
            window.currentNfcController = new AbortController();
            const ndef = new NDEFReader();
            await ndef.scan({ signal: window.currentNfcController.signal });
            
            ndef.onreading = (event) => {
                const cardUid = event.serialNumber;
                if (!cardUid) return;
                
                if (window.currentNfcController) window.currentNfcController.abort();
                const tx = db.transaction(["members"], "readwrite");
                tx.objectStore("members").index("nfc_uid").get(cardUid).onsuccess = function(e) {
                    const member = e.target.result;
                    if (!member) { showStatus('topup-status', '❌ Ez a kártya nincs regisztrálva!', 'error'); return; }
                    if (member.remaining_occasions > 0) { showStatus('topup-status', `❌ Csak teljesen lefutott bérletet lehet feltölteni! (${member.remaining_occasions} alkalom maradt)`, 'error'); return; }
                    
                    const amount = parseInt(document.getElementById('topup-pass').value);
                    member.remaining_occasions = amount;
                    member.history.push({ type: 'buy', date: new Date().toISOString(), amount: amount });
                    tx.objectStore("members").put(member).onsuccess = function() {
                        showStatus('topup-status', `✅ Sikeres feltöltés! Diák: ${member.name} (+${amount} alkalom)`, 'success');
                        renderMembers();
                    };
                };
            };
        } catch (err) { showStatus('topup-status', '❌ NFC hiba: ' + err.message, 'error'); }
    });
}
