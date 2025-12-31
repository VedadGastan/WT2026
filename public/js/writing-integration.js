const urlParams = new URLSearchParams(window.location.search);
const SCENARIO_ID = urlParams.get('id') || 1; 
const USER_ID = Math.floor(Math.random() * 1000) + 1; 

let currentLockedLine = null;
let lastTimestamp = 0;
let pollInterval = null;

window.addEventListener('DOMContentLoaded', function() {
    initializeEditor();
});

function initializeEditor() {
    PoziviAjax.getScenario(SCENARIO_ID, function(status, data) {
        if (status === 200) {
            loadScenarioContent(data);
            startDeltaPolling();
        } else if (status === 404) {
             document.getElementById('divEditor').innerHTML = "Scenario nije pronađen. Vratite se na projekte.";
        }
    });
    
    setupEventListeners();
}

function loadScenarioContent(scenario) {
    const editor = document.getElementById('divEditor');
    if (!editor) return;
    
    let html = '';
    const lineMap = {};
    
    scenario.content.forEach(line => {
        lineMap[line.lineId] = line;
    });
    
    let firstLineId = null;
    scenario.content.forEach(line => {
        const isReferenced = scenario.content.some(l => l.nextLineId === line.lineId);
        if (!isReferenced) {
            firstLineId = line.lineId;
        }
    });
    
    let currentLineId = firstLineId;
    while (currentLineId !== null) {
        const line = lineMap[currentLineId];
        if (!line) break;
        
        const text = line.text || '';
        html += `<div class="editable-line" data-line-id="${line.lineId}" data-next-line-id="${line.nextLineId || ''}">${text || '<br>'}</div>`;
        currentLineId = line.nextLineId;
    }
    
    editor.innerHTML = html;
    
    const titleElement = document.querySelector('.project-title');
    if (titleElement && scenario.title) {
        titleElement.textContent = scenario.title;
    }
    updateSceneSidebar(scenario);
}

function setupEventListeners() {
    const editor = document.getElementById('divEditor');
    if (!editor) return;
    
    editor.addEventListener('click', handleLineClick);
    
    const saveBtn = document.querySelector('.save-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', handleSave);
    }
    
    addCharacterRenameButton();
    
    editor.addEventListener('keydown', function(e) {
        const target = e.target.closest('.editable-line');
        if (target && !target.classList.contains('locked-by-me')) {
            e.preventDefault();
            showMessage('Morate prvo zakljucati liniju klikom na nju!', 'error');
        }
    });
}

function handleLineClick(event) {
    const lineDiv = event.target.closest('.editable-line');
    if (!lineDiv) return;
    
    const lineId = parseInt(lineDiv.getAttribute('data-line-id'));
    
    if (lineDiv.classList.contains('locked-by-me')) {
        return;
    }
    
    if (currentLockedLine !== null && currentLockedLine !== lineId) {
        showMessage('Već imate zaključanu liniju. Spasite izmjene prvo.', 'warning');
        return;
    }
    
    PoziviAjax.lockLine(SCENARIO_ID, lineId, USER_ID, function(status, data) {
        if (status === 200) {
            currentLockedLine = lineId;
            lineDiv.classList.add('locked-by-me');
            lineDiv.contentEditable = 'true';
            lineDiv.focus();
            showMessage('Linija zaključana. Možete uređivati.', 'success');
        } else if (status === 409) {
            showMessage(data.message, 'error');
        }
    });
}

function handleSave() {
    if (currentLockedLine === null) {
        showMessage('Nema zaključanih linija.', 'warning');
        return;
    }
    
    const lineDiv = document.querySelector(`[data-line-id="${currentLockedLine}"]`);
    if (!lineDiv) return;
    
    const newText = lineDiv.innerText.trim();
    
    PoziviAjax.updateLine(SCENARIO_ID, currentLockedLine, USER_ID, [newText], function(status, data) {
        if (status === 200) {
            lineDiv.classList.remove('locked-by-me');
            lineDiv.contentEditable = 'false';
            currentLockedLine = null;
            showMessage('Izmjene spašene!', 'success');
            
            setTimeout(() => {
                PoziviAjax.getScenario(SCENARIO_ID, function(status, data) {
                    if (status === 200) loadScenarioContent(data);
                });
            }, 200);
        } else {
            showMessage(data.message || 'Greška', 'error');
        }
    });
}

function addCharacterRenameButton() {
    const controlPanel = document.querySelector('.control-panel');
    if (!controlPanel || document.getElementById('btnRenameCharacter')) return;
    
    const btn = document.createElement('button');
    btn.id = 'btnRenameCharacter';
    btn.className = 'control-btn';
    btn.textContent = 'Preimenuj lika';
    btn.onclick = handleCharacterRename;
    controlPanel.appendChild(btn);
}

function handleCharacterRename() {
    const oldName = prompt('Unesite ime lika koje želite promijeniti:');
    if (!oldName) return;
    
    PoziviAjax.lockCharacter(SCENARIO_ID, oldName, USER_ID, function(status, data) {
        if (status === 200) {
            if (currentLockedLine !== null) {
                const lockedDiv = document.querySelector(`[data-line-id="${currentLockedLine}"]`);
                if (lockedDiv) {
                    lockedDiv.classList.remove('locked-by-me');
                    lockedDiv.contentEditable = 'false';
                }
                currentLockedLine = null;
            }

            const newName = prompt('Unesite novo ime:');
            if (newName) {
                PoziviAjax.updateCharacter(SCENARIO_ID, USER_ID, oldName, newName, function(s, d) {
                    if (s === 200) {
                        showMessage('Lik preimenovan!', 'success');
                        setTimeout(() => {
                            PoziviAjax.getScenario(SCENARIO_ID, (st, dt) => { if(st===200) loadScenarioContent(dt); });
                        }, 500);
                    }
                });
            } else {
                PoziviAjax.updateCharacter(SCENARIO_ID, USER_ID, oldName, oldName, function() {});
            }
        } else {
            showMessage(data.message || 'Greška pri zaključavanju lika', 'error');
        }
    });
}

function startDeltaPolling() {
    if (pollInterval) clearInterval(pollInterval);
    pollInterval = setInterval(() => {
        PoziviAjax.getDeltas(SCENARIO_ID, lastTimestamp, function(status, data) {
            if (status === 200 && data.deltas && data.deltas.length > 0) {
                let shouldReload = false;
                data.deltas.forEach(delta => {
                    if (delta.timestamp > lastTimestamp) lastTimestamp = delta.timestamp;
                    if (delta.type === 'char_rename' || delta.nextLineId !== undefined) shouldReload = true;
                });
                
                if (shouldReload) {
                     PoziviAjax.getScenario(SCENARIO_ID, (s, d) => { if(s===200) loadScenarioContent(d); });
                }
            }
        });
    }, 2000);
}

function showMessage(msg, type) {
    const msgDiv = document.getElementById('poruke');
    if (!msgDiv) return;
    msgDiv.textContent = msg;
    msgDiv.style.display = 'block';
    msgDiv.className = type; 
    setTimeout(() => { msgDiv.style.display = 'none'; }, 3000);
}

function updateSceneSidebar(scenario) {
    const sceneList = document.querySelector('.scene-list');
    const sceneCountElement = document.querySelector('.scene-count');
    if (!sceneList) return;

    sceneList.innerHTML = '';
    let sceneCount = 0;

    scenario.content.forEach(line => {
        const text = line.text.trim();
        const isSceneHeading = /^(INT\.|EXT\.)/i.test(text) && 
                               text === text.toUpperCase() &&
                               /-\s*(DAY|NIGHT|AFTERNOON|MORNING|EVENING)$/i.test(text);

        if (isSceneHeading) {
            sceneCount++;
            const li = document.createElement('li');
            li.className = 'scene-item';
            li.style.cursor = 'pointer';
            
            li.innerHTML = `
                <div class="scene-title">${text}</div>
                <div class="scene-pages">ID: ${line.lineId}</div>
            `;

            li.onclick = function() {
                const element = document.querySelector(`[data-line-id="${line.lineId}"]`);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    element.classList.add('highlight-line');
                    setTimeout(() => element.classList.remove('highlight-line'), 2000);
                }
            };

            sceneList.appendChild(li);
        }
    });

    if (sceneCountElement) {
        sceneCountElement.textContent = `(${sceneCount})`;
    }
}