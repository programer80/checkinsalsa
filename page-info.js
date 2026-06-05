// --- 🔍 8. TALÁLT KÁRTYA ÉS DIÁK ELLENŐRZÉSE LOGIKA ---
const infoStatusBox = document.getElementById('info-status');

if (infoStatusBox) {
    infoStatusBox.style.cursor = 'pointer'; 
    infoStatusBox.style.padding = '16px'; 
    infoStatusBox.style.textAlign = 'center';
    infoStatusBox.style.border = '2px dashed var(--primary)'; 
    infoStatusBox.innerHTML = '<b>Kattints ide a talált kártya 👉 beolvasásához</b> 👈';
    infoStatusBox.addEventListener('click', () => startEsetiCardInfo());
}

// Név alapú keresés és lenyíló javaslatok kezelése a vizsgáló oldalon
const infoNameSearch = document.getElementById('info-name-search');
const infoSuggestions = document.getElementById('info-search-suggestions');

if (infoNameSearch && infoSuggestions) {
    infoNameSearch.addEventListener('input', () => {
        const searchText = infoNameSearch.value.trim().toLowerCase();
        infoSuggestions.innerHTML = '';
        
        if (!searchText || !db) return;
        
        const tx = db.transaction(["members"], "readonly");
        tx.objectStore("members").getAll().onsuccess = function(e) {
            const members = e.target.result;
            
            members.forEach(member => {
                if (member.name.toLowerCase().includes(searchText)) {
                    const item = document.createElement('div');
                    item.style.padding = '10px';
                    item.style.cursor = 'pointer';
                    item.style.borderBottom = '1px solid #f1f5f9';
                    item.style.fontSize = '14px';
                    item.style.color = 'var(--text-main)';
                    item.innerHTML = `👤 <b>${member.name}</b> <span style="font-size:11px; color:var(--text-muted);">(${member.remaining_occasions} alk.)</span>`;
                    
                    // Kattintásra betöltjük a diák teljes adatlapját
                    item.addEventListener('click', () => {
                        window.lastInfoScannedMember = member;
                        renderInfoCardWithFilter('');
                        infoNameSearch.value = member.name;
                        infoSuggestions.innerHTML = '';
                    });
                    
                    infoSuggestions.appendChild(item);
                }
            });
        };
    });
}

window.lastInfoScannedMember = null;
async function startEsetiCardInfo() {
    if (!('NDEFReader' in window)) { alert("⚠️ Az NFC nem támogatott!"); return; }
    try {
        showStatus('info-status', '⏳ Érintsd meg a talált kártyát az adatok lekéréséhez...', 'info');
        window.currentNfcController = new AbortController(); const ndef = new NDEFReader();
        await ndef.scan({ signal: window.currentNfcController.signal });
        ndef.onreading = (event) => {
            const cardUid = event.serialNumber; if (!cardUid) return;
            if (window.currentNfcController) window.currentNfcController.abort();
            const tx = db.transaction(["members"], "readonly");
            tx.objectStore("members").index("nfc_uid").get(cardUid).onsuccess = function(e) {
                const member = e.target.result; const container = document.getElementById('info-result-container'); if (!container) return;
                if (!member) { 
                    container.innerHTML = `<div class="card" style="border: 2px solid var(--danger);"><h3 style="color: var(--danger);">❌ Ismeretlen kártya</h3><p>Nincs tag ezzel a kártyával (ID: ${cardUid})</p></div>`; 
                    window.lastInfoScannedMember = null;
                } else {
                    window.lastInfoScannedMember = member;
                    renderInfoCardWithFilter('');
                }
                if (infoStatusBox) { infoStatusBox.className = 'status-box info'; infoStatusBox.innerHTML = '<b>Kattints ide a talált kártya 👉 beolvasásához</b> 👈'; }
            };
        };
    } catch (err) { showStatus('info-status', '❌ NFC hiba: ' + err.message, 'error'); }
}

function renderInfoCardWithFilter(filterDateStr = '') {
    const member = window.lastInfoScannedMember;
    const container = document.getElementById('info-result-container');
    if (!member || !container) return;
    let historyHTML = '<div class="history-scrollbox" id="info-history-box">';
    let hasMatch = false;
    if (member.history && member.history.length > 0) {
        const reversedHistory = [...member.history].reverse();
        reversedHistory.forEach(h => {
            const d = new Date(h.date);
            const evHonapNap = d.toISOString().split('T')[0];
            if (filterDateStr && evHonapNap !== filterDateStr) return;
            
            hasMatch = true;
            const szepDatum = `${d.toLocaleDateString('hu-HU')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
            let tipusSzoveg = "Belépés";
            if (h.type === 'buy') tipusSzoveg = `Bérletvásárlás (+${h.amount})`;
            if (h.type === 'refund') tipusSzoveg = "Visszavonás (+1)";
            if (h.type === 'card-replacement') tipusSzoveg = "Kártyacsere 🔄";
            
            historyHTML += `<div class="history-item ${h.type}"><span><b>${tipusSzoveg}</b></span><span style="color: var(--text-muted); font-size: 11px;">${szepDatum}</span></div>`;
        });
    }
    if (!hasMatch) { historyHTML += `<p style="color:var(--text-muted); padding:6px; font-size:11px; text-align:center;">${filterDateStr ? '❌ Nincs tevékenység ezen a napon.' : 'Nincs rögzített előzmény.'}</p>`; }
    historyHTML += '</div>';
    container.innerHTML = `
        <div class="card" style="border: 2px solid var(--primary);">
            <h3 style="color: var(--primary);">👤 Megtalált tag adatai</h3>
            <p style="font-size: 16px; margin-top: 4px;">Név: <b>${member.name}</b></p>
            <p>E-mail: <b>${member.email || 'Nincs megadva'}</b></p>
            <p>Telefon: <b>${member.phone || 'Nincs megadva'}</b></p>
            <p>Aktuális egyenleg: <b style="color: var(--success);">${member.remaining_occasions} alkalom</b></p>
            <hr style="border: none; border-top: 1px solid #cbd5e1; margin: 8px 0;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px;">
                <p style="font-size: 13px; font-weight: 600; color: var(--primary);">📋 Történet szűrése napra:</p>
                <input type="date" id="info-date-filter" value="${filterDateStr}" style="width: auto; padding: 6px; font-size: 12px; border-radius: 6px;" onchange="renderInfoCardWithFilter(this.value)">
            </div>
            ${historyHTML}
            <p style="font-size: 11px; color: var(--text-muted); margin-top: 6px;">Kártya UID: ${member.nfc_uid}</p>
        </div>`;
}
