var EditorTeksta = function(divElement) {
    if (!divElement || divElement.tagName !== 'DIV') {
        throw new Error("Pogresan tip elementa!");
    }
    
    var attr = divElement.getAttribute('contenteditable');
    if (attr !== 'true') {
        throw new Error("Neispravan DIV, ne posjeduje contenteditable atribut!");
    }

    function isWord(text) {
        if (!text) return false;
        var clean = text.trim();
        if (clean.length === 0) return false;
        
        for (var i = 0; i < clean.length; i++) {
            var c = clean[i];
            if (c >= '0' && c <= '9') return false; 
        }

        var hasLetter = false;
        for (var i = 0; i < clean.length; i++) {
            var c = clean[i];
            if (c.toLowerCase() !== c.toUpperCase()) {
                hasLetter = true;
                break;
            }
        }
        return hasLetter;
    }

    function countWordsInString(str) {
        if (!str) return 0;
        var temp = str.replace(/\./g, ' ').replace(/,/g, ' ');
        var parts = temp.split(/\s+/);
        var count = 0;
        for (var i = 0; i < parts.length; i++) {
            if (isWord(parts[i])) {
                count++;
            }
        }
        return count;
    }

    function parseAll() {
        var rawText = divElement.innerText;
        var lines = rawText.split(/\r?\n/);
        var items = [];
        var currentScene = "";
        var activeRole = null;
        
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            
            if (line === "") {
                items.push({ type: 'empty' });
                activeRole = null;
                continue;
            }

            if (line.indexOf("INT.") === 0 || line.indexOf("EXT.") === 0) {
                if (line === line.toUpperCase()) {
                    currentScene = line;
                    activeRole = null;
                    items.push({ type: 'scene', text: line });
                    continue;
                }
            }

            if (line.startsWith('(') && line.endsWith(')')) {
                items.push({ type: 'parenthetical', text: line, scene: currentScene });
                continue;
            }

            var isPotentialRole = true;
            for (var k = 0; k < line.length; k++) {
                var c = line[k];
                if (c === ' ') continue;
                var isLetter = c.toLowerCase() !== c.toUpperCase();
                if (!isLetter) {
                    isPotentialRole = false;
                    break;
                }
                if (c !== c.toUpperCase()) {
                    isPotentialRole = false;
                    break;
                }
            }
            if (line.length === 0) isPotentialRole = false;

            if (isPotentialRole) {
                var hasSpeechBelow = false;
                
                for (var j = i + 1; j < lines.length; j++) {
                    var nextL = lines[j].trim();
                    
                    if (nextL === "") {
                        hasSpeechBelow = false;
                        break;
                    }

                    if (nextL.startsWith('(') && nextL.endsWith(')')) {
                        continue;
                    }
                    
                    var nextIsCaps = true;
                    for (var m = 0; m < nextL.length; m++) {
                        var nc = nextL[m];
                        if (nc.toLowerCase() !== nc.toUpperCase() && nc !== nc.toUpperCase()) {
                            nextIsCaps = false;
                            break;
                        }
                    }

                    if (!nextIsCaps) {
                        hasSpeechBelow = true;
                    }
                    
                    break;
                }

                if (hasSpeechBelow) {
                    items.push({ type: 'role', text: line, scene: currentScene });
                    activeRole = line;
                    continue;
                }
            }

            if (activeRole !== null) {
                items.push({ type: 'speech', text: line, scene: currentScene, role: activeRole });
            } else {
                items.push({ type: 'action', text: line, scene: currentScene });
            }
        }
        return items;
    }

    var dajBrojRijeci = function() {
        var totalText = divElement.innerText;
        var total = countWordsInString(totalText);
        var bold = 0;
        var italic = 0;

        function traverse(node, isB, isI) {
            if (node.nodeType === 3) {
                if (isB || isI) {
                    var w = countWordsInString(node.nodeValue);
                    if (isB) bold += w;
                    if (isI) italic += w;
                }
            } else if (node.nodeType === 1) {
                var style = window.getComputedStyle(node);
                var newB = isB;
                var newI = isI;
                
                if (style.fontWeight === 'bold' || parseInt(style.fontWeight) >= 700 || node.tagName === 'B' || node.tagName === 'STRONG') {
                    newB = true;
                }
                if (style.fontStyle === 'italic' || node.tagName === 'I' || node.tagName === 'EM') {
                    newI = true;
                }
                
                var childNodes = node.childNodes;
                for (var i = 0; i < childNodes.length; i++) {
                    traverse(childNodes[i], newB, newI);
                }
            }
        }

        traverse(divElement, false, false);

        return {
            ukupno: total,
            boldiranih: bold,
            italic: italic
        };
    };

    var dajUloge = function() {
        var items = parseAll();
        var roles = [];
        var roleSet = {};
        
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            if (item.type === 'role') {
                var roleName = item.text;
                if (!roleSet[roleName]) {
                    roles.push(roleName);
                    roleSet[roleName] = true;
                }
            }
        }
        return roles;
    };

    var pogresnaUloga = function() {
        var items = parseAll();
        var allRoles = {};

        for (var i = 0; i < items.length; i++) {
            if (items[i].type === 'role') {
                var role = items[i].text;
                if (!allRoles[role]) {
                    allRoles[role] = 0;
                }
                allRoles[role]++;
            }
        }

        var names = Object.keys(allRoles);
        var wrong = [];

        for (var i = 0; i < names.length; i++) {
            var n1 = names[i];
            var counts = allRoles;

            for (var j = 0; j < names.length; j++) {
                if (i === j) continue;
                var n2 = names[j];
                
                var matrix = [];
                for (var r = 0; r <= n1.length; r++) matrix[r] = [r];
                for (var c = 0; c <= n2.length; c++) matrix[0][c] = c;
                
                for (var r = 1; r <= n1.length; r++) {
                    for (var c = 1; c <= n2.length; c++) {
                        if (n1[r-1] === n2[c-1]) {
                            matrix[r][c] = matrix[r-1][c-1];
                        } else {
                            matrix[r][c] = Math.min(matrix[r-1][c-1], matrix[r][c-1], matrix[r-1][c]) + 1;
                        }
                    }
                }
                
                var dist = matrix[n1.length][n2.length];
                var maxLen = Math.max(n1.length, n2.length);
                var similar = false;

                if (maxLen <= 5 && dist <= 1) similar = true;
                if (maxLen > 5 && dist <= 2) similar = true;

                if (similar) {
                    if (counts[n2] >= 4 && counts[n2] >= counts[n1] + 3) {
                        var already = false;
                        for (var k = 0; k < wrong.length; k++) if (wrong[k] === n1) already = true;
                        if (!already) wrong.push(n1);
                    }
                }
            }
        }
        return wrong;
    };

    var brojLinijaTeksta = function(uloga) {
        if (!uloga) return 0;
        var items = parseAll();
        var count = 0;
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            if (item.type === 'speech' && item.role === uloga) {
                count++;
            }
        }
        return count;
    };
    
    var scenarijUloge = function(uloga) {
        if (!uloga) return [];
        
        var items = parseAll();
        var rezultati = [];
        var trenutnaScena = '';
        var pozicijaUSceni = 0;
        var prethodnaUloga = null;
        var sviGovori = [];
        
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            
            if (item.type === 'scene') {
                trenutnaScena = item.text;
                pozicijaUSceni = 0;
                prethodnaUloga = null;
            }
            
            if (item.type === 'role') {
                pozicijaUSceni++;
                
                var govorObj = {
                    uloga: item.text,
                    scena: trenutnaScena,
                    pozicijaUTekstu: pozicijaUSceni,
                    prethodni: prethodnaUloga ? { uloga: prethodnaUloga } : null,
                    sljedeci: null
                };
                
                sviGovori.push(govorObj);
                prethodnaUloga = item.text;
            }
        }
        
        for (var i = 0; i < sviGovori.length - 1; i++) {
            if (sviGovori[i].scena === sviGovori[i + 1].scena) {
                sviGovori[i].sljedeci = { uloga: sviGovori[i + 1].uloga };
            }
        }
        
        for (var i = 0; i < sviGovori.length; i++) {
            if (sviGovori[i].uloga === uloga) {
                rezultati.push(sviGovori[i]);
            }
        }
        
        return rezultati;
    };

    var grupisiUloge = function() {
        var items = parseAll();
        var groups = [];
        var currentScene = "";
        var currentSegmentRoles = [];
        var segmentCounter = 1;

        function finishSegment() {
            if (currentSegmentRoles.length > 0) {
                groups.push({
                    scena: currentScene,
                    segment: segmentCounter,
                    uloge: currentSegmentRoles
                });
                currentSegmentRoles = [];
                segmentCounter++;
            }
        }

        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            
            if (item.type === 'empty' || item.type === 'parenthetical') {
                continue;
            }
            
            if (item.type === 'scene') {
                finishSegment();
                currentScene = item.text;
                segmentCounter = 1;
            } else if (item.type === 'action') {
                finishSegment();
            } else if (item.type === 'role') {
                var alreadyInSegment = false;
                for (var k = 0; k < currentSegmentRoles.length; k++) {
                    if (currentSegmentRoles[k] === item.text) {
                        alreadyInSegment = true;
                        break;
                    }
                }
                if (!alreadyInSegment) {
                    currentSegmentRoles.push(item.text);
                }
            }
        }
        finishSegment();
        
        return groups;
    };

    var formatirajTekst = function(komanda) {
        var allowed = ['bold', 'italic', 'underline'];
        var isOk = false;
        for (var i = 0; i < allowed.length; i++) {
            if (allowed[i] === komanda) isOk = true;
        }
        if (!isOk) return false;

        var sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return false;

        var range = sel.getRangeAt(0);
        var container = range.commonAncestorContainer;
        var inside = false;
        while (container) {
            if (container === divElement) {
                inside = true;
                break;
            }
            container = container.parentNode;
        }
        if (!inside) return false;

        document.execCommand(komanda, false, null);
        return true;
    };

    return {
        dajBrojRijeci: dajBrojRijeci,
        dajUloge: dajUloge,
        pogresnaUloga: pogresnaUloga,
        brojLinijaTeksta: brojLinijaTeksta,
        scenarijUloge: scenarijUloge,
        grupisiUloge: grupisiUloge,
        formatirajTekst: formatirajTekst
    };
};