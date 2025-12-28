const PoziviAjax = (function() {
    
    function ajaxCall(method, url, data, callback) {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url, true);
        if (data) xhr.setRequestHeader('Content-Type', 'application/json');
        
        xhr.onreadystatechange = function() {
            if (xhr.readyState === 4) {
                let response = xhr.responseText;
                try {
                    response = JSON.parse(xhr.responseText);
                } catch(e) {}
                callback(xhr.status, response);
            }
        };
        
        if (data) xhr.send(JSON.stringify(data));
        else xhr.send();
    }
    
    return {
        postScenario: function(title, callback) {
            ajaxCall('POST', '/api/scenarios', { title: title }, callback);
        },
        
        getScenarios: function(callback) {
            ajaxCall('GET', '/api/scenarios', null, callback);
        },
        
        getScenario: function(scenarioId, callback) {
            ajaxCall('GET', `/api/scenarios/${scenarioId}`, null, callback);
        },
        
        lockLine: function(scenarioId, lineId, userId, callback) {
            ajaxCall('POST', `/api/scenarios/${scenarioId}/lines/${lineId}/lock`, { userId: userId }, callback);
        },
        
        updateLine: function(scenarioId, lineId, userId, newText, callback) {
            ajaxCall('PUT', `/api/scenarios/${scenarioId}/lines/${lineId}`, { userId: userId, newText: newText }, callback);
        },
        
        lockCharacter: function(scenarioId, characterName, userId, callback) {
            ajaxCall('POST', `/api/scenarios/${scenarioId}/characters/lock`, { userId: userId, characterName: characterName }, callback);
        },
        
        updateCharacter: function(scenarioId, userId, oldName, newName, callback) {
            ajaxCall('POST', `/api/scenarios/${scenarioId}/characters/update`, { userId: userId, oldName: oldName, newName: newName }, callback);
        },
        
        getDeltas: function(scenarioId, since, callback) {
            ajaxCall('GET', `/api/scenarios/${scenarioId}/deltas?since=${since}`, null, callback);
        }
    };
})();