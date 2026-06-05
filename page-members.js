// --- 👥 7. TAGOK LISTÁZÁSA ÉS MANUÁLIS FUNKCIÓK ---
const searchInput = document.getElementById('member-search');
if (searchInput) { 
    searchInput.addEventListener('input', () => renderMembers(searchInput.value.trim())); 
}

const btnSearchNfc = document.getElementById('btn-search-nfc');
if (btnSearchNfc) {
    btnSearchNfc.addEventListener('click', async () => {
        if (!('NDEFReader' in window)) { showStatus('member-list-status', '⚠️ Az NFC nem támogatott!', 'error'); return; }
        try {
            showStatus('member-list-status', '⏳ Húzd le a keresendő kártyát...', 'info');
            window.currentNfcController = new AbortController();
            const ndef = new NDEFReader();
            await ndef.scan({ signal: window.currentNfcController.signal });
            ndef.onreading = (event) => {
                const cardUid = event.serialNumber; if (!cardUid) return;
                if (window.currentNfcController) window.currentNfcController.abort();
                document.getElementById('member-search').value = cardUid;
                renderMembers(cardUid);
            };
        } catch (err) { alert("❌ NFC hiba: " + err.message); }
    });
}

function renderMembers(filterText = '') {
    if (!db) return;
    const tx = db.transaction(["members"], "readonly");
    const container = document.getElementById('members-container'); if (!container) return;
    container.innerHTML = '';
    
    tx.objectStore("members").getAll().onsuccess = function(e) {
        const members = e.target.result; let count = 0;
        members.forEach(member => {
            if (filterText && !member.name.toLowerCase().includes(filterText.toLowerCase()) && member.nfc_uid !== filterText) return;
            count++;
            let lastCheckIn = "Még nem járt órán";
            let lastBuy = "Nincs rögzítve";
            
            if (member.history && member.history.length > 0) {
                const checkins = member.history.filter(h => h.type === 'check-in');
                const buys = member.history.filter(h => h.type === 'buy');
                if (checkins.length > 0) {
                    const d = new Date(checkins[checkins.length - 1].date);
                    lastCheckIn = `${d.toLocaleDateString('hu-HU')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                }
                if (buys.length > 0) {
                    const d = new Date(buys[buys.length - 1].date);
                    lastBuy = `${d.toLocaleDateString('hu-HU')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                }
            }
            const card = document.createElement('div'); card.className = 'card';
            card.innerHTML = `
                <div>
                    <h3 style="font-size: 17px;">${member.name}</h3>
                    <p style="font-size: 13px; color: var(--text-muted); margin-top: 2px;">📱 ${member.phone || 'Nincs tel.'} | ${member.email || 'Nincs email'}</p>
                    <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">🕒 <b>Legutóbbi belépés:</b> ${lastCheckIn}</p>
                    <p style="font-size: 12px; color: var(--text-muted);">💰 <b>Utolsó feltöltés:</b> ${lastBuy}</p>
                    <p style="font-size: 14px; margin-top: 8px;">Bérlet: <b style="color: var(--primary); font-size: 16px;">${member.remaining_occasions} alkalom</b></p>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px;">
                    <button class="btn btn-secondary" style="padding: 8px; font-size: 12px;" onclick="manualCheckIn(${member.id})">✅ Manuális Belépés</button>
                    <button class="btn btn-secondary" style="padding: 8px; font-size: 12px;" onclick="manualTopUp(${member.id})">💳 Manuális Feltöltés</button>
                    <button class="btn btn-secondary" id="btn-replace-${member.id}" style="padding: 8px; font-size: 12px; grid-column: span 2; transition: all 0.3s;" onclick="startCardReplacement(${member.id}, '${member.name}')">🔄 Új kártya (Elhagyott helyett)</button>
                    <button class="btn btn-secondary" style="padding: 8px; font-size: 12px;" onclick="editMember(${member.id})">✏ Szerkesztés</button>
                    <button class="btn btn-secondary" style="padding: 8px; font-size: 12px; color: var(--danger); background-color: #fef2f2;" onclick="deleteMember(${member.id})">🗑 Törlés</button>
                </div>`;
            container.appendChild(card);
        });
        if (count === 0 && filterText) { showStatus('member-list-status', '❌ Nem található tag ezzel a keresési feltétellel.', 'error'); }
        else { const statusBox = document.getElementById('member-list-status'); if (statusBox && !window.activeCardReplacementMemberId) statusBox.style.display = 'none'; }
    };
}

function editMember(id) {
    const tx = db.transaction(["members"], "readwrite");
    const store = tx.objectStore("members");
    store.get(id).onsuccess = function(e) {
        const member = e.target.result; if (!member) return;
        const newName = prompt(`Módosítsd a diák nevét:\n(Jelenlegi: ${member.name})`, member.name);
        if (newName === null) return;
        if (newName.trim() === "") { alert("A név nem lehet üres!"); return; }
        const newEmail = prompt(`Módosítsd az e-mail címet:\n(Jelenlegi: ${member.email || 'Nincs megadva'})`, member.email || '');
        if (newEmail === null) return;
        const newPhone = prompt(`Módosítsd a telefonszámot:\n(Jelenlegi: ${member.phone || 'Nincs megadva'})`, member.phone || '');
        if (newPhone === null) return;
        
        member.name = newName.trim(); member.email = newEmail.trim(); member.phone = newPhone.trim();
        store.put(member).onsuccess = function() { alert(`✅ ${member.name} adatai frissítve!`); renderMembers(); };
    };
}

function manualCheckIn(id) {
    const tx = db.transaction(["members"], "readonly");
    tx.objectStore("members").get(id).onsuccess = function(e) {
        const member = e.target.result; if (!member) return;
        if (!confirm(`⚠️ BIZTONSÁGI ELLENŐRZÉS\n\nBiztosan manuálisan szeretnéd beléptetni őt:\n👉 ${member.name}?`)) return;
        if (member.remaining_occasions <= 0) { alert("Nem léptethető be: lejárt bérlet!"); return; }
        executeCheckIn(member, true); alert(`Sikeres manuális beléptetés: ${member.name}`);
    };
}

function manualTopUp(id) {
    const tx = db.transaction(["members"], "readwrite");
    const store = tx.objectStore("members");
    store.get(id).onsuccess = function(e) {
        const member = e.target.result; if (!member) return;
        if (member.remaining_occasions > 0) { alert("Csak teljesen lejárt bérletet lehet feltölteni!"); return; }
        const amount = parseInt(prompt("Hány alkalmat töltsek fel? (4 vagy 6)", "6"));
        if (amount !== 4 && amount !== 6) { alert("Érvénytelen összeg!"); return; }
        member.remaining_occasions = amount; member.history.push({ type: 'buy', date: new Date().toISOString(), amount: amount });
        store.put(member).onsuccess = function() { alert(`Sikeresen feltöltve ${amount} alkalommal!`); renderMembers(); };
    };
}

function startCardReplacement(id, name) {
    if (!('NDEFReader' in window)) { alert("⚠️ Az NFC nem támogatott!"); return; }
    window.activeCardReplacementMemberId = id;
    const targetBtn = document.getElementById(`btn-replace-${id}`);
    if (targetBtn) { targetBtn.style.backgroundColor = 'var(--warning)'; targetBtn.style.color = 'white'; targetBtn.innerHTML = '⏳ ÉRINTSD ODA AZ ÚJ KÁRTYÁT...'; }
    window.currentNfcController = new AbortController(); const ndef = new NDEFReader();
    ndef.scan({ signal: window.currentNfcController.signal }).then(() => {
        ndef.onreading = (event) => {
            const cardUid = event.serialNumber; if (!cardUid) return;
            if (window.currentNfcController) window.currentNfcController.abort(); 
            executeCardReplacement(id, cardUid);
        };
    }).catch(err => { window.activeCardReplacementMemberId = null; renderMembers(); alert('❌ Kártyacsere hiba: ' + err.message); });
}

function executeCardReplacement(id, newUid) {
    const tx = db.transaction(["members"], "readwrite");
    tx.objectStore("members").get(id).onsuccess = function(e) {
        const member = e.target.result; if (!member) return;
        member.nfc_uid = newUid;
        if (!member.history) member.history = [];
        member.history.push({ type: 'card-replacement', date: new Date().toISOString(), amount: 0 });
        tx.objectStore("members").put(member).onsuccess = function() {
            window.activeCardReplacementMemberId = null; renderMembers();
            alert(`🎉 SIKERES KÁRTYACSERE!\n\n${member.name} profiljához hozzárendelve az új kártya.\n(Új ID: ${newUid})`);
        };
    };
}

function deleteMember(id) {
    if (!confirm("Biztosan véglegesen törölni szeretnéd ezt a tagot?")) return;
    db.transaction(["members"], "readwrite").objectStore("members").delete(id).onsuccess = function() { renderMembers(); };
}
