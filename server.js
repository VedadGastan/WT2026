const express = require('express');
const bodyParser = require('body-parser');
const { Sequelize, DataTypes } = require('sequelize');
const app = express();
const PORT = 3000;

app.use(express.static('public'));
app.use(bodyParser.json());

const sequelize = new Sequelize('wt26', 'root', 'password', {
    host: 'localhost',
    dialect: 'mysql',
    logging: false
});

const Scenario = sequelize.define('Scenario', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    title: {
        type: DataTypes.STRING,
        allowNull: false
    }
}, {
    timestamps: false,
    freezeTableName: true
});

const Line = sequelize.define('Line', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    lineId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    text: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    nextLineId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    scenarioId: {
        type: DataTypes.INTEGER,
        allowNull: false
    }
}, {
    timestamps: false,
    freezeTableName: true
});

const Delta = sequelize.define('Delta', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    scenarioId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    type: {
        type: DataTypes.STRING,
        allowNull: false
    },
    lineId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    nextLineId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    content: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    oldName: {
        type: DataTypes.STRING,
        allowNull: true
    },
    newName: {
        type: DataTypes.STRING,
        allowNull: true
    },
    timestamp: {
        type: DataTypes.INTEGER,
        allowNull: false
    }
}, {
    timestamps: false,
    freezeTableName: true
});

const Checkpoint = sequelize.define('Checkpoint', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    scenarioId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    timestamp: {
        type: DataTypes.INTEGER,
        allowNull: false
    }
}, {
    timestamps: false,
    freezeTableName: true
});

Scenario.hasMany(Line, { foreignKey: 'scenarioId' });
Line.belongsTo(Scenario, { foreignKey: 'scenarioId' });

Scenario.hasMany(Delta, { foreignKey: 'scenarioId' });
Delta.belongsTo(Scenario, { foreignKey: 'scenarioId' });

Scenario.hasMany(Checkpoint, { foreignKey: 'scenarioId' });
Checkpoint.belongsTo(Scenario, { foreignKey: 'scenarioId' });

const lineLocks = new Map();
const charLocks = new Map();

async function initializeDatabase() {
    await sequelize.sync({ force: true });
    //await seedInitialData();
}

async function seedInitialData() {
    console.log('Seeding database...');
    
    const scenario1 = await Scenario.create({
        title: "Potraga za izgubljenim ključem"
    });

    await Line.bulkCreate([
        {
            lineId: 1,
            nextLineId: 2,
            text: "NARATOR: Sunce je polako zalazilo nad starim gradom.",
            scenarioId: scenario1.id
        },
        {
            lineId: 2,
            nextLineId: 3,
            text: "ALICE: Jesi li siguran da je ključ ostao u biblioteci?",
            scenarioId: scenario1.id
        },
        {
            lineId: 3,
            nextLineId: 4,
            text: "BOB: To je posljednje mjesto gdje sam ga vidio prije nego što je pala noć.",
            scenarioId: scenario1.id
        },
        {
            lineId: 4,
            nextLineId: 5,
            text: "ALICE: Moramo požuriti prije nego što čuvar zaključa glavna vrata.",
            scenarioId: scenario1.id
        },
        {
            lineId: 5,
            nextLineId: 6,
            text: "BOB: Čekaj, čuješ li taj zvuk iza polica?",
            scenarioId: scenario1.id
        },
        {
            lineId: 6,
            nextLineId: null,
            text: "NARATOR: Iz sjene se polako pojavila nepoznata figura.",
            scenarioId: scenario1.id
        }
    ]);

    await Delta.bulkCreate([
        {
            scenarioId: scenario1.id,
            type: "line_update",
            lineId: 1,
            nextLineId: 2,
            content: "NARATOR: Sunce je polako zalazilo nad starim gradom.",
            timestamp: 1736520000
        },
        {
            scenarioId: scenario1.id,
            type: "line_update",
            lineId: 2,
            nextLineId: 3,
            content: "ALICE: Jesi li siguran da je ključ ostao u biblioteci?",
            timestamp: 1736520010
        },
        {
            scenarioId: scenario1.id,
            type: "line_update",
            lineId: 3,
            nextLineId: 4,
            content: "BOB: To je posljednje mjesto gdje sam ga vidio prije nego što je pala noć.",
            timestamp: 1736520020
        },
        {
            scenarioId: scenario1.id,
            type: "line_update",
            lineId: 4,
            nextLineId: 5,
            content: "ALICE: Moramo požuriti prije nego što čuvar zaključa glavna vrata.",
            timestamp: 1736520030
        },
        {
            scenarioId: scenario1.id,
            type: "line_update",
            lineId: 5,
            nextLineId: 6,
            content: "BOB: Čekaj, čuješ li taj zvuk iza polica?",
            timestamp: 1736520040
        },
        {
            scenarioId: scenario1.id,
            type: "line_update",
            lineId: 6,
            nextLineId: null,
            content: "NARATOR: Iz sjene se polako pojavila nepoznata figura.",
            timestamp: 1736520050
        },
        {
            scenarioId: scenario1.id,
            type: "char_rename",
            oldName: "BOB",
            newName: "ROBERT",
            timestamp: 1736520100
        }
    ]);

    console.log('Database seeded successfully!');
}

initializeDatabase();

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
        const scenarios = await Scenario.findAll({
            attributes: ['id', 'title']
        });
        res.json(scenarios);
    } catch (err) {
        res.status(500).json({ message: "Greska pri dobavljanju scenarija!" });
    }
});

app.post('/api/scenarios', async (req, res) => {
    try {
        const title = req.body.title || "Neimenovani scenarij";
        
        const newScenario = await Scenario.create({ title });
        
        await Line.create({
            lineId: 1,
            nextLineId: null,
            text: "",
            scenarioId: newScenario.id
        });
        
        res.json({
            id: newScenario.id,
            title: newScenario.title,
            content: [
                { lineId: 1, nextLineId: null, text: "" }
            ]
        });
    } catch (err) {
        res.status(500).json({ message: "Greska pri kreiranju scenarija!" });
    }
});

app.get('/api/scenarios/:id', async (req, res) => {
    const id = parseInt(req.params.id);
    try {
        const scenario = await Scenario.findByPk(id);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }
        
        const lines = await Line.findAll({
            where: { scenarioId: id },
            attributes: ['lineId', 'nextLineId', 'text']
        });
        
        res.json({
            id: scenario.id,
            title: scenario.title,
            content: lines
        });
    } catch (err) {
        res.status(404).json({ message: "Scenario ne postoji!" });
    }
});

app.post('/api/scenarios/:scenarioId/lines/:lineId/lock', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const lineId = parseInt(req.params.lineId);
    const userId = req.body.userId;

    try {
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }
        
        const line = await Line.findOne({
            where: { scenarioId, lineId }
        });
        
        if (!line) {
            return res.status(404).json({ message: "Linija ne postoji!" });
        }

        unlockAllForUser(userId);

        for (const [charKey, charUserId] of charLocks.entries()) {
            if (charUserId === userId) continue;
            
            const [cScenarioId, charName] = charKey.split(':');
            if (parseInt(cScenarioId) === scenarioId && line.text.includes(charName)) {
                return res.status(409).json({ message: "Ime lika je zakljucano, ne mozete mijenjati ovu liniju!" });
            }
        }

        const key = `${scenarioId}:${lineId}`;
        if (lineLocks.has(key) && lineLocks.get(key) !== userId) {
            return res.status(409).json({ message: "Linija je vec zakljucana!" });
        }

        lineLocks.set(key, userId);
        res.json({ message: "Linija je uspjesno zakljucana!" });
    } catch (err) {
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
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }

        const line = await Line.findOne({
            where: { scenarioId, lineId }
        });

        if (!line) {
            return res.status(404).json({ message: "Linija ne postoji!" });
        }

        const key = `${scenarioId}:${lineId}`;
        if (!lineLocks.has(key)) {
            return res.status(409).json({ message: "Linija nije zakljucana!" });
        }
        if (lineLocks.get(key) !== userId) {
            return res.status(409).json({ message: "Linija je vec zakljucana!" });
        }

        const allLines = await Line.findAll({
            where: { scenarioId },
            attributes: ['lineId']
        });
        
        let maxLineId = 0;
        allLines.forEach(l => { 
            if (l.lineId > maxLineId) maxLineId = l.lineId; 
        });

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

        const originalNextId = line.nextLineId;
        
        await line.update({ text: processedLines[0] });
        let previousLine = line;

        for (let i = 1; i < processedLines.length; i++) {
            maxLineId++;
            const newLine = await Line.create({
                lineId: maxLineId,
                nextLineId: null,
                text: processedLines[i],
                scenarioId: scenarioId
            });
            
            await previousLine.update({ nextLineId: maxLineId });
            previousLine = newLine;
        }
        
        await previousLine.update({ nextLineId: originalNextId });

        lineLocks.delete(key);

        const timestamp = Math.floor(Date.now() / 1000);
        await Delta.create({
            scenarioId: scenarioId,
            type: "line_update",
            lineId: lineId,
            nextLineId: previousLine.nextLineId,
            content: processedLines[0],
            timestamp: timestamp
        });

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
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }

        unlockAllForUser(userId);

        const key = `${scenarioId}:${charName}`;
        if (charLocks.has(key) && charLocks.get(key) !== userId) {
            return res.status(409).json({ message: "Konflikt! Ime lika je vec zakljucano!" });
        }

        const lines = await Line.findAll({
            where: { scenarioId }
        });

        for (const [lockKey, lockUserId] of lineLocks.entries()) {
            if (lockUserId === userId) continue; 
            
            const [sId, lId] = lockKey.split(':');
            if (parseInt(sId) === scenarioId) {
                const lockedLine = lines.find(l => l.lineId === parseInt(lId));
                if (lockedLine && lockedLine.text.includes(charName)) {
                    return res.status(409).json({ message: "Konflikt! Linija sa ovim likom je vec zakljucana!" });
                }
            }
        }

        charLocks.set(key, userId);
        res.json({ message: "Ime lika je uspjesno zakljucano!" });
    } catch (err) {
        return res.status(404).json({ message: "Scenario ne postoji!" });
    }
});

app.post('/api/scenarios/:scenarioId/characters/update', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const userId = req.body.userId;
    const oldName = req.body.oldName;
    const newName = req.body.newName;

    try {
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }
    } catch (err) {
        return res.status(404).json({ message: "Scenario ne postoji!" });
    }

    const key = `${scenarioId}:${oldName}`;
    if (!charLocks.has(key) || charLocks.get(key) !== userId) {
        return res.status(400).json({ message: "Lik nije zakljucan ili ga je neko drugi zakljucao!" });
    }

    const lines = await Line.findAll({
        where: { scenarioId }
    });
    
    for (const line of lines) {
        if (line.text.includes(oldName)) {
            const updatedText = line.text.split(oldName).join(newName);
            await line.update({ text: updatedText });
        }
    }

    charLocks.delete(key);

    const timestamp = Math.floor(Date.now() / 1000);
    await Delta.create({
        scenarioId: scenarioId,
        type: "char_rename",
        oldName: oldName,
        newName: newName,
        timestamp: timestamp
    });

    res.json({ message: "Ime lika je uspjesno promijenjeno!" });
});

app.get('/api/scenarios/:scenarioId/deltas', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const since = parseInt(req.query.since) || 0;

    try {
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }
    } catch (err) {
        return res.status(404).json({ message: "Scenario ne postoji!" });
    }

    const deltas = await Delta.findAll({
        where: { 
            scenarioId: scenarioId
        },
        order: [['timestamp', 'ASC']]
    });
    
    const relevantDeltas = deltas.filter(d => d.timestamp > since);
    
    res.json({ deltas: relevantDeltas });
});

app.post('/api/scenarios/:scenarioId/checkpoint', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    
    try {
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }
        
        const timestamp = Math.floor(Date.now() / 1000);
        await Checkpoint.create({
            scenarioId: scenarioId,
            timestamp: timestamp
        });
        
        res.json({ message: "Checkpoint je uspjesno kreiran!" });
    } catch (err) {
        res.status(500).json({ message: "Greska pri kreiranju checkpointa!" });
    }
});

app.get('/api/scenarios/:scenarioId/checkpoints', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    
    try {
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }
        
        const checkpoints = await Checkpoint.findAll({
            where: { scenarioId: scenarioId },
            attributes: ['id', 'timestamp'],
            order: [['timestamp', 'ASC']]
        });
        
        res.json(checkpoints);
    } catch (err) {
        res.status(500).json({ message: "Greska pri dobavljanju checkpointa!" });
    }
});

app.get('/api/scenarios/:scenarioId/restore/:checkpointId', async (req, res) => {
    const scenarioId = parseInt(req.params.scenarioId);
    const checkpointId = parseInt(req.params.checkpointId);
    
    try {
        const scenario = await Scenario.findByPk(scenarioId);
        if (!scenario) {
            return res.status(404).json({ message: "Scenario ne postoji!" });
        }
        
        const checkpoint = await Checkpoint.findByPk(checkpointId);
        if (!checkpoint || checkpoint.scenarioId !== scenarioId) {
            return res.status(404).json({ message: "Checkpoint ne postoji!" });
        }
        
        const initialLines = await Line.findAll({
            where: { scenarioId: scenarioId },
            attributes: ['lineId', 'nextLineId', 'text']
        });
        
        let content = initialLines.map(line => ({
            lineId: line.lineId,
            nextLineId: line.nextLineId,
            text: ""
        }));
        
        const deltas = await Delta.findAll({
            where: { 
                scenarioId: scenarioId
            },
            order: [['timestamp', 'ASC']]
        });
        
        const relevantDeltas = deltas.filter(d => d.timestamp <= checkpoint.timestamp);
        
        for (const delta of relevantDeltas) {
            if (delta.type === "line_update") {
                const lineIndex = content.findIndex(l => l.lineId === delta.lineId);
                if (lineIndex !== -1) {
                    content[lineIndex].text = delta.content;
                    content[lineIndex].nextLineId = delta.nextLineId;
                }
            } else if (delta.type === "char_rename") {
                for (const line of content) {
                    if (line.text && line.text.includes(delta.oldName)) {
                        line.text = line.text.split(delta.oldName).join(delta.newName);
                    }
                }
            }
        }
        
        res.json({
            id: scenario.id,
            title: scenario.title,
            content: content
        });
    } catch (err) {
        res.status(500).json({ message: "Greska pri restore-u!" });
    }
});

app.listen(PORT, () => {
    console.log(`http://localhost:${PORT}/html/projects.html`);
});