// --- 📋 10. ÓRA LEZÁRÁSA ÉS MENTÉSE ---
document.addEventListener("DOMContentLoaded", () => {
    const btnCloseSession = document.getElementById('btn-close-session');
    if (btnCloseSession) {
        btnCloseSession.replaceWith(btnCloseSession.cloneNode(true));
        const finalBtn = document.getElementById('btn-close-session');
        
        finalBtn.addEventListener('click', () => {
            if (currentClassStudents.length === 0) { 
                alert("⚠️ Nem tudsz üres órát lezárni! Legalább egy diáknak be kell jelentkeznie."); 
                return; 
            }
            if (!confirm(`🔒 BIZTONSÁGI ELLENŐRZÉS\n\nBiztosan lezárod az órát?\nRésztvevők száma: ${currentClassStudents.length} fő.\n\nEz a művelet véglegesen menti a jelenléti ívet az adatbázisba!`)) return;
            
            const tx = db.transaction(["sessions"], "readwrite");
            const store = tx.objectStore("sessions");
            const newSession = { 
                date: new Date().toISOString(), 
                total_students: currentClassStudents.length, 
                students: currentClassStudents 
            };
            
            const request = store.add(newSession);
            request.onsuccess = function() {
                alert(`🎯 Óra sikeresen lezárva és elmentve!\nÖsszesen: ${currentClassStudents.length} diák rögzítve.`);
                currentClassStudents = [];
                localStorage.removeItem('salsa_current_class_backup');
                renderCurrentClassList();
                const resultContainer = document.getElementById('checkin-result-container');
                if (resultContainer) resultContainer.innerHTML = '';
            };
            request.onerror = function(e) { 
                alert("❌ Hiba történt az óra mentése közben: " + e.target.error.message); 
            };
        });
    }
});

// --- 📅 11. MENTETT ÓRÁK VISSZANÉZÉSE ÉS DÁTUMSZŰRÉSE ---
const sessionDateFilter = document.getElementById('session-date-filter');
if (sessionDateFilter) {
    sessionDateFilter.addEventListener('change', () => { renderSavedSessions(sessionDateFilter.value); });
}

const btnClearSessionFilter = document.getElementById('btn-clear-session-filter');
if (btnClearSessionFilter) {
    btnClearSessionFilter.addEventListener('click', () => { if (sessionDateFilter) sessionDateFilter.value = ''; renderSavedSessions(''); });
}

function renderSavedSessions(filterDateStr = '') {
    if (!db) return;
    const tx = db.transaction(["sessions"], "readonly");
    const container = document.getElementById('sessions-container'); if (!container) return;
    container.innerHTML = '';
    const statusBox = document.getElementById('session-list-status'); if (statusBox) statusBox.style.display = 'none';
    
    tx.objectStore("sessions").getAll().onsuccess = function(e) {
        const sessions = e.target.result; const reversedSessions = [...sessions].reverse(); let count = 0;
        reversedSessions.forEach(session => {
            const sessionDate = new Date(session.date); 
            const evHonapNap = sessionDate.toISOString().split('T')[0];
            if (filterDateStr && evHonapNap !== filterDateStr) return;
            count++;
            const szepDatum = `${sessionDate.toLocaleDateString('hu-HU')} ${String(sessionDate.getHours()).padStart(2, '0')}:${String(sessionDate.getMinutes()).padStart(2, '0')}`;
            let studentsHTML = '<div class="history-scrollbox" style="max-height: 120px; margin-top: 8px; display: flex; flex-direction: column; gap: 4px;">';
            
            if (session.students && session.students.length > 0) {
                session.students.forEach((st, idx) => {
                    const stTime = new Date(st.timestamp); const stTimeStr = `${String(stTime.getHours()).padStart(2, '0')}:${String(stTime.getMinutes()).padStart(2, '0')}`;
                    studentsHTML += `<div class="history-item check-in" style="margin-bottom: 2px;"><span>${idx + 1}. ${st.name}</span><span style="color: var(--text-muted); font-size: 11px;">🕒 ${stTimeStr}</span></div>`;
                });
            } else { studentsHTML += '<p style="color:var(--text-muted); padding:4px; font-size:11px; text-align:center;">Nincsenek rögzített diákok.</p>'; }
            studentsHTML += '</div>';
            
            const card = document.createElement('div'); card.className = 'card'; card.style.borderLeft = '4px solid var(--success)';
            card.innerHTML = `
                <div>
                    <h3 style="font-size: 16px; color: var(--text-main);">💃 Salsa Óra lezárva</h3>
                    <p style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">📅 Időpont: <b>${szepDatum}</b></p>
                    <p style="font-size: 14px; margin-top: 6px;">Résztvevők: <b style="color: var(--success);">${session.total_students} fő</b></p>
                    ${studentsHTML}
                </div>
                <div style="margin-top: 8px; display: flex; justify-content: flex-end;">
                    <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px; color: var(--danger); background-color: #fef2f2; width: auto;" onclick="deleteSession(${session.id})">🗑 Napló törlése</button>
                </div>`;
            container.appendChild(card);
        });
        if (count === 0) {
            if (statusBox) { statusBox.className = 'status-box error'; statusBox.style.display = 'block'; statusBox.innerText = filterDateStr ? '❌ Ezen a napon nem találtam lezárt órát.' : '📭 Még nincs egyetlen mentett óra sem az adatbázisban.'; }
        }
    };
}

function deleteSession(id) {
    if (!confirm("⚠️ BIZTONSÁGI ELLENŐRZÉS\n\nBiztosan véglegesen törölni szeretnéd ezt a jelenléti ívet a múltbeli naplóból?")) return;
    const tx = db.transaction(["sessions"], "readwrite");
    tx.objectStore("sessions").delete(id).onsuccess = function() {
        const dateInput = document.getElementById('session-date-filter');
        renderSavedSessions(dateInput ? dateInput.value : '');
    };
}

// --- ⚠️ 9. FEJLESZTŐI VÉSZKONZOL LOGIKA ---
const debugConsole = document.getElementById('debug-console');
window.addEventListener('error', function(e) { 
    if (debugConsole) { 
        debugConsole.style.display = 'block'; 
        debugConsole.innerHTML += `<div>❌ ${e.message}</div>`; 
        debugConsole.scrollTop = debugConsole.scrollHeight; 
    }
});
