window.onload = function() {
    var div = document.getElementById('divEditor');
    var msgDiv = document.getElementById('poruke');
    var editor = null;
    
    try {
        editor = EditorTeksta(div);
    } catch(err) {
        if (msgDiv) {
            msgDiv.innerText = err.message;
            msgDiv.style.display = 'block';
        }
        console.error(err);
    }

    function show(data) {
        if (!msgDiv) return;
        
        if (typeof data === 'object') {
            var formatted = formatObject(data, 0);
            msgDiv.innerHTML = '<pre style="white-space: pre-wrap; font-family: monospace;">' + formatted + '</pre>';
        } else {
            msgDiv.innerText = data;
        }
        msgDiv.style.display = 'block';
    }

    function formatObject(obj, indent) {
        if (obj === null) return 'null';
        if (obj === undefined) return 'undefined';
        
        var spaces = '  '.repeat(indent);
        var nextSpaces = '  '.repeat(indent + 1);
        
        if (Array.isArray(obj)) {
            if (obj.length === 0) return '[]';
            
            var items = obj.map(function(item) {
                if (typeof item === 'object') {
                    return nextSpaces + formatObject(item, indent + 1);
                }
                return nextSpaces + JSON.stringify(item);
            });
            
            return '[\n' + items.join(',\n') + '\n' + spaces + ']';
        }
        
        if (typeof obj === 'object') {
            var keys = Object.keys(obj);
            if (keys.length === 0) return '{}';
            
            var props = keys.map(function(key) {
                var value = obj[key];
                var formattedValue;
                
                if (typeof value === 'object') {
                    formattedValue = formatObject(value, indent + 1);
                } else if (typeof value === 'string') {
                    formattedValue = '"' + value + '"';
                } else {
                    formattedValue = String(value);
                }
                
                return nextSpaces + key + ': ' + formattedValue;
            });
            
            return '{\n' + props.join(',\n') + '\n' + spaces + '}';
        }
        
        return JSON.stringify(obj);
    }

    if (editor) {
        var btnRijeci = document.getElementById('btnBrojRijeci');
        if (btnRijeci) {
            btnRijeci.onclick = function() {
                show(editor.dajBrojRijeci());
            };
        }

        var btnUloge = document.getElementById('btnUloge');
        if (btnUloge) {
            btnUloge.onclick = function() {
                show(editor.dajUloge());
            };
        }

        var btnPogresna = document.getElementById('btnPogresnaUloga');
        if (btnPogresna) {
            btnPogresna.onclick = function() {
                show(editor.pogresnaUloga());
            };
        }

        var btnLinije = document.getElementById('btnBrojLinija');
        if (btnLinije) {
            btnLinije.onclick = function() {
                var r = prompt("Unesite ulogu:");
                if (r) show("Broj linija: " + editor.brojLinijaTeksta(r));
            };
        }

        var btnScenarij = document.getElementById('btnScenarijUloge');
        if (btnScenarij) {
            btnScenarij.onclick = function() {
                var r = prompt("Unesite ulogu:");
                if (r) show(editor.scenarijUloge(r));
            };
        }

        var btnGrupisi = document.getElementById('btnGrupisiUloge');
        if (btnGrupisi) {
            btnGrupisi.onclick = function() {
                show(editor.grupisiUloge());
            };
        }

        var btnB = document.getElementById('btnBold');
        if (btnB) {
            btnB.onclick = function() {
                var result = editor.formatirajTekst('bold');
                if (!result) {
                    show('Formatiranje nije primijenjeno. Molimo označite tekst unutar editora.');
                    setTimeout(function() {
                        msgDiv.style.display = 'none';
                    }, 2000);
                }
                div.focus();
            };
        }

        var btnI = document.getElementById('btnItalic');
        if (btnI) {
            btnI.onclick = function() {
                var result = editor.formatirajTekst('italic');
                if (!result) {
                    show('Formatiranje nije primijenjeno. Molimo označite tekst unutar editora.');
                    setTimeout(function() {
                        msgDiv.style.display = 'none';
                    }, 2000);
                }
                div.focus();
            };
        }

        var btnU = document.getElementById('btnUnderline');
        if (btnU) {
            btnU.onclick = function() {
                var result = editor.formatirajTekst('underline');
                if (!result) {
                    show('Formatiranje nije primijenjeno. Molimo označite tekst unutar editora.');
                    setTimeout(function() {
                        msgDiv.style.display = 'none';
                    }, 2000);
                }
                div.focus();
            };
        }
    }
};