// --- 🗄️ 2. INDEXEDDB ADATBÁZIS ALAPOK ÉS GLOBÁLIS VÁLTOZÓK ---
let db = null;
let currentPage = 0;
const totalPages = 7;

// Vészhelyzeti Auto-save betöltése indításkor
let currentClassStudents = [];
try {
    const savedProgress = localStorage.getItem('salsa_current_class_backup');
    if (savedProgress) {
        currentClassStudents = JSON.parse(savedProgress);
        console.log("🚀 Vészhelyzeti mentés sikeresen visszaállítva! Diákok száma:", currentClassStudents.length);
    }
} catch (e) {
    console.error("Nem sikerült a vészhelyzeti mentés beolvasása:", e);
}

window.currentNfcController = null;

function initDB() {
    const request = indexedDB.open("DanceSchoolDB", 2);
    request.onupgradeneeded = function(e) {
        const database = e.target.result;
        if (!database.objectStoreNames.contains("members")) {
            const mStore = database.createObjectStore("members", { keyPath: "id", autoIncrement: true });
            mStore.createIndex("nfc_uid", "nfc_uid", { unique: true });
            mStore.createIndex("name", "name", { unique: false });
        }
        if (!database.objectStoreNames.contains("logs")) {
            const lStore = database.createObjectStore("logs", { keyPath: "id", autoIncrement: true });
            lStore.createIndex("member_id", "member_id", { unique: false });
        }
        if (!database.objectStoreNames.contains("sessions")) {
            database.createObjectStore("sessions", { keyPath: "id", autoIncrement: true });
            console.log("Garantált frissítés: Sessions tároló sikeresen létrehozva!");
        }
    };
    
    request.onsuccess = function(e) {
        db = e.target.result;
        console.log("Database initialized (v2).");
        if (typeof renderMembers === "function") renderMembers();
        if (typeof renderCurrentClassList === "function") renderCurrentClassList();
    };
    request.onerror = function(e) {
        console.error("Database error:", e.target.error);
    };
}

initDB();

function showStatus(elementId, text, type) {
    const box = document.getElementById(elementId);
    if (box) {
        box.className = `status-box ${type}`;
        box.innerText = text;
    }
}
