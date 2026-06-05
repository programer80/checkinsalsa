// --- 📊 NAVIGÁCIÓ ÉS BOMBABIZTOS SWIPE LOGIKA (VÉGLEGES JAVÍTÁS) ---

// Fontos: Itt helyben újra lekérjük a HTML elemeket, mert külön fájlban vagyunk!
const sliderElem = document.getElementById('slider');
const viewportElem = document.getElementById('viewport');
const navButtonsList = document.querySelectorAll('.nav-btn');

function goToPage(pageIndex) {
    if (pageIndex < 0 || pageIndex >= totalPages) return;
    currentPage = pageIndex;
    
    // BIZTONSÁGI RETESZ oldalváltáskor 🔒
    if (window.currentNfcController) {
        window.currentNfcController.abort();
        window.currentNfcController = null;
        console.log("NFC olvasó lekapcsolva oldalváltás miatt.");
    }
    
    if (typeof resetCheckinButton === "function") resetCheckinButton();
    
    const infoStatusBox = document.getElementById('info-status');
    if (infoStatusBox) {
        infoStatusBox.className = 'status-box info';
        infoStatusBox.innerHTML = '<b>Kattints ide a talált kártya 👉 beolvasásához</b> 👈';
    }
    
    const memberListStatus = document.getElementById('member-list-status');
    if (memberListStatus) memberListStatus.style.display = 'none';
    
    // Keresőmezők és javaslatok takarítása az ellenőrző oldalon, ha elnavigálunk
    const infoNameSearch = document.getElementById('info-name-search');
    const infoSuggestions = document.getElementById('info-search-suggestions');
    if (infoNameSearch) infoNameSearch.value = '';
    if (infoSuggestions) infoSuggestions.innerHTML = '';
    
    // Ha az Órák (6-os indexű) oldalra lépünk, frissítjük a listát szűrés nélkül
    if (currentPage === 6 && typeof renderSavedSessions === "function") {
        const dateInput = document.getElementById('session-date-filter');
        if (dateInput) dateInput.value = '';
        renderSavedSessions('');
    }
    
    // CSÚSZKA ANIMÁCIÓ 🔄
    if (sliderElem) sliderElem.style.transform = `translateX(-${currentPage * 100}vw)`;
    
    if (navButtonsList) {
        navButtonsList.forEach(btn => btn.classList.remove('active'));
        const activeBtn = document.querySelector(`.nav-btn[data-page="${currentPage}"]`);
        if (activeBtn) {
            activeBtn.classList.add('active');
            activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
    }
}

// Eseménykezelők rákötése a felső menügombokra
if (navButtonsList) {
    navButtonsList.forEach(btn => {
        btn.addEventListener('click', () => {
            goToPage(parseInt(btn.getAttribute('data-page')));
        });
    });
}

// INTENZÍV VÍZSZINTES SWIPE ÉSZLELÉS TOUCHMOVE-VAL 📱
let touchStartX = 0;
let touchStartY = 0;
let isSwipeActive = false;

if (viewportElem) {
    viewportElem.addEventListener('touchstart', e => {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        isSwipeActive = true;
    }, { passive: true });

    viewportElem.addEventListener('touchmove', e => {
        if (!isSwipeActive) return;
        
        let currentX = e.touches[0].clientX;
        let currentY = e.touches[0].clientY;
        
        let diffX = touchStartX - currentX;
        let diffY = touchStartY - currentY;
        
        // JAVÍTVA: Tiszta Math.abs parancsok
        if (Math.abs(diffX) > Math.abs(diffY)) {
            if (e.cancelable) e.preventDefault(); 
        }
    }, { passive: false });

    viewportElem.addEventListener('touchend', e => {
        if (!isSwipeActive) return;
        isSwipeActive = false;
        
        let touchEndX = e.changedTouches[0].clientX;
        let touchEndY = e.changedTouches[0].clientY;
        
        let deltaX = touchEndX - touchStartX;
        let deltaY = touchEndY - touchStartY;
        const thresholdX = 50;
        
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > thresholdX) {
            if (deltaX < 0) {
                goToPage(currentPage + 1);
            } else {
                goToPage(currentPage - 1);
            }
        }
    }, { passive: true });
}
