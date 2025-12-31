const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs').promises;
const path = require('path');
const app = express();
const PORT = 3000;

app.use(express.static('public'));
app.use(bodyParser.json());

const DATA_DIR = path.join(__dirname, 'data');
const SCENARIOS_DIR = path.join(DATA_DIR, 'scenarios');
const DELTAS_FILE = path.join(DATA_DIR, 'deltas.json');

const lineLocks = new Map();
const charLocks = new Map();

async function initializeDirectories() {
    try {
        await fs.access(DATA_DIR);
    } catch {
        await fs.mkdir(DATA_DIR);
    }
    
    try {
        await fs.access(SCENARIOS_DIR);
    } catch {
        await fs.mkdir(SCENARIOS_DIR);
    }
    
    try {
        await fs.access(DELTAS_FILE);
    } catch {
        await fs.writeFile(DELTAS_FILE, '[]');
    }
}

initializeDirectories();

async function readJsonFile(filePath, defaultValue) {
    try {
        const data = await fs.readFile(filePath, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        return defaultValue;
    }
}

async function writeJsonFile(filePath, data) {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

function getScenarioPath(id) {
    return path.join(SCENARIOS_DIR, `scenario-${id}.json`);
}

function countWords(str) {
    if (!str) return 0;
    const clean = str.trim();
    if (clean.length === 0) return 0;
    const parts = clean.replace(/[.,]/g, ' ').split(/\s+/);
    let count = 0;
    for (const part of parts) {
        let hasLetter = false;
        for (let i = 0; i < part.length; i++) {
            if (part[i].toLowerCase() !== part[i].toUpperCase()) {
                hasLetter = true;
                break;
            }
        }
        if (hasLetter && !/\d/.test(part)) count++;
    }
    return count;
}

function unlockAllForUser(userId) {
    for (const [key, ownerId] of lineLocks.entries()) {
        if (ownerId === userId) lineLocks.delete(key);
    }
    for (const [key, ownerId] of charLocks.entries()) {
        if (ownerId === userId) charLocks.delete(key);
    }
}

app.get('/api/scenarios', async (req, res) => {
    try {
        const files = await fs.readdir(SCENARIOS_DIR);
        const scenarios = [];
        for (const f of files) {
            if (f.startsWith('scenario-') && f.endsWith('.json')) {
                const content = await readJsonFile(path.join(SCENARIOS_DIR, f), null);
                if (content) {
                    scenarios.push({
                        id: content.id,
                        title: content.title
                    });
                }
            }
        }
        res.json(scenarios);
    } catch (err) {
        res.status(500).json({ message: "Greska pri dobavljanju scenarija!" });
    }
});

app.post('/api/scenarios', async (req, res) => {
    try {
        const files = await fs.readdir(SCENARIOS_DIR);
        let maxId = 0;
        files.forEach(f => {
            const match = f.match(/scenario-(\d+)\.json/);
            if (match) {
                const num = parseInt(match[1]);
                if (num > maxId) maxId = num;
            }
        });
        const newId = maxId + 1;
        const title = req.body.title || "Neimenovani scenarij";
        
        const newScenario = {
            id: newId,
            title: title,
            content: [
                { lineId: 1, nextLineId: null, text: "" }
            ]
        };
        
        await writeJsonFile(getScenarioPath(newId), newScenario);
        res.json(newScenario);
    } catch (err) {
        res.status(500).json({ message: "Greska pri kreiranju scenarija!" });
    }
});

app.get('/api/scenarios/:id', async (req, res) => {
    const id = parseInt(req.params.id);
    const filePath = getScenarioPath(id);
    try {
        await fs.access(filePath);
        const scenario = await readJsonFile(filePath);
        res.json(scenario);
    } catch {
        res.status(404).json({ message: "Scenario ne postoji!" });
    }
});

app.post('/api/scenarios/:scenarioId/lines/:lineId/lock', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const lineId = parseInt(req.params.lineId);
    const userId = req.body.userId;

    try {
        const scenarioPath = getScenarioPath(scenarioId);
        await fs.access(scenarioPath);
        const scenario = await readJsonFile(scenarioPath);
        
        const line = scenario.content.find(l => l.lineId === lineId);
        if (!line) {
            return res.status(404).json({ message: "Linija ne postoji!" });
        }

        unlockAllForUser(userId);

        const charKey = `${scenarioId}:${line.text.trim()}`;
        if (charLocks.has(charKey) && charLocks.get(charKey) !== userId) {
            return res.status(409).json({ message: "Ime lika je zakljucano, ne mozete mijenjati ovu liniju!" });
        }

        const key = `${scenarioId}:${lineId}`;
        if (lineLocks.has(key) && lineLocks.get(key) !== userId) {
            return res.status(409).json({ message: "Linija je vec zakljucana!" });
        }

        lineLocks.set(key, userId);
        res.json({ message: "Linija je uspjesno zakljucana!" });
    } catch {
        return res.status(404).json({ message: "Scenario ne postoji!" });
    }
});

app.put('/api/scenarios/:scenarioId/lines/:lineId', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const lineId = parseInt(req.params.lineId);
    const userId = req.body.userId;
    const newTextArray = req.body.newText;

    if (!newTextArray || !Array.isArray(newTextArray) || newTextArray.length === 0) {
        return res.status(400).json({ message: "Niz new_text ne smije biti prazan!" });
    }

    try {
        const scenarioPath = getScenarioPath(scenarioId);
        
        await fs.access(scenarioPath);
        
        const scenario = await readJsonFile(scenarioPath);

        const lineIndex = scenario.content.findIndex(l => l.lineId === lineId);
        if (lineIndex === -1) {
            return res.status(404).json({ message: "Linija ne postoji!" });
        }

        const key = `${scenarioId}:${lineId}`;
        if (!lineLocks.has(key)) {
            return res.status(409).json({ message: "Linija nije zakljucana!" });
        }
        if (lineLocks.get(key) !== userId) {
            return res.status(409).json({ message: "Linija je vec zakljucana!" });
        }

        let maxLineId = 0;
        scenario.content.forEach(l => { if (l.lineId > maxLineId) maxLineId = l.lineId; });

        const processedLines = [];
        newTextArray.forEach(textSegment => {
            if (!textSegment) {
                processedLines.push("");
                return;
            }

            let remainingText = textSegment;
            while (true) {
                if (countWords(remainingText) <= 20) {
                    processedLines.push(remainingText);
                    break;
                } else {
                    const words = remainingText.split(/\s+/);
                    let currentChunk = "";
                    let currentWordCount = 0;
                    let splitIndex = 0;
                    
                    for (let i = 0; i < words.length; i++) {
                        const w = words[i];
                        const c = countWords(w);
                        if (currentWordCount + c <= 20) {
                            currentChunk += (currentChunk ? " " : "") + w;
                            currentWordCount += c;
                            splitIndex = i;
                        } else {
                            break;
                        }
                    }
                    processedLines.push(currentChunk);
                    remainingText = words.slice(splitIndex + 1).join(" ");
                }
            }
        });

        const originalNextId = scenario.content[lineIndex].nextLineId;
        
        scenario.content[lineIndex].text = processedLines[0];
        let previousLine = scenario.content[lineIndex];

        for (let i = 1; i < processedLines.length; i++) {
            maxLineId++;
            const newLine = {
                lineId: maxLineId,
                nextLineId: null,
                text: processedLines[i]
            };
            scenario.content.push(newLine);
            
            previousLine.nextLineId = maxLineId;
            previousLine = newLine;
        }
        
        previousLine.nextLineId = originalNextId;

        await writeJsonFile(scenarioPath, scenario);
        
        lineLocks.delete(key);

        const timestamp = Math.floor(Date.now() / 1000);
        const deltas = await readJsonFile(DELTAS_FILE, []);
        deltas.push({
            scenarioId: scenarioId,
            type: "line_update",
            lineId: lineId,
            nextLineId: scenario.content[lineIndex].nextLineId,
            content: processedLines[0],
            timestamp: timestamp
        });
        await writeJsonFile(DELTAS_FILE, deltas);

        res.json({ message: "Linija je uspjesno azurirana!" });

    } catch (err) {
        return res.status(404).json({ message: "Scenario ne postoji!" });
    }
});

app.post('/api/scenarios/:scenarioId/characters/lock', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const userId = req.body.userId;
    const charName = req.body.characterName;

    try {
        const scenarioPath = getScenarioPath(scenarioId);
        await fs.access(scenarioPath);
        const scenario = await readJsonFile(scenarioPath);

        unlockAllForUser(userId);

        const key = `${scenarioId}:${charName}`;
        if (charLocks.has(key) && charLocks.get(key) !== userId) {
            return res.status(409).json({ message: "Konflikt! Ime lika je vec zakljucano!" });
        }

        for (const [lockKey, lockUserId] of lineLocks.entries()) {
            if (lockUserId === userId) continue; 
            
            const [sId, lId] = lockKey.split(':');
            if (parseInt(sId) === scenarioId) {
                const lockedLine = scenario.content.find(l => l.lineId === parseInt(lId));
                if (lockedLine && lockedLine.text.trim() === charName) {
                    return res.status(409).json({ message: "Konflikt! Linija sa ovim likom je vec zakljucana!" });
                }
            }
        }

        charLocks.set(key, userId);
        res.json({ message: "Ime lika je uspjesno zakljucano!" });
    } catch {
        return res.status(404).json({ message: "Scenario ne postoji!" });
    }
});

app.post('/api/scenarios/:scenarioId/characters/update', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const userId = req.body.userId;
    const oldName = req.body.oldName;
    const newName = req.body.newName;

    try {
        await fs.access(getScenarioPath(scenarioId));
    } catch {
        return res.status(404).json({ message: "Scenario ne postoji!" });
    }

    const key = `${scenarioId}:${oldName}`;
    if (!charLocks.has(key) || charLocks.get(key) !== userId) {
        return res.status(400).json({ message: "Lik nije zakljucan ili ga je neko drugi zakljucao!" });
    }

    const scenario = await readJsonFile(getScenarioPath(scenarioId));
    
    scenario.content.forEach(line => {
        if (line.text === oldName) {
            line.text = newName;
        }
    });

    await writeJsonFile(getScenarioPath(scenarioId), scenario);
    charLocks.delete(key);

    const timestamp = Math.floor(Date.now() / 1000);
    const deltas = await readJsonFile(DELTAS_FILE, []);
    
    deltas.push({
        scenarioId: scenarioId,
        type: "char_rename",
        oldName: oldName,
        newName: newName,
        timestamp: timestamp
    });
    
    await writeJsonFile(DELTAS_FILE, deltas);

    res.json({ message: "Ime lika je uspjesno promijenjeno!" });
});

app.get('/api/scenarios/:scenarioId/deltas', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const since = parseInt(req.query.since) || 0;

    try {
        await fs.access(getScenarioPath(scenarioId));
    } catch {
        return res.status(404).json({ message: "Scenario ne postoji!" });
    }

    const allDeltas = await readJsonFile(DELTAS_FILE, []);
    const relevantDeltas = allDeltas.filter(d => d.scenarioId === scenarioId && d.timestamp > since);
    relevantDeltas.sort((a, b) => a.timestamp - b.timestamp);
    
    res.json({ deltas: relevantDeltas });
});

app.listen(PORT, () => {
    console.log(`Server pokrenut, pocetna stranica na http://localhost:${PORT}/html/projects.html`);
});