/* ================== PWA & Init ================== */
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js'); });
}

window.addEventListener("load", () => {
    // Theme Initializer
    const savedTheme = localStorage.getItem("readmeTheme") || "midnight";
    changeTheme(savedTheme);
    document.getElementById("themeSelect").value = savedTheme;

    updatePomoUI();
    renderRecipes();
    renderNotesList();
    renderLibraryHome();
    
    // Setup PDF.js worker
    if(window.pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
    }
});

/* ================== THEMES ================== */
function changeTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
    localStorage.setItem("readmeTheme", themeName);
}

/* ================== NAV / SECTIONS ================== */
function showSection(id) {
    document.querySelectorAll(".content").forEach((section) => {
        section.classList.remove("active");
    });
    const section = document.getElementById(id);
    if(section) section.classList.add("active");

    if (id === "library") renderLibraryHome();
}

/* ================== POMODORO ================== */
let pomoSeconds = 25 * 60; let pomoInterval = null; let currentPomoMode = 25;
function togglePomodoro() { document.getElementById('pomodoroWidget').classList.toggle('hidden'); }
function updatePomoUI() {
    const min = Math.floor(pomoSeconds / 60); const sec = pomoSeconds % 60;
    document.getElementById('pomoTime').textContent = `${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}
function setPomoMode(m) {
    pausePomo(); currentPomoMode = m; pomoSeconds = m * 60;
    document.getElementById('pomoFocusBtn').classList.remove('active');
    document.getElementById('pomoBreakBtn').classList.remove('active');
    if(m === 25) document.getElementById('pomoFocusBtn').classList.add('active');
    else document.getElementById('pomoBreakBtn').classList.add('active');
    updatePomoUI();
}
function startPomo() {
    if (pomoInterval) return;
    pomoInterval = setInterval(() => {
        if (pomoSeconds > 0) {
            pomoSeconds--; updatePomoUI();
            if (pomoSeconds === 0) {
                clearInterval(pomoInterval); pomoInterval = null;
                alert(currentPomoMode === 25 ? "☕ Time for a break!" : "📖 Break over! Focus.");
            }
        }
    }, 1000);
}
function pausePomo() { if(pomoInterval) { clearInterval(pomoInterval); pomoInterval = null; } }
function resetPomo() { setPomoMode(currentPomoMode); }

/* ================== NOTES ================== */
function toggleNotes() { document.getElementById('notesPanel').classList.toggle('hidden'); }
function getNotes() { return JSON.parse(localStorage.getItem('readmeNotesList') || "[]"); }
function saveNotes(arr) { localStorage.setItem('readmeNotesList', JSON.stringify(arr)); }

function saveNote() {
    const text = document.getElementById('notesArea').value.trim();
    if(!text) return;
    const notes = getNotes();
    notes.unshift({ id: Date.now(), text, date: new Date().toLocaleDateString() });
    saveNotes(notes);
    document.getElementById('notesArea').value = "";
    renderNotesList();
}
function renderNotesList() {
    const list = document.getElementById('notesList');
    const notes = getNotes();
    if(notes.length === 0) {
        list.innerHTML = `<p style="opacity:0.6; text-align:center; margin-top:20px;">No notes yet.</p>`;
        return;
    }
    list.innerHTML = notes.map(n => `
        <div class="note-item">
            <div style="font-size:11px; opacity:0.6; margin-bottom:4px; display:flex; justify-content:space-between;">
               <span>${n.date}</span>
               <span style="cursor:pointer;" onclick="deleteNote(${n.id})">✕</span>
            </div>
            <div style="line-height:1.4;">${n.text.replace(/\n/g, '<br>')}</div>
        </div>
    `).join("");
}
function deleteNote(id) {
    if(!confirm("Delete note?")) return;
    saveNotes(getNotes().filter(n => n.id !== id));
    renderNotesList();
}

/* ================== SOUND MIXER ================== */
const mixers = {
    rain: { audio: new Audio("soundd/rain.mp3"), playing: false },
    piano: { audio: new Audio("soundd/piano.mp3"), playing: false },
    fire: { audio: new Audio("soundd/fire.mp3"), playing: false },
    cafe: { audio: new Audio("soundd/coffe.mp3"), playing: false }
};

// Setup audio objects
Object.values(mixers).forEach(m => { m.audio.loop = true; m.audio.volume = 0.5; });

function toggleMixerSound(type) {
    const m = mixers[type];
    const btn = document.getElementById("btn-sound-" + type);
    if(m.playing) {
        m.audio.pause();
        m.playing = false;
        btn.textContent = "Play";
        btn.classList.remove("primary");
    } else {
        m.audio.play().catch(e => console.log(e));
        m.playing = true;
        btn.textContent = "Pause";
        btn.classList.add("primary");
    }
}

function setMixerVolume(type, val) {
    if(mixers[type]) mixers[type].audio.volume = val;
}

function stopAllMixer() {
    Object.keys(mixers).forEach(k => {
        if(mixers[k].playing) toggleMixerSound(k);
    });
}

/* ================== OFFLINE DB ================== */
const DB_NAME = "ReadMeDB";
function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = e => {
            const db = e.target.result;
            if(!db.objectStoreNames.contains("books")) {
                db.createObjectStore("books", { keyPath: "id", autoIncrement:true });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}
async function saveBookToDB(name, arrayBuffer) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction("books", "readwrite");
        const store = tx.objectStore("books");
        store.put({ name, data: arrayBuffer, date: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject();
    });
}
async function getBooksFromDB() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction("books", "readonly");
        const store = tx.objectStore("books");
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject();
    });
}
async function clearDB() {
    const db = await openDB();
    return new Promise((resolve) => {
        const req = db.transaction("books", "readwrite").objectStore("books").clear();
        req.onsuccess = () => resolve();
    });
}

/* ================== LIBRARY & PDF.js ================== */
const staticLibrary = {
    classic: [{ title: "Pride and Prejudice", file: "books/classic/pride.pdf" }],
    philosophy: [{ title: "هذا هو الإنسان – نيتشه", file: "books/philosophy/ts_is_man.pdf" }],
    fantasy: [{ title: "The Hobbit", file: "books/fantasy/hobbit.pdf" }],
    modern: [{ title: "1984", file: "books/modern/1984.pdf" }],
    nonfiction: [{ title: "Atomic Habits", file: "books/nonfiction/atomic.pdf" }],
};

async function renderLibraryHome() {
    const box = document.getElementById("libraryContent");
    if (!box) return;

    let html = `<h3>Built-in Collections</h3><div class="library-grid">`;
    Object.keys(staticLibrary).forEach(cat => {
        html += `<div class="card" onclick="openCategory('${cat}')"><span class="icon">📁</span> ${cat.toUpperCase()} (${staticLibrary[cat].length})</div>`;
    });
    html += `</div>`;
    box.innerHTML = html;

    // Render Offline DB Books
    const offlineList = document.getElementById("offlineBooksList");
    if(!offlineList) return;
    try {
        const dbooks = await getBooksFromDB();
        if(dbooks.length === 0) {
            offlineList.innerHTML = `<p style="opacity:0.6; padding:10px;">Your shelf is empty. Upload a PDF to save it here.</p>`;
        } else {
            offlineList.innerHTML = dbooks.map(b => `
                <div class="card" onclick="openOfflineBook(${b.id})">
                    <span class="icon">📕</span>
                    <div style="flex-grow:1; overflow:hidden;">
                        <strong style="white-space:nowrap; text-overflow:ellipsis; display:block; overflow:hidden;">${b.name}</strong>
                    </div>
                </div>
            `).join("");
        }
    } catch(e) {
        offlineList.innerHTML = `<p>Error loading offline books.</p>`;
    }
}

function openCategory(category) {
    const box = document.getElementById("libraryContent");
    let html = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
        <h3>${category.toUpperCase()}</h3>
        <button class="pill-btn" onclick="renderLibraryHome()">Back to Collections</button>
    </div>
    <div class="library-grid">`;
    
    (staticLibrary[category] || []).forEach(b => {
        html += `<div class="card" onclick="openStaticBook('${b.file}')"><span class="icon">📖</span> ${b.title}</div>`;
    });
    html += `</div>`;
    box.innerHTML = html;
}

async function clearOfflineBooks() {
    if(confirm("Clear all your saved offline PDFs?")) {
        await clearDB();
        renderLibraryHome();
    }
}

// Global PDF State
let pdfDoc = null, pageNum = 1, pageRendering = false, pageNumPending = null;
let currentPdfData = null; // To save offline
let currentPdfName = "My Book";

const canvas = document.getElementById('pdfCanvas');

async function handleFileUpload(event) {
    const file = event.target.files[0];
    if (file && file.type === "application/pdf") {
        document.getElementById('pdfLoading').style.display = 'block';
        showSection('readerSection');
        
        const arrayBuffer = await file.arrayBuffer();
        currentPdfData = arrayBuffer;
        currentPdfName = file.name;
        
        loadPDFData(arrayBuffer);
    }
}

async function openOfflineBook(id) {
    const dbooks = await getBooksFromDB();
    const b = dbooks.find(x => x.id === id);
    if(b) {
        document.getElementById('pdfLoading').style.display = 'block';
        showSection('readerSection');
        currentPdfData = b.data;
        currentPdfName = b.name;
        loadPDFData(b.data);
    }
}

function openStaticBook(url) {
    document.getElementById('pdfLoading').style.display = 'block';
    showSection('readerSection');
    currentPdfData = null; // Can't save static to DB this way easily
    
    if(!window.pdfjsLib) return;
    pdfjsLib.getDocument(url).promise.then(doc => {
        pdfDoc = doc;
        pageNum = 1;
        document.getElementById('pdfLoading').style.display = 'none';
        renderPage(pageNum);
    }).catch(e => {
        document.getElementById('pdfLoading').textContent = "Failed to load static PDF.";
        console.error(e);
    });
}

function loadPDFData(data) {
    if(!window.pdfjsLib) {
        alert("PDF Reader library not loaded."); return;
    }
    const loadingTask = pdfjsLib.getDocument({data: data});
    loadingTask.promise.then(doc => {
        pdfDoc = doc;
        pageNum = 1;
        document.getElementById('pdfLoading').style.display = 'none';
        renderPage(pageNum);
    }).catch(e => {
        console.error(e);
        document.getElementById('pdfLoading').textContent = "Error loading PDF.";
    });
}

function renderPage(num) {
    pageRendering = true;
    if(!pdfDoc) return;
    
    pdfDoc.getPage(num).then(page => {
        let viewport = page.getViewport({scale: 1.5}); // Scale for better quality
        
        // Adjust scale to fit container width roughly
        const container = document.getElementById('readerContainer');
        const scaleReq = (container.clientWidth - 40) / viewport.width;
        if(scaleReq > 0 && scaleReq < 1.5) {
             viewport = page.getViewport({scale: scaleReq});
        }

        const ctx = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const renderContext = { canvasContext: ctx, viewport: viewport };
        page.render(renderContext).promise.then(() => {
            pageRendering = false;
            if (pageNumPending !== null) {
                renderPage(pageNumPending);
                pageNumPending = null;
            }
        });
    });

    document.getElementById('pdfPageNum').textContent = `${num} / ${pdfDoc.numPages}`;
}

function queueRenderPage(num) {
    if (pageRendering) pageNumPending = num;
    else renderPage(num);
}
function prevPDFPage() {
    if (pageNum <= 1) return;
    pageNum--; queueRenderPage(pageNum);
}
function nextPDFPage() {
    if (!pdfDoc || pageNum >= pdfDoc.numPages) return;
    pageNum++; queueRenderPage(pageNum);
}

function endReadingSession() {
    pdfDoc = null;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    showSection('library');
}

async function saveCurrentBookOffline() {
    if(currentPdfData) {
        await saveBookToDB(currentPdfName, currentPdfData);
        alert(`Saved "${currentPdfName}" to your offline library!`);
    } else {
        alert("This is a built-in book or reading session expired.");
    }
}


/* ================== DRINKS & CUSTOM RECIPES ================== */
const builtinRecipes = [
    { id:"v60", type:"coffee", temp:"hot", title:"V60 Pour Over", time:"6–8 min", level:"Easy", ingredients:["15–18g coffee (medium grind)","250–300ml hot water","V60 + filter"], steps:["Rinse filter.","Add coffee.","Bloom 30–45s (60ml).","Pour slowly in circles until total water.","Enjoy."] },
    { id:"frenchpress", type:"coffee", temp:"hot", title:"French Press", time:"8 min", level:"Easy", ingredients:["30g coffee (coarse)","500ml hot water","French press"], steps:["Add coffee.","Pour water, stir gently.","Steep 4 min.","Press slowly.","Serve."] },
    { id:"icedlatte", type:"coffee", temp:"iced", title:"Iced Latte", time:"5 min", level:"Easy", ingredients:["1 espresso shot","Ice","200ml cold milk"], steps:["Fill glass with ice.","Add espresso.","Pour cold milk.","Stir."] },
    { id:"greentea", type:"tea", temp:"hot", title:"Green Tea", time:"3 min", level:"Easy", ingredients:["Green tea","200ml water (75–85°C)","Honey"], steps:["Heat water (not boiling).","Steep 2–3 min.","Remove bag/leaves."] },
];

function getAllRecipes() {
    const custom = JSON.parse(localStorage.getItem('readmeCustomRecipes') || "[]");
    return [...builtinRecipes, ...custom];
}

let favOnly = false; let currentRecipeId = null;

function renderRecipes() {
    const grid = document.getElementById("recipesGrid");
    if (!grid) return;

    const q = (document.getElementById("recipeSearch")?.value || "").toLowerCase();
    const type = document.getElementById("recipeType")?.value || "all";
    const favs = JSON.parse(localStorage.getItem("recipeFavs") || "[]");
    const all = getAllRecipes();

    const filtered = all.filter(r => {
        const matchesText = r.title.toLowerCase().includes(q);
        const matchesType = (type === "all" || r.type === type);
        const matchesFav = (!favOnly || favs.includes(r.id));
        return matchesText && matchesType && matchesFav;
    });

    if (filtered.length === 0) {
        grid.innerHTML = `<p style="opacity:.7">No recipes found.</p>`; return;
    }

    grid.innerHTML = filtered.map(r => {
        const isFav = favs.includes(r.id);
        const badge = r.isCustom ? "⚙️ Custom" : (r.temp === "iced" ? "🧊 Iced" : "🔥 Hot");
        return `
            <div class="recipe-card" onclick="openRecipe('${r.id}')">
                <div class="top">
                    <strong>${r.title}</strong>
                    <span class="badge">${isFav ? "★ Fav" : badge}</span>
                </div>
                <div class="small">${r.time} • ${r.type.toUpperCase()}</div>
            </div>`;
    }).join("");
}

function openRecipe(id) {
    const all = getAllRecipes();
    const r = all.find(x => x.id === id);
    if (!r) return;
    currentRecipeId = id;
    document.getElementById("modalTitle").textContent = r.title;
    document.getElementById("modalMeta").textContent = `${r.type.toUpperCase()} • ${r.time} • ${r.level || ''}`;
    document.getElementById("modalIngredients").innerHTML = r.ingredients.map(i => `<li>${i}</li>`).join("");
    document.getElementById("modalSteps").innerHTML = r.steps.map(s => `<li>${s}</li>`).join("");
    document.getElementById("recipeModal").classList.remove("hidden");
}

function closeRecipeModal(e) {
    if (e && e.target && !e.target.classList.contains("modal")) return;
    document.getElementById("recipeModal").classList.add("hidden");
}

function toggleFavOnly() { favOnly = !favOnly; renderRecipes(); }
function toggleFavorite(){
    if (!currentRecipeId) return;
    let favs = JSON.parse(localStorage.getItem("recipeFavs") || "[]");
    const idx = favs.indexOf(currentRecipeId);
    if (idx === -1) favs.push(currentRecipeId); else favs.splice(idx, 1);
    localStorage.setItem("recipeFavs", JSON.stringify(favs));
    renderRecipes();
}
function openRandomRecipe() {
    const all = getAllRecipes();
    const favs = JSON.parse(localStorage.getItem("recipeFavs") || "[]");
    const filtered = all.filter(r => (!favOnly || favs.includes(r.id)));
    if (filtered.length > 0) openRecipe(filtered[Math.floor(Math.random() * filtered.length)].id);
}

function openCustomRecipeModal() { document.getElementById('customRecipeModal').classList.remove('hidden'); }
function closeCustomRecipeModal() { document.getElementById('customRecipeModal').classList.add('hidden'); }

function saveCustomRecipe() {
    const title = document.getElementById('crTitle').value;
    const type = document.getElementById('crType').value;
    const temp = document.getElementById('crTemp').value;
    const time = document.getElementById('crTime').value || "5 min";
    const ingredients = document.getElementById('crIngredients').value.split('\n').filter(x=>x.trim()!=='');
    const steps = document.getElementById('crSteps').value.split('\n').filter(x=>x.trim()!=='');
    
    if(!title) { alert("Recipe needs a name"); return; }
    
    const recipe = {
        id: "custom_" + Date.now(), isCustom: true, title, type, temp, time, ingredients, steps
    };
    
    const custom = JSON.parse(localStorage.getItem('readmeCustomRecipes') || "[]");
    custom.push(recipe);
    localStorage.setItem('readmeCustomRecipes', JSON.stringify(custom));
    
    closeCustomRecipeModal();
    renderRecipes();
}

/* INTERACTIVE BREW */
let brewStepsArr = []; let brewCurrentStep = 0;
let brewTimerSeconds = 0; let brewInterval = null;

function startInteractiveBrew() {
    const all = getAllRecipes();
    const r = all.find(x => x.id === currentRecipeId);
    if(!r) return;
    
    brewStepsArr = r.steps;
    if(brewStepsArr.length === 0) { alert("No steps to brew."); return; }
    
    closeRecipeModal();
    brewCurrentStep = 0;
    document.getElementById('interactiveBrewModal').classList.remove('hidden');
    renderBrewStep();
}

function renderBrewStep() {
    if(brewInterval) clearInterval(brewInterval);
    document.getElementById('brewStepTitle').textContent = `Step ${brewCurrentStep + 1} of ${brewStepsArr.length}`;
    
    const rawStep = brewStepsArr[brewCurrentStep];
    document.getElementById('brewStepDesc').textContent = rawStep;
    
    // Simple logic: if text contains "XXs" or "XXm" or "XX sec", extract it to set timer.
    const sMatch = rawStep.match(/(\d+)\s*(s|sec|second)/i);
    const mMatch = rawStep.match(/(\d+)\s*(m|min|minute)/i);
    
    brewTimerSeconds = 0;
    if(sMatch) brewTimerSeconds += parseInt(sMatch[1]);
    if(mMatch) brewTimerSeconds += parseInt(mMatch[1]) * 60;
    
    if(brewTimerSeconds > 0) {
        document.getElementById('brewTimer').style.display = 'block';
        updateBrewTimerUI();
        brewInterval = setInterval(() => {
            if(brewTimerSeconds > 0) { brewTimerSeconds--; updateBrewTimerUI(); }
            else { clearInterval(brewInterval); alert("Step complete!"); }
        }, 1000);
    } else {
        document.getElementById('brewTimer').style.display = 'none';
        document.getElementById('brewTimer').textContent = "00:00";
    }
    
    document.getElementById('brewNextBtn').textContent = (brewCurrentStep === brewStepsArr.length - 1) ? "Finish" : "Next Step";
}

function updateBrewTimerUI() {
    const min = Math.floor(brewTimerSeconds / 60); const sec = brewTimerSeconds % 60;
    document.getElementById('brewTimer').textContent = `${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}

function nextBrewStep() {
    if(brewCurrentStep < brewStepsArr.length - 1) { brewCurrentStep++; renderBrewStep(); }
    else closeInteractiveBrew();
}
function prevBrewStep() {
    if(brewCurrentStep > 0) { brewCurrentStep--; renderBrewStep(); }
}
function closeInteractiveBrew() {
    if(brewInterval) clearInterval(brewInterval);
    document.getElementById('interactiveBrewModal').classList.add('hidden');
}
