// --- 👤 3. TAGOK REGISZTRÁCIÓJA LOGIKA ---
const btnRegScan = document.getElementById('btn-reg-scan');
if (btnRegScan) {
    btnRegScan.addEventListener('click', async () => {
        const name = document.getElementById('reg-name').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const phone = document.getElementById('reg-phone').value.trim();
        const passOccasions = parseInt(document.getElementById('reg-pass').value);
        const gdprAccepted = document.getElementById('reg-gdpr').checked;
        
        if (!name) { showStatus('reg-status', '❌ Kérlek, add meg a diák nevét!', 'error'); return; }
        if (!gdprAccepted) { showStatus('reg-status', '❌ Az ÁSZF és GDPR elfogadása kötelező!', 'error'); return; }
        if (!('NDEFReader' in window)) { showStatus('reg-status', '⚠️ Az NFC nem támogatott ezen a készüléken!', 'error'); return; }
        
        try {
            showStatus('reg-status', '⏳ Érintsd a regisztrálni kívánt NFC kártyát a telefonhoz...', 'info');
            window.currentNfcController = new AbortController();
            const ndef = new NDEFReader();
            await ndef.scan({ signal: window.currentNfcController.signal });
            
            ndef.onreading = (event) => {
                const cardUid = event.serialNumber;
                if (!cardUid) { 
                    if (window.currentNfcController) window.currentNfcController.abort();
                    showStatus('reg-status', '❌ Sikertelen leolvasás! Próbáld újra.', 'error'); 
                    return; 
                }
                
                if (window.currentNfcController) window.currentNfcController.abort();
                
                const tx = db.transaction(["members"], "readwrite");
                const store = tx.objectStore("members");
                
                const newMember = {
                    name: name, email: email, phone: phone, nfc_uid: cardUid,
                    remaining_occasions: passOccasions, gdpr_accepted: true,
                    history: [{ type: 'buy', date: new Date().toISOString(), amount: passOccasions }]
                };
                
                const addRequest = store.add(newMember);
                addRequest.onsuccess = function() {
                    showStatus('reg-status', `🎉 Sikeres regisztráció! Név: ${name}`, 'success');
                    document.getElementById('reg-name').value = '';
                    document.getElementById('reg-email').value = '';
                    document.getElementById('reg-phone').value = '';
                    document.getElementById('reg-gdpr').checked = false;
                    if (typeof renderMembers === "function") renderMembers();
                };
                
                addRequest.onerror = function(e) {
                    e.preventDefault(); 
                    if (e.target.error.name === "ConstraintError") {
                        showStatus('reg-status', `❌ Ez a kártya már ki van adva egy másik diákhoz! (UID: ${cardUid})`, 'error');
                    } else {
                        showStatus('reg-status', '❌ Mentési hiba: ' + e.target.error.message, 'error');
                    }
                };
            };
        } catch (error) {
            showStatus('reg-status', '❌ NFC hiba: ' + error.message, 'error');
        }
    });
}
