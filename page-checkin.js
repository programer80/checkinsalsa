// --- ✅ 4. ESETI BELÉPTETÉSI LOGIKA (GOMBNYOMÁSRA INDULÓ - RETESSZEL) ---
let lastScannedUid = null;
let lastScanTime = 0;

const checkinStatusBox = document.getElementById('checkin-status');
if (checkinStatusBox) {
    checkinStatusBox.style.cursor = 'pointer';
    checkinStatusBox.style.padding = '16px';
    checkinStatusBox.style.textAlign = 'center';
    checkinStatusBox.addEventListener('click', () => startEsetiCheckIn());
}

async function startEsetiCheckIn() {
    if (!('NDEFReader' in window)) { alert("⚠️ Az NFC nem támogatott ezen a készüléken!"); return; }
    try {
        showStatus('checkin-status', '⏳ Érintsd meg a diák kártyáját a beléptetéshez...', 'info');
        window.currentNfcController = new AbortController();
        const ndef = new NDEFReader();
        await ndef.scan({ signal: window.currentNfcController.signal });
        
        ndef.onreading = (event) => {
            const cardUid = event.serialNumber;
            if (!cardUid) return;
            if (window.currentNfcController) window.currentNfcController.abort();
            
            const tx = db.transaction(["members"], "readonly");
            const index = tx.objectStore("members").index("nfc_uid");
            
            index.get(cardUid).onsuccess = function(e) {
                const member = e.target.result;
                const container = document.getElementById('checkin-result-container');
                if (!container) return;
                
                if (!member) {
                    container.innerHTML = `<div class="card" style="border: 2px solid var(--danger);">
                        <h3 style="color: var(--danger);">❌ Ismeretlen kártya!</h3>
                        <p>Ez a kártya (ID: ${cardUid}) nincs regisztrálva.</p>
                    </div>`;
                    resetCheckinButton();
                    return;
                }
                
                const now = Date.now();
                if (cardUid === lastScannedUid && (now - lastScanTime) < 300000) {
                    if (member.remaining_occasions <= 0) { alert("Nincs több alkalom ezen a bérleten a kísérőnek!"); return; }
                    lastScanTime = now; 
                    container.innerHTML = `<div class="card" style="border: 2px solid var(--warning); background-color: #fffbeb;">
                        <h3 style="color: var(--warning);">👥 Páros / Családi beléptetés</h3>
                        <p>Újabb személyt (kísérőt) szeretnél beléptetni <b>${member.name}</b> bérletével?</p>
                        <p>Maradék alkalmak: <b>${member.remaining_occasions}</b></p>
                        <button class="btn" style="background-color: var(--warning);" onclick="executeCsaladiCheckIn(${member.id})">Újabb személy ➕ beléptetése</button>
                    </div>`;
                    resetCheckinButton();
                    return;
                }
                
                lastScannedUid = cardUid;
                lastScanTime = now;
                
                if (member.remaining_occasions <= 0) {
                    container.innerHTML = `<div class="card" style="border: 2px solid var(--danger);">
                        <h3 style="color: var(--danger);">❌ Lejárt bérlet!</h3>
                        <p>Név: <b>${member.name}</b></p>
                        <p>Alkalmak: 0</p>
                        <button class="btn" onclick="goToPage(2)">Ugrás a 💳 feltöltéshez</button>
                    </div>`;
                    resetCheckinButton();
                    return;
                }
                
                executeCheckIn(member, false);
                resetCheckinButton();
            };
        };
    } catch (err) {
        showStatus('checkin-status', '❌ NFC hiba: ' + err.message, 'error');
        setTimeout(resetCheckinButton, 3000);
    }
}

function resetCheckinButton() {
    if (checkinStatusBox) {
        checkinStatusBox.className = 'status-box info';
        checkinStatusBox.innerHTML = '<b>Kattints ide a kártyaolvasás 👉 indításához</b> 👈';
    }
}

function executeCsaladiCheckIn(memberId) {
    const tx = db.transaction(["members"], "readonly");
    tx.objectStore("members").get(memberId).onsuccess = function(e) {
        const member = e.target.result;
        if (member) { lastScanTime = Date.now(); executeCheckIn(member, false); }
    };
}

function executeCheckIn(member, isManual) {
    const tx = db.transaction(["members", "logs"], "readwrite");
    const mStore = tx.objectStore("members");
    const lStore = tx.objectStore("logs");
    member.remaining_occasions--;
    const logTime = new Date().toISOString();
    member.history.push({ type: 'check-in', date: logTime, amount: -1 });
    mStore.put(member);
    
    lStore.add({ member_id: member.id, timestamp: logTime }).onsuccess = function(e) {
        const logId = e.target.result;
        renderMembers();
        
        currentClassStudents.push({
            id: member.id,
            name: member.name,
            timestamp: logTime
        });
        
        localStorage.setItem('salsa_current_class_backup', JSON.stringify(currentClassStudents));
        if (typeof renderCurrentClassList === "function") renderCurrentClassList();
        
        if (!isManual) {
            const container = document.getElementById('checkin-result-container');
            if (container) {
                container.innerHTML = `<div class="card" style="border: 2px solid var(--success); background-color: #f0fdf4;">
                    <h3 style="color: var(--success);">🎉 Sikeres belépés!</h3>
                    <p style="font-size: 18px;">Név: <b>${member.name}</b></p>
                    <p style="font-size: 16px;">Maradék alkalmak: <b style="color: var(--primary); font-size: 20px;">${member.remaining_occasions}</b></p>
                    <button class="btn btn-secondary" style="margin-top: 8px; border: 1px solid #bbf7d0;" onclick="undoCheckIn(${member.id}, ${logId})">↩ Téves csekkolás / Visszavonás</button>
                </div>`;
            }
        }
    };
}

function undoCheckIn(memberId, logId) {
    if (!confirm("⚠️ BIZTONSÁGI ELLENŐRZÉS\n\nBiztosan vissza szeretnéd vonni ezt a beléptetést, és visszatérítesz 1 alkalmat a diáknak?")) {
        return;
    }

    const tx = db.transaction(["members", "logs"], "readwrite");
    const store = tx.objectStore("members");
    store.get(memberId).onsuccess = function(e) {
        const member = e.target.result;
        if (!member) return;
        member.remaining_occasions++;
        member.history.push({ type: 'refund', date: new Date().toISOString(), amount: 1 });
        tx.objectStore("members").put(member);
        tx.objectStore("logs").delete(logId);
        tx.oncomplete = function() {
            lastScannedUid = null; lastScanTime = 0; renderMembers();
            
            let lastIndex = -1;
            for (let i = currentClassStudents.length - 1; i >= 0; i--) {
                if (currentClassStudents[i].id === memberId) {
                    lastIndex = i;
                    break;
                }
            }
            
            if (lastIndex !== -1) {
                currentClassStudents.splice(lastIndex, 1);
            }
            
            localStorage.setItem('salsa_current_class_backup', JSON.stringify(currentClassStudents));
            if (typeof renderCurrentClassList === "function") renderCurrentClassList();
            
            const container = document.getElementById('checkin-result-container');
            if (currentPage === 1 && container) {
                container.innerHTML = `<div class="card"><p style="color: var(--success); font-weight: 600;">🎯 Belépés törölve, 1 alkalom visszatérítve!</p></div>`;
            }
        };
    };
}

// --- 📋 10. AKTUÁLIS ÓRA JELENLÉTI LISTA JELENÍTÉSE ---
function renderCurrentClassList() {
    const container = document.getElementById('current-class-list');
    if (!container) return;
    if (currentClassStudents.length === 0) {
        container.innerHTML = `<p style="color: var(--text-muted); text-align: center; padding: 10px; font-size: 13px;">Még nincs beléptetett diák ezen az órán.</p>`;
        return;
    }
    let html = '';
    currentClassStudents.forEach((student, index) => {
        const time = new Date(student.timestamp);
        const timeStr = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
        html += `<div class="history-item buy" style="border-left-color: var(--primary); color: var(--text-main); margin-bottom: 2px;"><span><b>${index + 1}. ${student.name}</b></span><span style="color: var(--text-muted); font-size: 11px;">🕒 ${timeStr}</span></div>`;
    });
    container.innerHTML = html;
}
